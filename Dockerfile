# ≈ Laravel Sail / Forge بس بملف واحد: هالملف بيبني image فيها التطبيق جاهز للتشغيل بأي مكان
# Multi-stage build: كل مرحلة (FROM) إلها شغلة، والـ image الأخيرة بتاخد بس اللي بتحتاجه
#
#   deps ──► build ──► runtime   (الـ API والـ worker: صغيرة، بدون devDependencies، مش root)
#     └────► migrate              (بتشغّل prisma migrate deploy مرة وحدة وبتطلع)
#
# البناء:  docker build -t task-manager-api .
# أو كل شي مع بعض:  docker compose -f compose.prod.yml --env-file .env.production up -d --build

ARG NODE_VERSION=26

# ─────────────────────────────────────────────────────────────
# 1) deps: كل المكتبات (مع dev) لأنه منحتاج TypeScript و Prisma CLI للبناء
# ─────────────────────────────────────────────────────────────
FROM node:${NODE_VERSION}-slim AS deps
WORKDIR /app
# Prisma CLI (migrate) بيحتاج مكتبة OpenSSL (libssl).
# ما منعمل apt-get install: صورة Debian trixie فيها libssl جاهزة (apt نفسه بيعتمد عليها)،
# ومنوفّر تحميل من الإنترنت ممكن يكون بطيء أو مسكّر. هالسطر بس بيتأكد إنها موجودة،
# وإذا مش موجودة بيوقف البناء فوراً برسالة واضحة بدل ما يعلّق دقايق.
RUN ls /usr/lib/*-linux-gnu/libssl.so.3 >/dev/null 2>&1 \
  || (echo "libssl.so.3 not found in base image: install openssl with apt-get" && exit 1)
# منسخ ملفات الـ package أول: إذا ما تغيّرت، Docker بيستخدم الـ cache وما بيعيد npm ci
COPY package.json package-lock.json ./
COPY prisma ./prisma
COPY prisma.config.ts ./
# npm ci = npm install بس بيلتزم بالـ lock file حرفياً (≈ composer install)
# الـ postinstall بيعمل prisma generate
# --mount=type=cache: Docker بيحتفظ بـ cache تبع npm بين البناءات،
# فتاني مرة ما بيرجع يحمّل المكتبات من الإنترنت (مهم إذا النت بطيء)
RUN --mount=type=cache,target=/root/.npm \
  npm ci --prefer-offline --no-audit --no-fund

# ─────────────────────────────────────────────────────────────
# 2) build: TypeScript ← JavaScript بمجلد dist
# ─────────────────────────────────────────────────────────────
FROM deps AS build
COPY tsconfig.json ./
COPY src ./src
RUN npm run build

# ─────────────────────────────────────────────────────────────
# 3) prod-deps: مكتبات الـ production بس (≈ composer install --no-dev)
# ما منحمّل المكتبات مرة تانية: مناخد node_modules من deps ومنحذف منها مكتبات التطوير.
# هيك التحميل من الإنترنت بيصير مرة وحدة بس بدل مرتين.
# ─────────────────────────────────────────────────────────────
FROM deps AS prod-deps
RUN npm prune --omit=dev --ignore-scripts --no-audit --no-fund

# ─────────────────────────────────────────────────────────────
# 4) migrate: نفس deps (فيها Prisma CLI)، بتطبّق الـ migrations وبتطلع
# ≈ php artisan migrate --force بأول الـ deploy
# ─────────────────────────────────────────────────────────────
FROM deps AS migrate
ENV NODE_ENV=production
USER node
CMD ["npx", "prisma", "migrate", "deploy"]

# ─────────────────────────────────────────────────────────────
# 5) runtime: الـ image النهائية اللي بتشتغل بالـ production
# ─────────────────────────────────────────────────────────────
FROM node:${NODE_VERSION}-slim AS runtime
ENV NODE_ENV=production
WORKDIR /app

COPY --from=prod-deps --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/dist ./dist
COPY --chown=node:node package.json ./

# مجلد الملفات المرفوعة. بالـ compose منربطه بـ volume مشان ما تضيع الملفات لما تتحدّث الـ image
RUN mkdir -p storage/uploads && chown -R node:node storage

# ⚠️ ما منشغّل التطبيق كـ root: إذا حدا لقى ثغرة، ما بياخد صلاحيات على كل الـ container
USER node

EXPOSE 3000

# Docker بيسأل /health كل 30 ثانية. إذا فشل 3 مرات، بيعتبر الـ container "unhealthy"
# (ما في curl بالـ slim image، فمنستخدم fetch تبع Node نفسه)
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:' + (process.env.PORT || 3000) + '/health').then((r) => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"]

# الافتراضي الـ API. الـ worker بيستخدم نفس الـ image بس بأمر تاني: node dist/worker.js
CMD ["node", "dist/server.js"]
