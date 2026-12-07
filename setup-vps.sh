#!/usr/bin/env bash
#
# setup-vps.sh - ตั้งค่าความปลอดภัยพื้นฐานให้ VPS Ubuntu 24.04 เครื่องใหม่
#
# วิธีใช้ (รันด้วย root):
#   SSH_PUBLIC_KEY="ssh-ed25519 AAAA... you@example.com" bash setup-vps.sh
# หรือแก้ค่า placeholder ด้านล่างในไฟล์นี้ก่อนรัน
#
# สำคัญ: อย่าปิด session เดิมจนกว่าจะลอง login ด้วย user deploy จากหน้าต่างใหม่สำเร็จ

set -euo pipefail

DEPLOY_USER="deploy"
PLACEHOLDER="ssh-ed25519 REPLACE_WITH_YOUR_PUBLIC_KEY you@example.com"
SSH_PUBLIC_KEY="${SSH_PUBLIC_KEY:-$PLACEHOLDER}"
SSHD_CONFIG="/etc/ssh/sshd_config"

log() { echo "==> $*"; }
die() { echo "ผิดพลาด: $*" >&2; exit 1; }

# ---------------------------------------------------------------------------
# ตรวจเงื่อนไขก่อนเริ่ม
# ---------------------------------------------------------------------------
[[ $EUID -eq 0 ]] || die "ต้องรันด้วย root"

# สคริปต์จะปิด login ด้วยรหัสผ่าน ถ้า key ผิดจะเข้าเครื่องไม่ได้อีก จึงตรวจก่อนแก้อะไรทั้งหมด
[[ "$SSH_PUBLIC_KEY" != "$PLACEHOLDER" ]] || die "ยังไม่ได้ใส่ public key จริง (ดูวิธีใช้ด้านบนของไฟล์)"
ssh-keygen -l -f <(printf '%s\n' "$SSH_PUBLIC_KEY") >/dev/null 2>&1 || die "public key ไม่ถูกรูปแบบ"

# ---------------------------------------------------------------------------
# ขั้นที่ 1: สร้าง user deploy และเพิ่มเข้ากลุ่ม sudo
# ---------------------------------------------------------------------------
log "[1/7] สร้าง user ${DEPLOY_USER}"
if id "$DEPLOY_USER" >/dev/null 2>&1; then
  log "มี user ${DEPLOY_USER} อยู่แล้ว ข้ามการสร้าง"
else
  adduser --disabled-password --gecos "" "$DEPLOY_USER"
fi
usermod -aG sudo "$DEPLOY_USER"

# sudo ต้องใช้รหัสผ่าน และเราจะปิด root login จึงต้องตั้งรหัสให้ deploy
# (รหัสนี้ใช้กับ sudo เท่านั้น ใช้ login ผ่าน SSH ไม่ได้)
if [[ "$(passwd -S "$DEPLOY_USER" | awk '{print $2}')" != "P" ]]; then
  log "ตั้งรหัสผ่านของ ${DEPLOY_USER} สำหรับใช้กับ sudo"
  passwd "$DEPLOY_USER"
fi

# ---------------------------------------------------------------------------
# ขั้นที่ 2: สร้างโฟลเดอร์ .ssh และใส่ public key ลง authorized_keys
# ---------------------------------------------------------------------------
log "[2/7] ใส่ public key"
DEPLOY_HOME="$(getent passwd "$DEPLOY_USER" | cut -d: -f6)"
SSH_DIR="${DEPLOY_HOME}/.ssh"
AUTH_KEYS="${SSH_DIR}/authorized_keys"

mkdir -p "$SSH_DIR"
touch "$AUTH_KEYS"
# เพิ่มต่อท้ายเฉพาะเมื่อยังไม่มี key นี้ เพื่อให้รันซ้ำได้โดยไม่ลบ key เดิม
if ! grep -qxF "$SSH_PUBLIC_KEY" "$AUTH_KEYS"; then
  # กันกรณีไฟล์เดิมไม่ได้จบด้วยการขึ้นบรรทัดใหม่
  [[ -z "$(tail -c1 "$AUTH_KEYS")" ]] || echo >> "$AUTH_KEYS"
  printf '%s\n' "$SSH_PUBLIC_KEY" >> "$AUTH_KEYS"
fi

# ---------------------------------------------------------------------------
# ขั้นที่ 3: ตั้ง permission (SSH จะไม่ยอมใช้ key ถ้าสิทธิ์เปิดกว้างเกินไป)
# ---------------------------------------------------------------------------
log "[3/7] ตั้ง permission ของ .ssh"
chmod 700 "$SSH_DIR"
chmod 600 "$AUTH_KEYS"
chown -R "${DEPLOY_USER}:${DEPLOY_USER}" "$SSH_DIR"

# ---------------------------------------------------------------------------
# ขั้นที่ 4: ตั้งค่า firewall (UFW)
# ---------------------------------------------------------------------------
log "[4/7] ตั้งค่า UFW"
export DEBIAN_FRONTEND=noninteractive
apt-get update
apt-get install -y ufw

# ต้องอนุญาต SSH ก่อน enable ไม่อย่างนั้นจะต่อเข้าเครื่องใหม่ไม่ได้
ufw allow OpenSSH
ufw allow 80/tcp
ufw allow 443/tcp
ufw --force enable

# ---------------------------------------------------------------------------
# ขั้นที่ 5: ติดตั้ง fail2ban กันการเดารหัสผ่าน SSH
# ---------------------------------------------------------------------------
log "[5/7] ติดตั้งและตั้งค่า fail2ban"
# python3-systemd ใช้อ่าน log จาก journal
apt-get install -y fail2ban python3-systemd

# ผิดครบ 5 ครั้งภายใน 10 นาที (findtime) จะถูกแบน 1 ชั่วโมง (bantime)
mkdir -p /etc/fail2ban/jail.d
cat > /etc/fail2ban/jail.d/sshd.local <<'EOF'
[sshd]
enabled  = true
backend  = systemd
maxretry = 5
bantime  = 3600
findtime = 600
EOF

# ---------------------------------------------------------------------------
# ขั้นที่ 6: ปิด root login และ password login ใน sshd_config
# ---------------------------------------------------------------------------
log "[6/7] แก้ไข ${SSHD_CONFIG}"
BACKUP="${SSHD_CONFIG}.bak.$(date +%Y%m%d%H%M%S)"
cp -p "$SSHD_CONFIG" "$BACKUP"
log "สำรองไฟล์เดิมไว้ที่ ${BACKUP}"

# ลบบล็อกที่สคริปต์นี้เคยเพิ่ม และ comment บรรทัดเดิมของค่าที่จะตั้ง
sed -i '/^# BEGIN setup-vps$/,/^# END setup-vps$/d' "$SSHD_CONFIG"
sed -i -E 's/^[[:space:]]*(PermitRootLogin|PasswordAuthentication|PubkeyAuthentication|KbdInteractiveAuthentication)\b/#&/I' "$SSHD_CONFIG"

# ใส่ไว้บนสุดของไฟล์ เพราะ sshd ใช้ค่าแรกที่เจอ
# ถ้าใส่ท้ายไฟล์ ค่าใน sshd_config.d/ (เช่น 50-cloud-init.conf) จะชนะ
# KbdInteractiveAuthentication ต้องปิดด้วย ไม่อย่างนั้นยังใช้รหัสผ่านผ่าน PAM ได้
sed -i '1i\
# BEGIN setup-vps\
PermitRootLogin no\
PasswordAuthentication no\
KbdInteractiveAuthentication no\
PubkeyAuthentication yes\
# END setup-vps' "$SSHD_CONFIG"

# ตรวจ syntax และค่าที่มีผลจริง ถ้าไม่ผ่านให้คืนไฟล์เดิม
mkdir -p /run/sshd
restore_and_die() {
  cp -p "$BACKUP" "$SSHD_CONFIG"
  die "$1 (คืนไฟล์เดิมแล้ว)"
}
sshd -t || restore_and_die "sshd_config ไม่ถูกต้อง"
EFFECTIVE="$(sshd -T)"
for setting in "permitrootlogin no" "passwordauthentication no" \
  "kbdinteractiveauthentication no" "pubkeyauthentication yes"; do
  grep -qx "$setting" <<<"$EFFECTIVE" || restore_and_die "ค่า '${setting}' ไม่มีผล"
done

# ---------------------------------------------------------------------------
# ขั้นที่ 7: restart SSH และเปิด fail2ban
# ---------------------------------------------------------------------------
log "[7/7] restart SSH และเปิด fail2ban"
# บน Ubuntu ชื่อ service คือ ssh ไม่ใช่ sshd
systemctl restart ssh
systemctl enable fail2ban
# restart เพื่อให้อ่าน config ใหม่ เพราะ fail2ban เริ่มทำงานตั้งแต่ตอนติดตั้ง
systemctl restart fail2ban

log "เสร็จแล้ว"
ufw status verbose
echo
echo "อย่าเพิ่งปิดหน้าต่างนี้ ให้เปิดหน้าต่างใหม่แล้วทดสอบ:"
echo "  ssh ${DEPLOY_USER}@<IP ของ VPS>"
echo "  sudo whoami                        # ต้องได้ root"
echo "  sudo fail2ban-client status sshd"
