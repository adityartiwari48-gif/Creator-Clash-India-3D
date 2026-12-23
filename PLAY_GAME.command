#!/bin/bash
cd "$(dirname "$0")"

echo "=========================================="
echo "  Creator Clash India 3D - Local Launcher"
echo "=========================================="
echo ""

if [ ! -f "dist/index.html" ]; then
  if ! command -v node >/dev/null 2>&1; then
    echo "[ERROR] Node.js is not installed. Install Node.js LTS from https://nodejs.org"
    exit 1
  fi
  if [ ! -d "node_modules" ]; then
    echo "Installing packages (first time only)..."
    npm install || exit 1
  fi
  echo "Building game..."
  npm run build || exit 1
fi

URL="http://127.0.0.1:4173"
if command -v open >/dev/null 2>&1; then
  (sleep 1 && open "$URL") &
elif command -v xdg-open >/dev/null 2>&1; then
  (sleep 1 && xdg-open "$URL") &
fi

if command -v python3 >/dev/null 2>&1; then
  echo "Game running at $URL (press Ctrl+C to stop)"
  python3 -m http.server 4173 --bind 127.0.0.1 --directory dist
elif command -v node >/dev/null 2>&1; then
  echo "Game running at $URL (press Ctrl+C to stop)"
  node -e "const h=require('http'),f=require('fs'),p=require('path');const d=p.resolve('dist');const m={'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.svg':'image/svg+xml','.glb':'model/gltf-binary','.mp3':'audio/mpeg','.wav':'audio/wav','.wasm':'application/wasm'};h.createServer((q,s)=>{const u=(q.url||'/').split('?')[0];let fp=p.join(d,u==='/'?'index.html':u);if(!fp.startsWith(d)||!f.existsSync(fp)||f.statSync(fp).isDirectory())fp=p.join(d,'index.html');s.writeHead(200,{'Content-Type':m[p.extname(fp).toLowerCase()]||'application/octet-stream'});f.createReadStream(fp).pipe(s);}).listen(4173,'127.0.0.1');"
else
  echo "[ERROR] Install Python 3 or Node.js LTS to run locally."
fi
