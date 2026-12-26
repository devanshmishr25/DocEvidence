FROM node:22-alpine AS base
RUN corepack enable && corepack prepare pnpm@10.0.0 --activate
WORKDIR /app

COPY pnpm-workspace.yaml package.json tsconfig.base.json ./
COPY packages/config/package.json packages/config/
COPY packages/contracts/package.json packages/contracts/
COPY packages/validation/package.json packages/validation/
COPY apps/api/package.json apps/api/

RUN pnpm install --frozen-lockfile || pnpm install

COPY packages ./packages
COPY apps/api ./apps/api

RUN pnpm --filter @documind/contracts build \
 && pnpm --filter @documind/validation build \
 && pnpm --filter @documind/api db:generate \
 && pnpm --filter @documind/api build

ENV NODE_ENV=production
EXPOSE 4000
CMD ["node", "apps/api/dist/server.js"]
