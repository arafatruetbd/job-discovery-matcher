FROM node:22-alpine AS base
WORKDIR /app
RUN corepack enable

FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json apps/api/package.json
COPY apps/worker/package.json apps/worker/package.json
COPY apps/web/package.json apps/web/package.json
COPY packages/config/package.json packages/config/package.json
COPY packages/database/package.json packages/database/package.json
COPY packages/shared/package.json packages/shared/package.json
RUN pnpm install --frozen-lockfile

FROM deps AS build
COPY . .
RUN pnpm --filter @job-matcher/worker... build

FROM base AS runtime
ENV NODE_ENV=production
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/packages ./packages
COPY --from=build /app/apps/worker ./apps/worker
RUN mkdir -p /app/node_modules/@job-matcher \
  && ln -sfn /app/packages/config /app/node_modules/@job-matcher/config \
  && ln -sfn /app/packages/database /app/node_modules/@job-matcher/database \
  && ln -sfn /app/packages/shared /app/node_modules/@job-matcher/shared \
  && mkdir -p /app/apps/worker/dist/packages/database/src \
  && printf "module.exports = require('/app/packages/database/dist/database/src/index.js');\n" > /app/apps/worker/dist/packages/database/src/index.ts
WORKDIR /app/apps/worker
CMD ["node", "dist/apps/worker/src/main.js"]
