# syntax=docker/dockerfile:1

FROM node:22-alpine AS base
RUN apk add --no-cache libc6-compat openssl \
  && npm install -g pnpm@12.26.0
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

# ติดตั้ง dependencies แยก stage เพื่อให้ใช้ cache ได้เมื่อแก้แค่โค้ด
FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile

FROM base AS builder
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN pnpm exec prisma generate --config prisma7.config.ts
# ค่า NEXT_PUBLIC_ ถูกฝังลง JavaScript ตอน build เปลี่ยนตอนรันไม่ได้
ARG NEXT_PUBLIC_APP_URL=http://localhost:3000
# secret ปลอมสำหรับ build เท่านั้น ไม่ติดไปกับ image สุดท้าย
RUN NEXT_PUBLIC_APP_URL="$NEXT_PUBLIC_APP_URL" \
  BETTER_AUTH_SECRET=build-only-placeholder-not-a-real-secret \
  pnpm build \
  && mkdir -p public

# ใช้รัน migration ก่อน deploy: docker build --target migrator
FROM builder AS migrator
# ให้ prisma db seed หาคำสั่ง tsx เจอ
ENV PATH=/app/node_modules/.bin:$PATH
USER node
CMD ["node_modules/.bin/prisma", "migrate", "deploy", "--config", "prisma7.config.ts"]

# stage สุดท้าย (ค่าเริ่มต้นของ docker build)
FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME=0.0.0.0

RUN addgroup -S -g 1001 nodejs \
  && adduser -S -u 1001 -G nodejs nextjs

# Prisma Client ถูกรวมอยู่ใน standalone แล้ว ไม่ต้องคัดลอกแยก
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
COPY --from=builder /app/public ./public
# ให้ user ที่รันแอปเขียนได้เฉพาะ cache ของ Next.js
RUN mkdir -p .next/cache && chown -R nextjs:nodejs .next

USER nextjs
EXPOSE 3000
CMD ["node", "server.js"]
