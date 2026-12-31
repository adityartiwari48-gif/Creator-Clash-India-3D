import fs from 'fs';
import path from 'path';

const nmDir = path.resolve(process.cwd(), 'node_modules');
if (!fs.existsSync(nmDir)) process.exit(0);

function removeIfExists(relPath) {
  const full = path.join(nmDir, relPath);
  if (fs.existsSync(full)) {
    try {
      fs.rmSync(full, { recursive: true, force: true });
    } catch {
      // ignore unwritable files
    }
  }
}

// Unused @firebase/firestore bundles not imported by this web app
const unusedPaths = [
  '@firebase/firestore/dist/intermediate',
  '@firebase/firestore/dist/lite',
  // Unused non-browser Firebase Auth targets
  '@firebase/auth/dist/cordova',
  '@firebase/auth/dist/rn',
  '@firebase/auth/dist/web-extension-cjs',
  '@firebase/auth/dist/web-extension-esm',
  // Unused Rapier physics dep pulled in by @types/three (app uses cannon-es)
  '@dimforge',
  // Unused Three.js WebGPU/TSL builds (app uses WebGLRenderer)
  'three/build/three.webgpu.js',
  'three/build/three.webgpu.nodes.js',
  'three/build/three.tsl.js',
  // Unused Three.js addon directories (app only uses RoomEnvironment, GLTFLoader, SkeletonUtils, BufferGeometryUtils)
  'three/examples/jsm/libs',
  'three/examples/jsm/tsl',
  'three/examples/jsm/inspector',
  'three/examples/jsm/postprocessing',
  'three/examples/jsm/exporters',
  'three/examples/jsm/transpiler',
  'three/examples/jsm/webxr',
];

for (const rel of unusedPaths) {
  removeIfExists(rel);
}

// Remove source map (*.map) files from node_modules to keep the production build well under 250 MB
function removeSourceMaps(dir) {
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return;
  }
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      removeSourceMaps(full);
    } else if (entry.isFile() && entry.name.endsWith('.map')) {
      try {
        fs.rmSync(full, { force: true });
      } catch {
        // ignore unwritable files
      }
    }
  }
}

removeSourceMaps(nmDir);
