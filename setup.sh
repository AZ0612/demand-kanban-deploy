#!/usr/bin/env bash
set -e

# ═══════════════════════════════════════════════════════════
#  需求看板 — 一键部署脚本
#  自动完成：环境检查 → 生成配置 → 安装依赖 → 构建 → 启动
# ═══════════════════════════════════════════════════════════

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
CYAN='\033[0;36m'
NC='\033[0m'

step()  { echo -e "\n${CYAN}[$1/6]${NC} $2"; }
ok()    { echo -e "  ${GREEN}✓${NC} $1"; }
warn()  { echo -e "  ${YELLOW}⚠${NC} $1"; }
fail()  { echo -e "  ${RED}✗${NC} $1"; exit 1; }

echo -e "${CYAN}"
echo "╔══════════════════════════════════════════════╗"
echo "║       需求看板 · 一键部署脚本               ║"
echo "║       Demand Kanban · One-Click Setup        ║"
echo "╚══════════════════════════════════════════════╝"
echo -e "${NC}"

# 进入脚本所在目录
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$SCRIPT_DIR"

APP_DIR="$SCRIPT_DIR/demand-system"

# ═══════════════════════════════════════════════════════════
# [1/6] 环境检查
# ═══════════════════════════════════════════════════════════
step "1" "检查运行环境..."

# Node.js >= 18
if command -v node &>/dev/null; then
  NODE_VER=$(node -v | cut -d'v' -f2 | cut -d'.' -f1)
  if [ "$NODE_VER" -ge 18 ]; then
    ok "Node.js $(node -v)"
  else
    fail "Node.js 版本过低（当前 $(node -v)），需要 >= 18"
  fi
else
  fail "未检测到 Node.js，请先安装：https://nodejs.org/"
fi

# npm
if command -v npm &>/dev/null; then
  ok "npm $(npm -v)"
else
  fail "未检测到 npm"
fi

# 编译工具（better-sqlite3 的原生编译依赖）
MISSING_TOOLS=""
for tool in python3 make; do
  if ! command -v $tool &>/dev/null; then
    MISSING_TOOLS="$MISSING_TOOLS $tool"
  fi
done
# gcc 或 g++
if ! command -v gcc &>/dev/null && ! command -v g++ &>/dev/null; then
  MISSING_TOOLS="$MISSING_TOOLS gcc/g++"
fi

if [ -n "$MISSING_TOOLS" ]; then
  warn "缺少编译工具:$MISSING_TOOLS（better-sqlite3 编译需要）"
  echo "  安装命令："
  OS="$(uname -s)"
  if [ "$OS" = "Darwin" ]; then
    echo "    xcode-select --install"
  elif [ -f /etc/debian_version ]; then
    echo "    sudo apt install -y python3 make gcc g++"
  elif [ -f /etc/redhat-release ]; then
    echo "    sudo yum install -y python3 make gcc gcc-c++"
  fi
  echo -n "  是否继续？（缺少编译工具会导致 npm install 失败）[y/N] "
  read -r answer
  if [ "$answer" != "y" ] && [ "$answer" != "Y" ]; then
    exit 1
  fi
else
  ok "编译工具就绪（python3, make, gcc/g++）"
fi

# ═══════════════════════════════════════════════════════════
# [2/6] 生成 .env 配置
# ═══════════════════════════════════════════════════════════
step "2" "生成配置文件..."

if [ -f "$APP_DIR/.env" ]; then
  warn ".env 已存在，跳过生成"
else
  cp "$APP_DIR/.env.template" "$APP_DIR/.env"

  # 自动生成随机密码和密钥
  RANDOM_PW=$(openssl rand -base64 12 2>/dev/null || cat /dev/urandom | base64 | head -c 16)
  RANDOM_KEY=$(openssl rand -hex 16 2>/dev/null || cat /dev/urandom | base64 | head -c 32)

  # macOS sed 兼容
  if [ "$(uname -s)" = "Darwin" ]; then
    sed -i '' "s/^ADMIN_PASSWORD=.*/ADMIN_PASSWORD=$RANDOM_PW/" "$APP_DIR/.env"
    sed -i '' "s/^API_KEY=.*/API_KEY=$RANDOM_KEY/" "$APP_DIR/.env"
    sed -i '' "s/^VITE_API_KEY=.*/VITE_API_KEY=$RANDOM_KEY/" "$APP_DIR/.env"
  else
    sed -i "s/^ADMIN_PASSWORD=.*/ADMIN_PASSWORD=$RANDOM_PW/" "$APP_DIR/.env"
    sed -i "s/^API_KEY=.*/API_KEY=$RANDOM_KEY/" "$APP_DIR/.env"
    sed -i "s/^VITE_API_KEY=.*/VITE_API_KEY=$RANDOM_KEY/" "$APP_DIR/.env"
  fi

  ok ".env 已生成（密码和密钥已随机生成）"
  echo -e "  ${YELLOW}管理员密码: ${RANDOM_PW}${NC}"
  echo -e "  ${YELLOW}API 密钥:    ${RANDOM_KEY}${NC}"
fi

# ═══════════════════════════════════════════════════════════
# [3/6] 安装依赖
# ═══════════════════════════════════════════════════════════
step "3" "安装项目依赖（包含构建工具）..."

cd "$APP_DIR"
npm install
ok "依赖安装完成"

# ═══════════════════════════════════════════════════════════
# [4/6] 构建前端
# ═══════════════════════════════════════════════════════════
step "4" "构建前端资源..."

npm run build
ok "前端构建完成"

if [ ! -d "dist" ]; then
  fail "构建失败：dist 目录不存在"
fi

# ═══════════════════════════════════════════════════════════
# [5/6] 启动服务
# ═══════════════════════════════════════════════════════════
step "5" "启动服务..."

echo "  请选择启动方式："
echo "    1) 直接运行（前台，适合测试）"
echo "    2) PM2 守护进程（后台，适合生产）"
echo -n "  请输入 [1/2]（默认 1）: "
read -r choice
choice=${choice:-1}

if [ "$choice" = "2" ]; then
  if ! command -v pm2 &>/dev/null; then
    echo -n "  PM2 未安装，是否全局安装？[Y/n] "
    read -r install_pm2
    if [ "$install_pm2" != "n" ] && [ "$install_pm2" != "N" ]; then
      npm install -g pm2
    else
      echo "  回退到直接运行模式"
      node server.js
      exit 0
    fi
  fi
  pm2 start server.js --name demand-kanban
  pm2 save
  ok "PM2 已启动（demand-kanban）"
  echo "  管理命令："
  echo "    pm2 status         查看状态"
  echo "    pm2 logs           查看日志"
  echo "    pm2 restart all    重启服务"
else
  echo "  正在前台启动服务（Ctrl+C 停止）..."
  node server.js
fi

# ═══════════════════════════════════════════════════════════
# [6/6] 访问信息（PM2 模式时显示）
# ═══════════════════════════════════════════════════════════
if [ "$choice" = "2" ]; then
  PORT=$(grep -oP '^PORT=\K.*' "$APP_DIR/.env" 2>/dev/null || echo "8090")
  # 自动检测本机 IP
  if [ "$(uname -s)" = "Darwin" ]; then
    LOCAL_IP=$(ifconfig | grep "inet " | grep -v 127.0.0.1 | awk '{print $2}' | head -1)
  else
    LOCAL_IP=$(hostname -I 2>/dev/null | awk '{print $1}')
  fi

  echo ""
  echo -e "${GREEN}╔══════════════════════════════════════════════╗${NC}"
  echo -e "${GREEN}║  🎉 部署完成！                              ║${NC}"
  echo -e "${GREEN}╠══════════════════════════════════════════════╣${NC}"
  echo -e "${GREEN}║${NC}  本地访问: ${CYAN}http://localhost:${PORT}${NC}"
  if [ -n "$LOCAL_IP" ]; then
    echo -e "${GREEN}║${NC}  局域网访问: ${CYAN}http://${LOCAL_IP}:${PORT}${NC}"
    echo -e "${GREEN}║${NC}              （请设置 CORS_ORIGIN 后使用）"
  fi
  echo -e "${GREEN}╠══════════════════════════════════════════════╣${NC}"
  echo -e "${GREEN}║${NC}  ${YELLOW}⚠️  安全提醒：${NC}"
  echo -e "${GREEN}║${NC}  1. 修改 .env 中 ADMIN_PASSWORD"
  echo -e "${GREEN}║${NC}  2. 设置 CORS_ORIGIN=服务器IP:${PORT}"
  echo -e "${GREEN}║${NC}  3. 开放防火墙端口 ${PORT}"
  echo -e "${GREEN}║${NC}  4. 建议配置 Nginx 反代 + HTTPS"
  echo -e "${GREEN}╚══════════════════════════════════════════════╝${NC}"
fi
