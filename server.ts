import express from 'express';
import http from 'http';
import path from 'path';
import fs from 'fs';
import os from 'os';
import { fileURLToPath } from 'url';
import { WebSocket, WebSocketServer } from 'ws';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

type ArenaId = 'creator_studio' | 'gaming_expo' | 'mumbai_rooftop';

interface ClientMeta {
  id: string;
  transport: 'ws' | 'http';
  ws: WebSocket | null;
  httpQueue: Record<string, unknown>[];
  httpWaiters: Array<(msgs: Record<string, unknown>[]) => void>;
  lastSeen: number;
  fighterId: string;
  arenaId: ArenaId;
  roomCode: string | null;
  role: 'host' | 'guest' | null;
}

interface Room {
  code: string;
  host: ClientMeta;
  guest: ClientMeta | null;
  arenaId: ArenaId;
  started: boolean;
  rematchVotes: Set<string>;
}

const clients = new Map<string, ClientMeta>();
const rooms = new Map<string, Room>();
const matchQueue: ClientMeta[] = [];

let nextClientSeq = 1;

function isClientAlive(meta: ClientMeta): boolean {
  if (meta.transport === 'ws') {
    return meta.ws !== null && meta.ws.readyState === WebSocket.OPEN;
  }
  return Date.now() - meta.lastSeen < 25000;
}

function sendJson(metaOrWs: ClientMeta | WebSocket | null, payload: Record<string, unknown>): void {
  if (!metaOrWs) return;
  if ('transport' in metaOrWs) {
    if (metaOrWs.transport === 'ws') {
      if (metaOrWs.ws && metaOrWs.ws.readyState === WebSocket.OPEN) {
        metaOrWs.ws.send(JSON.stringify(payload));
      }
      return;
    }
    metaOrWs.httpQueue.push(payload);
    if (metaOrWs.httpQueue.length > 80) {
      metaOrWs.httpQueue.splice(0, metaOrWs.httpQueue.length - 80);
    }
    if (metaOrWs.httpWaiters.length > 0) {
      const waiter = metaOrWs.httpWaiters.shift()!;
      const batch = metaOrWs.httpQueue.splice(0, metaOrWs.httpQueue.length);
      waiter(batch);
    }
    return;
  }
  if (metaOrWs.readyState === WebSocket.OPEN) {
    metaOrWs.send(JSON.stringify(payload));
  }
}

function generateRoomCode(): string {
  for (let attempt = 0; attempt < 100; attempt++) {
    let code = '';
    for (let i = 0; i < 5; i++) {
      code += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
    }
    if (!rooms.has(code)) return code;
  }
  return `${Math.floor(10000 + Math.random() * 89999)}`;
}

function removeFromQueue(meta: ClientMeta): void {
  const idx = matchQueue.indexOf(meta);
  if (idx !== -1) {
    matchQueue.splice(idx, 1);
  }
}

function leaveCurrentRoom(meta: ClientMeta, notifyOpponent = true): void {
  if (!meta.roomCode) return;
  const room = rooms.get(meta.roomCode);
  meta.roomCode = null;
  meta.role = null;
  if (!room) return;

  const isHost = room.host.id === meta.id;
  const other = isHost ? room.guest : room.host;

  if (notifyOpponent && other) {
    other.roomCode = null;
    other.role = null;
    sendJson(other, {
      type: 'opponent_left',
      message: 'Your opponent disconnected from the room.',
    });
  }
  rooms.delete(room.code);
}

function startPairMatch(host: ClientMeta, guest: ClientMeta, code: string, arenaId: ArenaId): void {
  host.roomCode = code;
  host.role = 'host';
  guest.roomCode = code;
  guest.role = 'guest';

  const room: Room = {
    code,
    host,
    guest,
    arenaId,
    started: true,
    rematchVotes: new Set<string>(),
  };
  rooms.set(code, room);

  const shared = {
    type: 'match_start',
    roomCode: code,
    arenaId,
    p1FighterId: host.fighterId,
    p2FighterId: guest.fighterId,
  };
  sendJson(host, { ...shared, role: 'host' });
  sendJson(guest, { ...shared, role: 'guest' });
}

function normalizeArenaId(val: unknown): ArenaId {
  if (val === 'creator_studio' || val === 'gaming_expo' || val === 'mumbai_rooftop') {
    return val;
  }
  return 'mumbai_rooftop';
}

function normalizeFighterId(val: unknown): string {
  if (typeof val === 'string' && val.length > 0 && val.length < 40) {
    return val;
  }
  return 'sourav_joshi';
}

const GLB_ALLOWED_FILES = new Set<string>([
  'bj2fat.glb', // sourav_joshi (new model)
  '4xks1g.glb', // gamerfleet
  '2zwy81.glb', // scout_sniper (new model)
  'bq6ifw.glb', // triggered_insaan
  'srng1h.glb', // techno_gamerz
  'afgiui.glb', // total_gaming
  'o23c7f.glb', // mythpat
  '2r4hn8.glb', // carryminati
  'v25ufp.glb', // dhruv_explainer
  'l1b5tt.glb', // ashish_sketch
  '61iz38.glb', // samay_chess
]);

const GLB_CACHE_DIR = path.join(os.tmpdir(), 'creator-clash-glbs');
const glbInflight = new Map<string, Promise<string | null>>();
const glbFailureUntil = new Map<string, number>();

function isValidGlbFile(filePath: string): boolean {
  try {
    const stat = fs.statSync(filePath);
    if (stat.size < 28) return false;
    const fd = fs.openSync(filePath, 'r');
    const header = Buffer.alloc(12);
    try {
      fs.readSync(fd, header, 0, 12, 0);
    } finally {
      fs.closeSync(fd);
    }
    const magic = header.readUInt32LE(0);
    const declaredLength = header.readUInt32LE(8);
    return magic === 0x46546c67 && stat.size >= declaredLength;
  } catch {
    return false;
  }
}

async function fetchAndCacheGlb(fileName: string): Promise<string | null> {
  const targetPath = path.join(GLB_CACHE_DIR, fileName);
  if (isValidGlbFile(targetPath)) {
    return targetPath;
  }

  const failUntil = glbFailureUntil.get(fileName) ?? 0;
  if (Date.now() < failUntil) {
    return null;
  }

  const existing = glbInflight.get(fileName);
  if (existing) return existing;

  const task = (async (): Promise<string | null> => {
    try {
      fs.mkdirSync(GLB_CACHE_DIR, { recursive: true });
      const upstreamUrl = `https://files.catbox.moe/${fileName}`;
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 6000);
      try {
        const response = await fetch(upstreamUrl, { signal: controller.signal });
        if (!response.ok) {
          glbFailureUntil.set(fileName, Date.now() + 180000);
          return null;
        }
        const arrayBuf = await response.arrayBuffer();
        clearTimeout(timeout);
        if (arrayBuf.byteLength < 28) {
          glbFailureUntil.set(fileName, Date.now() + 180000);
          return null;
        }
        const buf = Buffer.from(arrayBuf);
        const magic = buf.readUInt32LE(0);
        const declaredLength = buf.readUInt32LE(8);
        if (magic !== 0x46546c67 || buf.byteLength < declaredLength) {
          glbFailureUntil.set(fileName, Date.now() + 180000);
          return null;
        }
        const tmpPath = `${targetPath}.${process.pid}.${Date.now()}.tmp`;
        fs.writeFileSync(tmpPath, buf);
        fs.renameSync(tmpPath, targetPath);
        glbFailureUntil.delete(fileName);
        return targetPath;
      } catch {
        clearTimeout(timeout);
      }
      glbFailureUntil.set(fileName, Date.now() + 180000);
      return null;
    } finally {
      glbInflight.delete(fileName);
    }
  })();

  glbInflight.set(fileName, task);
  return task;
}

async function bootstrap(): Promise<void> {
  const app = express();
  app.use(express.json());

  app.use('/api/online', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('X-Accel-Buffering', 'no');
    next();
  });

  app.get('/api/online/status', (_req, res) => {
    res.json({
      onlinePlayers: clients.size,
      activeRooms: rooms.size,
      queuedPlayers: matchQueue.length,
    });
  });

  app.get('/api/glb/:file', async (req, res) => {
    const rawFile = path.basename(String(req.params.file || ''));
    if (!GLB_ALLOWED_FILES.has(rawFile)) {
      res.status(404).end();
      return;
    }
    const cachedPath = await fetchAndCacheGlb(rawFile);
    if (!cachedPath) {
      res.status(502).end();
      return;
    }
    const stat = fs.statSync(cachedPath);
    res.setHeader('Content-Type', 'model/gltf-binary');
    res.setHeader('Cache-Control', 'public, max-age=604800, immutable');
    res.setHeader('ETag', `"${rawFile}-${stat.size}"`);
    res.sendFile(cachedPath);
  });

  function handleClientMessage(meta: ClientMeta, msg: Record<string, unknown>): void {
    meta.lastSeen = Date.now();
    const type = msg.type;
    if (type === 'ping') {
      sendJson(meta, { type: 'pong', onlinePlayers: clients.size });
      return;
    }

    if (type === 'host_room') {
      removeFromQueue(meta);
      leaveCurrentRoom(meta, true);
      meta.fighterId = normalizeFighterId(msg.fighterId);
      meta.arenaId = normalizeArenaId(msg.arenaId);
      const rawPreferred = typeof msg.preferredCode === 'string' ? msg.preferredCode.trim().toUpperCase() : '';
      let code = '';
      if (/^[A-Z2-9]{5}$/.test(rawPreferred)) {
        const existing = rooms.get(rawPreferred);
        if (!existing || !isClientAlive(existing.host) || existing.host.id === meta.id) {
          if (existing) rooms.delete(rawPreferred);
          code = rawPreferred;
        }
      }
      if (!code) {
        code = generateRoomCode();
      }
      meta.roomCode = code;
      meta.role = 'host';
      rooms.set(code, {
        code,
        host: meta,
        guest: null,
        arenaId: meta.arenaId,
        started: false,
        rematchVotes: new Set<string>(),
      });
      if (!msg.silent) {
        sendJson(meta, { type: 'room_hosted', code });
      }
      return;
    }

    if (type === 'join_room') {
      removeFromQueue(meta);
      leaveCurrentRoom(meta, true);
      const code = typeof msg.code === 'string' ? msg.code.trim().toUpperCase() : '';
      if (!code) {
        sendJson(meta, { type: 'room_error', message: 'Please enter a valid room code.' });
        return;
      }
      const room = rooms.get(code);
      if (!room) {
        sendJson(meta, { type: 'room_error', message: `Room "${code}" not found.` });
        return;
      }
      if (!isClientAlive(room.host)) {
        rooms.delete(code);
        sendJson(meta, { type: 'room_error', message: `Room "${code}" is no longer active.` });
        return;
      }
      if (room.guest || room.started) {
        sendJson(meta, { type: 'room_error', message: `Room "${code}" is already full.` });
        return;
      }
      if (room.host.id === meta.id) {
        sendJson(meta, { type: 'room_error', message: 'You cannot join your own room.' });
        return;
      }
      meta.fighterId = normalizeFighterId(msg.fighterId);
      startPairMatch(room.host, meta, code, room.arenaId);
      return;
    }

    if (type === 'find_match') {
      leaveCurrentRoom(meta, true);
      removeFromQueue(meta);
      meta.fighterId = normalizeFighterId(msg.fighterId);
      meta.arenaId = normalizeArenaId(msg.arenaId);

      while (matchQueue.length > 0) {
        const opponent = matchQueue.shift()!;
        if (opponent.id !== meta.id && isClientAlive(opponent)) {
          const code = generateRoomCode();
          startPairMatch(opponent, meta, code, opponent.arenaId);
          return;
        }
      }

      matchQueue.push(meta);
      sendJson(meta, { type: 'matchmaking_waiting', queueSize: matchQueue.length });
      return;
    }

    if (type === 'cancel_find') {
      removeFromQueue(meta);
      sendJson(meta, { type: 'matchmaking_cancelled' });
      return;
    }

    if (type === 'leave_room') {
      removeFromQueue(meta);
      leaveCurrentRoom(meta, true);
      return;
    }

    if (!meta.roomCode) return;
    const room = rooms.get(meta.roomCode);
    if (!room || !room.guest) return;
    const peer = room.host.id === meta.id ? room.guest : room.host;
    if (!peer || !isClientAlive(peer)) return;

    if (type === 'input') {
      sendJson(peer, {
        type: 'remote_input',
        x: typeof msg.x === 'number' ? Math.max(-1, Math.min(1, msg.x)) : 0,
        jump: Boolean(msg.jump),
        block: Boolean(msg.block),
      });
      return;
    }

    if (type === 'action') {
      const act = msg.action;
      if (act === 'punch' || act === 'kick' || act === 'grab' || act === 'super') {
        sendJson(peer, {
          type: 'remote_action',
          action: act,
        });
      }
      return;
    }

    if (type === 'state_sync' && room.host.id === meta.id) {
      sendJson(peer, {
        type: 'state_sync',
        state: msg.state,
      });
      return;
    }

    if (type === 'reaction') {
      const r = msg.reaction;
      if (r === 'gg' || r === 'nice_kick' || r === 'one_more' || r === 'wow') {
        sendJson(peer, {
          type: 'remote_reaction',
          reaction: r,
          fromRole: meta.role === 'host' ? 'host' : 'guest',
        });
      }
      return;
    }

    if (type === 'rematch') {
      room.rematchVotes.add(meta.id);
      sendJson(peer, { type: 'opponent_rematch_ready' });
      if (room.rematchVotes.has(room.host.id) && room.rematchVotes.has(room.guest.id)) {
        room.rematchVotes.clear();
        const shared = {
          type: 'rematch_start',
          roomCode: room.code,
          arenaId: room.arenaId,
          p1FighterId: room.host.fighterId,
          p2FighterId: room.guest.fighterId,
        };
        sendJson(room.host, { ...shared, role: 'host' });
        sendJson(room.guest, { ...shared, role: 'guest' });
      }
    }
  }

  app.post('/api/online/session', (_req, res) => {
    const id = `h_${nextClientSeq++}_${Date.now().toString(36)}`;
    const meta: ClientMeta = {
      id,
      transport: 'http',
      ws: null,
      httpQueue: [],
      httpWaiters: [],
      lastSeen: Date.now(),
      fighterId: 'sourav_joshi',
      arenaId: 'mumbai_rooftop',
      roomCode: null,
      role: null,
    };
    clients.set(id, meta);
    res.json({ clientId: id, onlinePlayers: clients.size });
  });

  app.post('/api/online/send', (req, res) => {
    const clientId = typeof req.body?.clientId === 'string' ? req.body.clientId : '';
    const message = req.body?.message;
    const meta = clients.get(clientId);
    if (!meta || meta.transport !== 'http') {
      res.status(410).json({ error: 'session_expired' });
      return;
    }
    if (message && typeof message === 'object' && !Array.isArray(message)) {
      handleClientMessage(meta, message as Record<string, unknown>);
    }
    res.json({ ok: true });
  });

  app.get('/api/online/poll', (req, res) => {
    const clientId = typeof req.query.clientId === 'string' ? req.query.clientId : '';
    const meta = clients.get(clientId);
    if (!meta || meta.transport !== 'http') {
      res.status(410).json({ error: 'session_expired' });
      return;
    }
    meta.lastSeen = Date.now();
    if (meta.httpQueue.length > 0) {
      const messages = meta.httpQueue.splice(0, meta.httpQueue.length);
      res.json({ messages });
      return;
    }
    let answered = false;
    const timer = setTimeout(() => {
      if (answered) return;
      answered = true;
      const idx = meta.httpWaiters.indexOf(waiter);
      if (idx !== -1) meta.httpWaiters.splice(idx, 1);
      res.json({ messages: [] });
    }, 350);
    const waiter = (msgs: Record<string, unknown>[]) => {
      if (answered) return;
      answered = true;
      clearTimeout(timer);
      res.json({ messages: msgs });
    };
    meta.httpWaiters.push(waiter);
    req.on('close', () => {
      clearTimeout(timer);
      const idx = meta.httpWaiters.indexOf(waiter);
      if (idx !== -1) meta.httpWaiters.splice(idx, 1);
    });
  });

  // Periodic cleanup of expired HTTP fallback sessions
  setInterval(() => {
    const now = Date.now();
    for (const [id, meta] of clients.entries()) {
      if (meta.transport === 'http' && now - meta.lastSeen > 30000) {
        clients.delete(id);
        removeFromQueue(meta);
        leaveCurrentRoom(meta, true);
      }
    }
  }, 10000).unref();

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws', perMessageDeflate: false });

  wss.on('connection', (ws) => {
    const id = `p_${nextClientSeq++}_${Date.now().toString(36)}`;
    const meta: ClientMeta = {
      id,
      transport: 'ws',
      ws,
      httpQueue: [],
      httpWaiters: [],
      lastSeen: Date.now(),
      fighterId: 'sourav_joshi',
      arenaId: 'mumbai_rooftop',
      roomCode: null,
      role: null,
    };
    clients.set(id, meta);

    sendJson(meta, {
      type: 'connected',
      clientId: id,
      onlinePlayers: clients.size,
    });

    ws.on('pong', () => {
      meta.lastSeen = Date.now();
    });

    ws.on('message', (raw) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(raw.toString());
      } catch {
        return;
      }
      handleClientMessage(meta, msg);
    });

    ws.on('close', () => {
      clients.delete(id);
      removeFromQueue(meta);
      leaveCurrentRoom(meta, true);
    });

    ws.on('error', () => {
      clients.delete(id);
      removeFromQueue(meta);
      leaveCurrentRoom(meta, true);
    });
  });

  // Keep WebSocket connections alive through Cloud Run / proxies
  setInterval(() => {
    for (const meta of clients.values()) {
      if (meta.transport === 'ws' && meta.ws && meta.ws.readyState === WebSocket.OPEN) {
        meta.ws.ping();
      }
    }
  }, 20000).unref();

  const isProd = process.env.NODE_ENV === 'production';
  if (isProd) {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  } else {
    const publicAssetsDir = path.resolve(__dirname, 'public', 'assets');
    if (fs.existsSync(publicAssetsDir)) {
      app.use(
        '/assets',
        express.static(publicAssetsDir, {
          maxAge: '1d',
          etag: true,
        })
      );
    }
    // Serve a WebSocket-free /@vite/client shim in dev because Vite 8's client opens an HMR WebSocket even with hmr:false/ws:false
    app.get('/@vite/client', (_req, res) => {
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      res.send(`
const sheetsMap = new Map();
export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
  } else if (style.textContent !== content) {
    style.textContent = content;
  }
  sheetsMap.set(id, style);
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    style.remove();
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export function injectQuery(url, queryToInject) {
  if (!url || (url[0] !== '.' && url[0] !== '/')) return url;
  const pathname = url.replace(/[?#].*$/, '');
  const u = new URL(url, 'http://vite.dev');
  return pathname + '?' + queryToInject + (u.search ? '&' + u.search.slice(1) : '') + (u.hash || '');
}
export class ErrorOverlay {
  constructor() {}
  close() {}
}
`);
    });
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Creator Clash server listening on http://localhost:${PORT}`);
  });
}

void bootstrap();
