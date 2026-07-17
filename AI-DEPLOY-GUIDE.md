# 需求看板 · 一键部署指南

> 本文档面向 **AI Agent**，说明如何将此部署包安装并发布为可多人访问的站内网站。

---

## 项目概览

这是一个 **营销需求收集与任务管理系统**，包含三个页面：

| 页面 | 功能 |
|------|------|
| 需求填写 | 业务方提交投放需求（支持多素材、多版混投） |
| 需求汇总 | 管理员查看/编辑/审批所有需求，导出 Excel |
| 任务看板 | 拖拽式任务管理，分配 PM、标记状态 |

**技术栈**：React 19 + TypeScript + Vite 8（前端） + Express 5 + SQLite（后端），单进程运行，前后端同源。

---

## 前置条件

部署目标机器需要：

- **Node.js >= 18** — 运行环境
- **npm** — 包管理
- **编译工具** — better-sqlite3 是 C++ 原生模块，需要编译：
  - macOS：`xcode-select --install`
  - Ubuntu/Debian：`sudo apt install -y python3 make gcc g++`
  - CentOS/RHEL：`sudo yum install -y python3 make gcc gcc-c++`

---

## 快速部署（一键）

```bash
# 1. 进入部署包目录
cd deploy-package/

# 2. 执行一键脚本
bash setup.sh
```

脚本会自动完成：环境检查 → 生成密码 → npm install → 构建前端 → 启动服务。

最后会让你选择启动方式：前台运行（适合测试）或 PM2 守护（适合生产）。

---

## 手动部署

如果一键脚本不适用，分步执行：

```bash
cd deploy-package/demand-system/

# 1. 生成配置
cp .env.template .env
# 编辑 .env，修改 ADMIN_PASSWORD

# 2. 安装依赖
npm install

# 3. 构建前端
npm run build

# 4. 启动服务
node server.js
# 或用 PM2：pm2 start server.js --name demand-kanban
```

---

## 配置说明

编辑 `demand-system/.env`：

| 变量 | 说明 | 默认值 |
|------|------|--------|
| PORT | 服务端口 | 8090 |
| CORS_ORIGIN | 跨域白名单（多人访问必填） | 空 |
| API_KEY | API 访问密钥 | 自动生成 |
| ADMIN_PASSWORD | 管理员登录密码 | 自动生成 |
| VITE_API_URL | 前端 API 地址（同源留空） | 空 |
| VITE_API_KEY | 前端密钥（需与 API_KEY 一致） | 自动生成 |

---

## 多人多端访问配置

1. **开放端口**：云服务器安全组放行 8090 端口
2. **设置 CORS**：`.env` 中设置 `CORS_ORIGIN=http://服务器IP:8090`
3. **（可选）Nginx 反代 + HTTPS**：

```nginx
server {
    listen 80;
    server_name your-domain.com;
    location / {
        proxy_pass http://127.0.0.1:8090;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }
}
```

---

## 常见问题

**Q: npm install 报错 "better-sqlite3 编译失败"**
→ 检查 python3、make、gcc/g++ 是否安装

**Q: 端口被占用**
→ 修改 .env 中 PORT，或 `lsof -i :8090` 查看占用进程

**Q: 浏览器访问 CORS 报错**
→ 确保 .env 中 CORS_ORIGIN 包含访问来源的地址

**Q: 数据库在哪里**
→ `demand-system/data.sqlite`，首次启动自动创建，WAL 模式

**Q: 如何更新**
→ 替换源文件后重新 `npm run build`，重启服务

---

## 包内文件结构

```
deploy-package/
├── setup.sh              # 一键部署脚本
├── AI-DEPLOY-GUIDE.md    # 本文档
├── Dockerfile            # Docker 部署（备选）
└── demand-system/        # 项目源码
    ├── .env.template
    ├── package.json
    ├── server.js         # 后端入口
    ├── index.html        # SPA 入口
    └── src/              # React 前端源码
```
