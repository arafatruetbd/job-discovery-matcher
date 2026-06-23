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
ARG NEXT_PUBLIC_API_BASE_URL
ARG NEXT_PUBLIC_APP_NAME="Job Discovery Matcher"
ARG NEXT_PUBLIC_DEFAULT_PAGE_SIZE=20
ARG NEXT_PUBLIC_COLLECTION_POLL_INTERVAL_MS=7000
ENV NEXT_PUBLIC_API_BASE_URL=${NEXT_PUBLIC_API_BASE_URL}
ENV NEXT_PUBLIC_APP_NAME=${NEXT_PUBLIC_APP_NAME}
ENV NEXT_PUBLIC_DEFAULT_PAGE_SIZE=${NEXT_PUBLIC_DEFAULT_PAGE_SIZE}
ENV NEXT_PUBLIC_COLLECTION_POLL_INTERVAL_MS=${NEXT_PUBLIC_COLLECTION_POLL_INTERVAL_MS}
COPY . .
RUN pnpm --filter @job-matcher/web... build

FROM base AS runtime
ENV NODE_ENV=production
COPY --from=build /app/package.json /app/pnpm-lock.yaml /app/pnpm-workspace.yaml ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/apps/web ./apps/web
COPY --from=build /app/packages/config ./packages/config
EXPOSE 3000
CMD ["pnpm", "--filter", "@job-matcher/web", "start"]
