#!/bin/bash

echo "🔍 检查Node.js环境..."

# 检查Node.js
if command -v node &> /dev/null; then
    echo "✅ Node.js已安装: $(node --version)"
else
    echo "❌ Node.js未安装"
    echo ""
    echo "📋 安装说明："
    echo "1. 访问 https://nodejs.org/ 下载LTS版本"
    echo "2. 或使用Homebrew: brew install node"
    echo "3. 或使用官方安装包进行安装"
    exit 1
fi

# 检查npm
if command -v npm &> /dev/null; then
    echo "✅ npm已安装: $(npm --version)"
else
    echo "❌ npm未安装"
    exit 1
fi

echo ""
echo "🎉 Node.js环境检查完成！"
echo "现在可以运行以下命令："
echo "  cd webui"
echo "  npm install"
echo "  npm run dev"