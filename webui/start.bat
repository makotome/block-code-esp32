@echo off
echo 🚀 ESP32-S3 可视化编程平台 - 启动脚本
echo ==================================

REM 检查是否在webui目录
if not exist package.json (
    echo ❌ 请在webui目录下运行此脚本
    pause
    exit /b 1
)

REM 检查Node.js是否安装
node --version >nul 2>&1
if errorlevel 1 (
    echo ❌ 未检测到Node.js，请先安装Node.js
    echo    下载地址: https://nodejs.org/
    pause
    exit /b 1
)

REM 检查npm是否可用
npm --version >nul 2>&1
if errorlevel 1 (
    echo ❌ 未检测到npm
    pause
    exit /b 1
)

echo ✅ Node.js和npm已安装

REM 检查是否已安装依赖
if not exist node_modules (
    echo 📦 正在安装依赖...
    npm install
    if errorlevel 1 (
        echo ❌ 依赖安装失败
        pause
        exit /b 1
    )
    echo ✅ 依赖安装完成
) else (
    echo ✅ 依赖已安装
)

echo.
echo 🌟 启动开发服务器...
echo    浏览器要求: Chrome 89+ 或 Edge 89+
echo    访问地址: http://localhost:3000
echo.
echo ⚠️  注意事项:
echo    1. Web Serial API仅在HTTPS或localhost环境下可用
echo    2. 需要手动授权串口访问权限
echo    3. 不能与Arduino IDE串口监视器同时连接
echo.

REM 启动开发服务器
npm run dev

pause