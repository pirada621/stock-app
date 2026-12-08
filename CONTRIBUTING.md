# วิธีร่วมพัฒนา

## Commit message

ใช้ [Conventional Commits](https://www.conventionalcommits.org) เขียนหัวข้อเป็นภาษาอังกฤษ

```
<type>: <สิ่งที่ทำ ขึ้นต้นด้วยกริยา ตัวพิมพ์เล็ก ไม่ใส่จุด>
```

| type | ใช้เมื่อ |
|---|---|
| `feat` | เพิ่มความสามารถ |
| `fix` | แก้บั๊ก |
| `test` | เพิ่มหรือแก้เทสต์ |
| `docs` | เอกสาร |
| `style` | จัด format ไม่เปลี่ยนพฤติกรรม |
| `refactor` | ปรับโครงสร้าง ไม่เปลี่ยนพฤติกรรม |
| `build` / `ci` | Docker, dependencies, GitHub Actions |
| `chore` | งานอื่น |

หนึ่ง commit ทำเรื่องเดียว ถ้ามีเหตุผลที่ดูจากโค้ดไม่ออกให้เขียนใน body

## ขั้นตอนก่อน merge

1. แตก branch จาก default branch ชื่อ `<type>/<เรื่อง>` เช่น `feat/export-csv`
2. ตรวจในเครื่องให้ผ่าน: `/check` ใน Claude Code หรือรันเอง
   ```bash
   pnpm lint
   pnpm exec prettier --check .
   pnpm build
   pnpm exec tsc --noEmit
   pnpm test
   ```
3. ให้ agent `code-reviewer` ตรวจ ถ้าแตะ auth, server action หรือ route ให้ `security-auditor` ตรวจด้วย
4. เปิด pull request ตาม template
5. merge เมื่อ CI ผ่านทุก job และมีคนอื่นอย่างน้อยหนึ่งคน review แล้ว ถ้าทำคนเดียวให้อ่าน diff ในหน้า PR เองก่อน merge
6. ห้าม force push ใส่ default branch

## ข้อควรระวัง

- กฎความถูกต้องของสต็อกใน [CLAUDE.md](CLAUDE.md) ห้ามละเมิด
- ห้ามใส่ semicolon ใน TypeScript/JavaScript
- ห้าม commit `.env`, `.mcp.json` หรือค่าลับอื่น repo นี้เป็น public
- migration ที่ merge แล้วห้ามแก้ ให้สร้างใหม่
