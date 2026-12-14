# ---- build ---------------------------------------------------------------
FROM node:22-slim AS build
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY front/package.json front/package-lock.json ./front/
RUN cd front && npm ci

COPY . .
# link shown in the header; set with: docker build --build-arg SOURCE_URL=https://github.com/you/twineo
ARG SOURCE_URL=https://codeberg.org/CloudyyUw/twineo
# experimental features (VOD download) are off in public images
RUN printf 'VITE_ENABLE_EXPERIMENTAL=false\nVITE_SOURCE_URL=%s\n' "$SOURCE_URL" > front/.env \
 && cd front && npm run build \
 && cd .. && npm run build:setup-node \
 && npm run build:css

# ---- runtime -------------------------------------------------------------
FROM node:22-slim
ENV NODE_ENV=production PORT=3000
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY --from=build /app/build ./build
COPY --from=build /app/public ./public
COPY --from=build /app/templates ./templates

USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s \
  CMD node -e "fetch('http://127.0.0.1:'+process.env.PORT+'/api').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "build/src/index.js"]
