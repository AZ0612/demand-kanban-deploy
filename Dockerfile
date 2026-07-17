# ═══════════════════════════════════════════════════════════
#  需求看板 Docker 镜像
#  构建：docker build -t demand-kanban .
#  运行：docker run -d -p 8090:8090 -v $(pwd)/data:/app/data demand-kanban
# ═══════════════════════════════════════════════════════════

# ── Stage 1: 构建阶段 ──
FROM node:20-alpine AS builder

# better-sqlite3 编译依赖
RUN apk add --no-cache python3 make g++

WORKDIR /build

# 先复制 package 文件，利用 Docker 缓存层
COPY demand-system/package.json demand-system/package-lock.json ./
RUN npm install

# 复制全部源码并构建
COPY demand-system/ .
RUN npm run build

# ── Stage 2: 生产阶段 ──
FROM node:20-alpine

# better-sqlite3 运行时编译依赖
RUN apk add --no-cache python3 make g++

WORKDIR /app

# 从构建阶段复制产物
COPY --from=builder /build/dist ./dist
COPY --from=builder /build/server.js ./
COPY --from=builder /build/package.json /build/package-lock.json ./

# 仅安装生产依赖
RUN npm install --production

# 创建数据持久化目录
RUN mkdir -p /app/data
VOLUME ["/app/data"]

EXPOSE 8090

# 设置环境变量（可运行时覆盖）
ENV PORT=8090
ENV ADMIN_PASSWORD=admin123

CMD ["node", "server.js"]
