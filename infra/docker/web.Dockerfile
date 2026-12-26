FROM node:22-alpine AS builder
RUN corepack enable && corepack prepare pnpm@10.0.0 --activate
WORKDIR /app

COPY pnpm-workspace.yaml package.json tsconfig.base.json ./
COPY packages/config/package.json packages/config/
COPY packages/contracts/package.json packages/contracts/
COPY packages/validation/package.json packages/validation/
COPY apps/web/package.json apps/web/

RUN pnpm install --frozen-lockfile || pnpm install

COPY packages ./packages
COPY apps/web ./apps/web

RUN pnpm --filter @documind/contracts build \
 && pnpm --filter @documind/validation build \
 && pnpm --filter @documind/web build

FROM nginx:1.27-alpine
COPY --from=builder /app/apps/web/dist /usr/share/nginx/html
COPY infra/nginx/web-spa.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
