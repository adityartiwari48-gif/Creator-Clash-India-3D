@echo off
title Creator Clash India 3D
cd /d "%~dp0"

echo ==========================================
echo   Creator Clash India 3D - Local Launcher
echo ==========================================
echo.

if exist "dist\index.html" goto SERVE_DIST

echo First-time setup: building game files...
where node >nul 2>nul
if errorlevel 1 (
    echo [ERROR] Node.js is not installed on this PC.
    echo Please install Node.js LTS from https://nodejs.org and run this file again.
    pause
    exit /b 1
)

if not exist "node_modules" (
    echo Installing packages... ^(only needed once^)
    call npm install
    if errorlevel 1 (
        echo [ERROR] npm install failed. Check your internet connection.
        pause
        exit /b 1
    )
)

echo Building game...
call npm run build
if errorlevel 1 (
    echo [ERROR] Build failed.
    pause
    exit /b 1
)

:SERVE_DIST
where python >nul 2>nul
if not errorlevel 1 (
    echo Starting Creator Clash India 3D at http://127.0.0.1:4173 ...
    echo Close this window when you finish playing.
    start "" "http://127.0.0.1:4173"
    python -m http.server 4173 --bind 127.0.0.1 --directory dist
    exit /b 0
)

where node >nul 2>nul
if not errorlevel 1 (
    echo Starting Creator Clash India 3D at http://127.0.0.1:4173 ...
    echo Close this window when you finish playing.
    start "" "http://127.0.0.1:4173"
    node -e "const h=require('http'),f=require('fs'),p=require('path');const d=p.resolve('dist');const m={'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.svg':'image/svg+xml','.glb':'model/gltf-binary','.mp3':'audio/mpeg','.wav':'audio/wav','.wasm':'application/wasm'};h.createServer((q,s)=>{const u=(q.url||'/').split('?')[0];let fp=p.join(d,u==='/'?'index.html':u);if(!fp.startsWith(d)||!f.existsSync(fp)||f.statSync(fp).isDirectory())fp=p.join(d,'index.html');s.writeHead(200,{'Content-Type':m[p.extname(fp).toLowerCase()]||'application/octet-stream'});f.createReadStream(fp).pipe(s);}).listen(4173,'127.0.0.1',()=>console.log('Running on http://127.0.0.1:4173'));"
    exit /b 0
)

echo [ERROR] Neither Python nor Node.js was found on this PC.
echo Install Node.js LTS from https://nodejs.org or Python 3 and double-click again.
pause
