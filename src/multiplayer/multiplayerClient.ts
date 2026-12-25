import {
  ArenaId,
  FighterId,
  OnlineActionType,
  OnlineMatchInfo,
  OnlineReactionId,
  OnlineRole,
  OnlineStateSync,
} from '../types/game';
import { WebRtcFirestoreRoom, WebRtcRoomCallbacks } from './webrtcSignaling';

export type OnlineConnectionState = 'idle' | 'connecting' | 'connected' | 'error';
export type OnlineTransportMode = 'ws' | 'http' | 'p2p' | null;

export interface MultiplayerEvents {
  onStatusChange?: (connected: boolean, state?: OnlineConnectionState, transport?: OnlineTransportMode) => void;
  onRoomHosted?: (code: string) => void;
  onRoomError?: (message: string) => void;
  onMatchmakingWaiting?: () => void;
  onMatchmakingCancelled?: () => void;
  onMatchStart?: (info: OnlineMatchInfo) => void;
  onRematchStart?: (info: OnlineMatchInfo) => void;
  onOpponentRematchReady?: () => void;
  onOpponentLeft?: (message: string) => void;
  onRemoteInput?: (input: { x: number; jump: boolean; block: boolean }) => void;
  onRemoteAction?: (action: OnlineActionType) => void;
  onRemoteReaction?: (reaction: OnlineReactionId, fromRole: OnlineRole) => void;
  onStateSync?: (state: OnlineStateSync) => void;
}

class MultiplayerClient {
  private ws: WebSocket | null = null;
  private httpClientId: string | null = null;
  private httpActive = false;
  private httpPollAbort: AbortController | null = null;
  private connectPromise: Promise<boolean> | null = null;
  private events: MultiplayerEvents = {};
  private pingTimer: number | null = null;
  private pendingQueue: Array<Record<string, unknown>> = [];
  private intentionalClose = false;
  private reconnectAttempts = 0;
  private p2pRoom = new WebRtcFirestoreRoom();
  private p2pSessionActive = false;
  private p2pMatchInfo: OnlineMatchInfo | null = null;
  private p2pRematchLocal = false;
  private p2pRematchRemote = false;
  private roomAttemptSeq = 0;
  private relayHostedActive = false;
  private pendingRelayJoin: { code: string; fighterId: FighterId; seq: number } | null = null;

  private static generateSharedRoomCode(): string {
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = '';
    for (let i = 0; i < 5; i++) {
      code += alphabet[Math.floor(Math.random() * alphabet.length)];
    }
    return code;
  }

  public setEvents(events: MultiplayerEvents): void {
    this.events = events;
  }

  public isConnected(): boolean {
    if (this.p2pRoom.isOpen()) return true;
    if (this.ws && this.ws.readyState === WebSocket.OPEN) return true;
    return this.httpActive && this.httpClientId !== null;
  }

  public getTransport(): OnlineTransportMode {
    if (this.p2pRoom.isOpen() || this.p2pSessionActive) return 'p2p';
    if (this.ws && this.ws.readyState === WebSocket.OPEN) return 'ws';
    if (this.httpActive && this.httpClientId) return 'http';
    return null;
  }

  private buildP2pCallbacks(attemptSeq: number, role: 'host' | 'guest', roomCode: string, fighterId: FighterId): WebRtcRoomCallbacks {
    return {
      onOpen: (info) => {
        if (attemptSeq !== this.roomAttemptSeq) {
          this.p2pRoom.cleanup(false);
          return;
        }
        // WebRTC P2P won the race — silently leave ONLY the backup server relay room (never send leave_room over P2P!)
        if (this.relayHostedActive) {
          this.relayHostedActive = false;
          this.sendRelayOnly({ type: 'leave_room' });
        }
        this.pendingRelayJoin = null;
        this.p2pSessionActive = true;
        this.p2pMatchInfo = info;
        this.p2pRematchLocal = false;
        this.p2pRematchRemote = false;
        this.emitStatus('connected', 'p2p');
        this.events.onMatchStart?.(info);
      },
      onMessage: (msg) => {
        switch (msg.type) {
          case 'input':
            this.events.onRemoteInput?.({
              x: typeof msg.x === 'number' ? msg.x : 0,
              jump: Boolean(msg.jump),
              block: Boolean(msg.block),
            });
            break;
          case 'action':
            if (
              msg.action === 'punch' ||
              msg.action === 'kick' ||
              msg.action === 'grab' ||
              msg.action === 'super'
            ) {
              this.events.onRemoteAction?.(msg.action);
            }
            break;
          case 'state_sync':
            if (msg.state && typeof msg.state === 'object') {
              this.events.onStateSync?.(msg.state as OnlineStateSync);
            }
            break;
          case 'rematch':
            this.p2pRematchRemote = true;
            this.events.onOpponentRematchReady?.();
            if (this.p2pRematchLocal && this.p2pMatchInfo) {
              this.p2pRematchLocal = false;
              this.p2pRematchRemote = false;
              this.p2pRoom.send({ type: 'rematch_start' });
              this.events.onRematchStart?.(this.p2pMatchInfo);
            }
            break;
          case 'rematch_start':
            if (this.p2pMatchInfo) {
              this.p2pRematchLocal = false;
              this.p2pRematchRemote = false;
              this.events.onRematchStart?.(this.p2pMatchInfo);
            }
            break;
          case 'reaction':
            if (
              msg.reaction === 'gg' ||
              msg.reaction === 'nice_kick' ||
              msg.reaction === 'one_more' ||
              msg.reaction === 'wow'
            ) {
              const fromRole: OnlineRole = this.p2pMatchInfo?.role === 'host' ? 'guest' : 'host';
              this.events.onRemoteReaction?.(msg.reaction, fromRole);
            }
            break;
          case 'leave_room':
            this.p2pSessionActive = false;
            this.p2pMatchInfo = null;
            this.p2pRematchLocal = false;
            this.p2pRematchRemote = false;
            this.p2pRoom.cleanup(true);
            this.events.onOpponentLeft?.('Opponent left the match.');
            break;
        }
      },
      onClose: (reason) => {
        if (attemptSeq !== this.roomAttemptSeq) return;
        const hadMatch = this.p2pMatchInfo !== null;
        this.p2pSessionActive = false;
        this.p2pMatchInfo = null;
        this.p2pRematchLocal = false;
        this.p2pRematchRemote = false;
        if (hadMatch) {
          this.emitStatus('idle', null);
          this.events.onOpponentLeft?.(reason);
        } else if (!this.relayHostedActive) {
          this.emitStatus('idle', null);
          this.events.onRoomError?.(reason);
        }
      },
      onError: (message) => {
        if (attemptSeq !== this.roomAttemptSeq) return;
        this.p2pSessionActive = false;
        this.p2pMatchInfo = null;
        // If Host already has a backup server relay room open, stay live silently!
        if (role === 'host' && this.relayHostedActive) {
          this.emitStatus('connected', this.ws?.readyState === WebSocket.OPEN ? 'ws' : this.httpActive ? 'http' : null);
          return;
        }
        // If Guest hit NAT/firewall failure on WebRTC P2P, automatically fall back to server relay with the same room code!
        if (role === 'guest') {
          this.p2pRoom.cleanup(false);
          void this.tryJoinViaRelay(roomCode, fighterId, attemptSeq, message);
          return;
        }
        this.emitStatus('idle', null);
        this.events.onRoomError?.(message);
      },
    };
  }

  private async tryJoinViaRelay(
    cleanCode: string,
    fighterId: FighterId,
    attemptSeq: number,
    p2pFallbackReason?: string
  ): Promise<void> {
    if (attemptSeq !== this.roomAttemptSeq) return;
    if (this.pendingRelayJoin && this.pendingRelayJoin.seq === attemptSeq) return;
    this.pendingRelayJoin = { code: cleanCode, fighterId, seq: attemptSeq };
    this.emitStatus('connecting', null);

    const serverReady =
      (this.ws && this.ws.readyState === WebSocket.OPEN) ||
      (this.httpActive && this.httpClientId !== null)
        ? true
        : await this.connect(true);

    if (attemptSeq !== this.roomAttemptSeq) return;
    this.pendingRelayJoin = null;

    if (!serverReady) {
      this.emitStatus('error', null);
      this.events.onRoomError?.(
        p2pFallbackReason ||
          `Could not find room "${cleanCode}" or reach multiplayer server. Check internet and tap Retry.`
      );
      return;
    }

    this.sendNow({ type: 'join_room', code: cleanCode, fighterId });
  }

  private resetP2p(markClosed: boolean): void {
    this.p2pSessionActive = false;
    this.p2pMatchInfo = null;
    this.p2pRematchLocal = false;
    this.p2pRematchRemote = false;
    this.p2pRoom.cleanup(markClosed);
  }

  private emitStatus(state: OnlineConnectionState, transport: OnlineTransportMode): void {
    this.events.onStatusChange?.(state === 'connected', state, transport);
  }

  private getWsUrl(): string {
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${proto}//${window.location.host}/ws`;
  }

  private connectWs(timeoutMs = 6000): Promise<boolean> {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      return Promise.resolve(true);
    }

    return new Promise((resolve) => {
      let settled = false;
      let timer: number | null = null;

      const finish = (ok: boolean) => {
        if (settled) return;
        settled = true;
        if (timer !== null) {
          window.clearTimeout(timer);
          timer = null;
        }
        resolve(ok);
      };

      try {
        const ws = new WebSocket(this.getWsUrl());
        this.ws = ws;

        timer = window.setTimeout(() => {
          try {
            ws.close();
          } catch {
            // ignore
          }
          if (this.ws === ws) this.ws = null;
          finish(false);
        }, timeoutMs);

        ws.onopen = () => {
          if (settled) {
            try {
              ws.close();
            } catch {
              // ignore
            }
            return;
          }
          this.reconnectAttempts = 0;
          this.stopHttpTransport();
          this.emitStatus('connected', 'ws');
          this.flushPendingQueue();
          if (this.pingTimer !== null) window.clearInterval(this.pingTimer);
          this.pingTimer = window.setInterval(() => {
            if (this.ws && this.ws.readyState === WebSocket.OPEN) {
              this.ws.send(JSON.stringify({ type: 'ping' }));
            }
          }, 15000);
          finish(true);
        };

        ws.onmessage = (ev) => {
          try {
            const msg = JSON.parse(String(ev.data)) as Record<string, unknown>;
            this.handleMessage(msg);
          } catch {
            // ignore malformed message
          }
        };

        ws.onclose = () => {
          if (this.pingTimer !== null) {
            window.clearInterval(this.pingTimer);
            this.pingTimer = null;
          }
          if (this.ws === ws) {
            this.ws = null;
          }
          if (!settled) {
            finish(false);
            return;
          }
          if (!this.httpActive && !this.intentionalClose && !this.p2pSessionActive) {
            if (this.reconnectAttempts < 1) {
              this.reconnectAttempts += 1;
              this.emitStatus('connecting', null);
              window.setTimeout(() => {
                if (!this.intentionalClose && !this.isConnected() && !this.p2pSessionActive) {
                  void this.connect(true);
                }
              }, 350);
              return;
            }
            this.emitStatus('error', null);
            this.events.onRoomError?.('Disconnected from server. Tap Retry to reconnect.');
          }
        };

        ws.onerror = () => {
          if (this.ws === ws) {
            try {
              ws.close();
            } catch {
              // ignore
            }
            this.ws = null;
          }
          finish(false);
        };
      } catch {
        this.ws = null;
        finish(false);
      }
    });
  }

  private async connectHttpFallback(): Promise<boolean> {
    try {
      const controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), 7000);
      const res = await fetch('/api/online/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        cache: 'no-store',
        signal: controller.signal,
      });
      window.clearTimeout(timeout);
      if (!res.ok) return false;
      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) return false;
      const data = (await res.json()) as { clientId?: string };
      if (!data.clientId) return false;

      this.reconnectAttempts = 0;
      this.httpClientId = data.clientId;
      this.httpActive = true;
      this.emitStatus('connected', 'http');
      this.flushPendingQueue();
      void this.runHttpPollLoop(data.clientId);
      return true;
    } catch {
      return false;
    }
  }

  private async runHttpPollLoop(clientId: string): Promise<void> {
    while (this.httpActive && this.httpClientId === clientId && !this.intentionalClose) {
      const controller = new AbortController();
      this.httpPollAbort = controller;
      try {
        const res = await fetch(`/api/online/poll?clientId=${encodeURIComponent(clientId)}`, {
          credentials: 'same-origin',
          cache: 'no-store',
          signal: controller.signal,
        });
        if (res.status === 404 || res.status === 410) {
          this.stopHttpTransport();
          this.emitStatus('error', null);
          if (!this.intentionalClose) {
            this.events.onRoomError?.('Session expired. Tap Retry to reconnect.');
          }
          return;
        }
        if (res.ok) {
          const contentType = res.headers.get('content-type') || '';
          if (contentType.includes('application/json')) {
            const data = (await res.json()) as { messages?: Record<string, unknown>[] };
            if (Array.isArray(data.messages)) {
              for (const msg of data.messages) {
                this.handleMessage(msg);
              }
            }
          }
        } else {
          await new Promise((r) => window.setTimeout(r, 250));
        }
      } catch {
        if (!this.httpActive || controller.signal.aborted) return;
        await new Promise((r) => window.setTimeout(r, 350));
      }
    }
  }

  private stopHttpTransport(): void {
    this.httpActive = false;
    this.httpClientId = null;
    if (this.httpPollAbort) {
      this.httpPollAbort.abort();
      this.httpPollAbort = null;
    }
  }

  private flushPendingQueue(): void {
    if (!this.isConnected()) return;
    const queued = this.pendingQueue.splice(0, this.pendingQueue.length);
    for (const payload of queued) {
      this.sendNow(payload);
    }
  }

  public connect(silentOnFailure = false): Promise<boolean> {
    if (this.isConnected()) {
      this.emitStatus('connected', this.getTransport());
      return Promise.resolve(true);
    }
    if (this.p2pSessionActive) {
      this.emitStatus('connected', 'p2p');
      return Promise.resolve(true);
    }
    if (this.connectPromise) {
      return this.connectPromise;
    }

    this.intentionalClose = false;
    this.emitStatus('connecting', null);
    this.connectPromise = (async () => {
      try {
        const wsOk = await this.connectWs(5000);
        if (wsOk) return true;
        const httpOk = await this.connectHttpFallback();
        if (httpOk) return true;
        if (this.p2pSessionActive) {
          this.emitStatus('connected', 'p2p');
          return true;
        }
        this.pendingQueue = [];
        if (silentOnFailure) {
          this.emitStatus('idle', null);
        } else {
          this.emitStatus('error', null);
          this.events.onRoomError?.('Unable to reach multiplayer server. Check internet and tap Retry.');
        }
        return false;
      } finally {
        this.connectPromise = null;
      }
    })();

    return this.connectPromise;
  }

  public reconnect(): Promise<boolean> {
    this.reconnectAttempts = 0;
    this.stopHttpTransport();
    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        // ignore
      }
      this.ws = null;
    }
    this.connectPromise = null;
    return this.connect();
  }

  private handleMessage(msg: Record<string, unknown>): void {
    switch (msg.type) {
      case 'room_hosted':
        if (typeof msg.code === 'string') {
          this.relayHostedActive = true;
          this.events.onRoomHosted?.(msg.code);
        }
        break;
      case 'room_error':
        this.events.onRoomError?.(
          typeof msg.message === 'string' ? msg.message : 'Unable to join room.'
        );
        break;
      case 'matchmaking_waiting':
        this.events.onMatchmakingWaiting?.();
        break;
      case 'matchmaking_cancelled':
        this.events.onMatchmakingCancelled?.();
        break;
      case 'match_start':
        // Server relay won the race — cancel any pending WebRTC P2P attempt cleanly
        this.roomAttemptSeq += 1;
        this.pendingRelayJoin = null;
        this.relayHostedActive = false;
        this.resetP2p(true);
        this.emitStatus('connected', this.ws?.readyState === WebSocket.OPEN ? 'ws' : 'http');
        this.events.onMatchStart?.({
          role: msg.role === 'guest' ? 'guest' : 'host',
          roomCode: String(msg.roomCode || ''),
          arenaId: (msg.arenaId as ArenaId) || 'mumbai_rooftop',
          p1FighterId: (msg.p1FighterId as FighterId) || 'sourav_joshi',
          p2FighterId: (msg.p2FighterId as FighterId) || 'gamerfleet',
        });
        break;
      case 'rematch_start':
        this.events.onRematchStart?.({
          role: msg.role === 'guest' ? 'guest' : 'host',
          roomCode: String(msg.roomCode || ''),
          arenaId: (msg.arenaId as ArenaId) || 'mumbai_rooftop',
          p1FighterId: (msg.p1FighterId as FighterId) || 'sourav_joshi',
          p2FighterId: (msg.p2FighterId as FighterId) || 'gamerfleet',
        });
        break;
      case 'opponent_rematch_ready':
        this.events.onOpponentRematchReady?.();
        break;
      case 'opponent_left':
        this.events.onOpponentLeft?.(
          typeof msg.message === 'string' ? msg.message : 'Opponent left the match.'
        );
        break;
      case 'remote_input':
        this.events.onRemoteInput?.({
          x: typeof msg.x === 'number' ? msg.x : 0,
          jump: Boolean(msg.jump),
          block: Boolean(msg.block),
        });
        break;
      case 'remote_action':
        if (
          msg.action === 'punch' ||
          msg.action === 'kick' ||
          msg.action === 'grab' ||
          msg.action === 'super'
        ) {
          this.events.onRemoteAction?.(msg.action);
        }
        break;
      case 'remote_reaction':
        if (
          msg.reaction === 'gg' ||
          msg.reaction === 'nice_kick' ||
          msg.reaction === 'one_more' ||
          msg.reaction === 'wow'
        ) {
          this.events.onRemoteReaction?.(
            msg.reaction,
            msg.fromRole === 'host' ? 'host' : 'guest'
          );
        }
        break;
      case 'state_sync':
        if (msg.state && typeof msg.state === 'object') {
          this.events.onStateSync?.(msg.state as OnlineStateSync);
        }
        break;
    }
  }

  private sendRelayOnly(payload: Record<string, unknown>): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
      return;
    }
    if (this.httpActive && this.httpClientId) {
      void fetch('/api/online/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        cache: 'no-store',
        body: JSON.stringify({ clientId: this.httpClientId, message: payload }),
      }).catch(() => {
        // ignore relay cleanup errors
      });
    }
  }

  private sendNow(payload: Record<string, unknown>): void {
    if (this.p2pRoom.isOpen()) {
      this.p2pRoom.send(payload);
      return;
    }
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
      return;
    }
    if (this.httpActive && this.httpClientId) {
      void fetch('/api/online/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        cache: 'no-store',
        body: JSON.stringify({ clientId: this.httpClientId, message: payload }),
      }).catch(() => {
        if (payload.type === 'host_room' || payload.type === 'join_room' || payload.type === 'find_match') {
          this.events.onRoomError?.('Unable to send request to server. Tap Retry to reconnect.');
        }
      });
    }
  }

  private send(payload: Record<string, unknown>, dedupeLobby = false): void {
    if (this.isConnected()) {
      this.sendNow(payload);
      return;
    }
    if (dedupeLobby) {
      this.pendingQueue = this.pendingQueue.filter(
        (m) => m.type !== 'host_room' && m.type !== 'join_room' && m.type !== 'find_match'
      );
    }
    this.pendingQueue.push(payload);
    void this.connect(false);
  }

  public hostRoom(fighterId: FighterId, arenaId: ArenaId): void {
    const attemptSeq = ++this.roomAttemptSeq;
    const sharedCode = MultiplayerClient.generateSharedRoomCode();
    this.relayHostedActive = false;
    this.pendingRelayJoin = null;
    this.resetP2p(true);
    this.emitStatus('connecting', null);

    let announcedCode = false;
    const announceOnce = (code: string) => {
      if (attemptSeq !== this.roomAttemptSeq || announcedCode) return;
      announcedCode = true;
      this.events.onRoomHosted?.(code);
    };

    // 1. Register backup server WS/HTTP relay room with the EXACT SAME 5-char room code
    //    so friends on strict mobile NAT / symmetric Wi-Fi connect seamlessly.
    const relayTask = (async () => {
      const serverOk = await this.connect(true);
      if (attemptSeq !== this.roomAttemptSeq) return false;
      if (!serverOk) return false;
      this.relayHostedActive = true;
      this.sendNow({
        type: 'host_room',
        fighterId,
        arenaId,
        preferredCode: sharedCode,
        silent: true,
      });
      announceOnce(sharedCode);
      return true;
    })();

    // 2. Simultaneously register Firestore WebRTC P2P offer under the exact same code
    //    (works across multiple Cloud Run instances and gives ultra-low-latency direct P2P).
    const p2pTask = this.p2pRoom
      .host(
        fighterId,
        arenaId,
        this.buildP2pCallbacks(attemptSeq, 'host', sharedCode, fighterId),
        sharedCode
      )
      .then((code) => {
        if (attemptSeq !== this.roomAttemptSeq) {
          this.p2pRoom.cleanup(true);
          return null;
        }
        if (code) {
          this.p2pSessionActive = true;
          this.emitStatus('connected', this.ws?.readyState === WebSocket.OPEN ? 'ws' : this.httpActive ? 'http' : 'p2p');
          announceOnce(code);
        }
        return code;
      });

    void Promise.all([relayTask, p2pTask]).then(([relayOk, p2pCode]) => {
      if (attemptSeq !== this.roomAttemptSeq) return;
      if (!relayOk && !p2pCode) {
        this.emitStatus('error', null);
        this.events.onRoomError?.('Could not create room. Check your internet connection and tap Retry.');
      }
    });
  }

  public joinRoom(code: string, fighterId: FighterId): void {
    const cleanCode = code.trim().toUpperCase();
    const attemptSeq = ++this.roomAttemptSeq;
    this.relayHostedActive = false;
    this.pendingRelayJoin = null;
    this.resetP2p(true);
    this.emitStatus('connecting', null);

    // Try Firestore WebRTC P2P first; if not found, failed, or blocked by NAT, auto-fallback to server relay!
    void this.p2pRoom
      .join(cleanCode, fighterId, this.buildP2pCallbacks(attemptSeq, 'guest', cleanCode, fighterId))
      .then((result) => {
        if (attemptSeq !== this.roomAttemptSeq) {
          this.p2pRoom.cleanup(false);
          return;
        }
        if (result === 'ok') {
          this.p2pSessionActive = true;
          return;
        }
        if (result === 'full') {
          this.p2pSessionActive = false;
          this.emitStatus('idle', null);
          this.events.onRoomError?.(`Room "${cleanCode}" is already full.`);
          return;
        }
        // 'not_found' or 'failed' on Firestore → ALWAYS check the WS/HTTP server relay before giving up!
        this.p2pSessionActive = false;
        void this.tryJoinViaRelay(cleanCode, fighterId, attemptSeq);
      });
  }

  public findMatch(fighterId: FighterId, arenaId: ArenaId): void {
    this.roomAttemptSeq += 1;
    this.relayHostedActive = false;
    this.pendingRelayJoin = null;
    this.resetP2p(true);
    this.send({ type: 'find_match', fighterId, arenaId }, true);
  }

  public cancelFind(): void {
    if (this.ws?.readyState === WebSocket.OPEN || (this.httpActive && this.httpClientId)) {
      this.sendRelayOnly({ type: 'cancel_find' });
    } else {
      this.pendingQueue = this.pendingQueue.filter((m) => m.type !== 'find_match');
    }
  }

  public leaveRoom(): void {
    this.roomAttemptSeq += 1;
    this.pendingRelayJoin = null;
    this.relayHostedActive = false;
    if (this.p2pRoom.isOpen()) {
      this.p2pRoom.send({ type: 'leave_room' });
    }
    this.resetP2p(true);
    if (this.ws?.readyState === WebSocket.OPEN || (this.httpActive && this.httpClientId)) {
      this.sendRelayOnly({ type: 'leave_room' });
    } else {
      this.pendingQueue = this.pendingQueue.filter(
        (m) => m.type !== 'host_room' && m.type !== 'join_room'
      );
    }
  }

  public sendInput(input: { x: number; jump: boolean; block: boolean }): void {
    if (this.isConnected()) {
      this.sendNow({ type: 'input', ...input });
    }
  }

  public sendAction(action: OnlineActionType): void {
    if (this.isConnected()) {
      this.sendNow({ type: 'action', action });
    }
  }

  public sendReaction(reaction: OnlineReactionId): void {
    if (this.isConnected()) {
      this.sendNow({ type: 'reaction', reaction });
    }
  }

  public sendStateSync(state: OnlineStateSync): void {
    if (this.isConnected()) {
      this.sendNow({ type: 'state_sync', state });
    }
  }

  public requestRematch(): void {
    if (this.p2pRoom.isOpen() && this.p2pMatchInfo) {
      this.p2pRematchLocal = true;
      this.p2pRoom.send({ type: 'rematch' });
      if (this.p2pRematchRemote) {
        this.p2pRematchLocal = false;
        this.p2pRematchRemote = false;
        this.p2pRoom.send({ type: 'rematch_start' });
        this.events.onRematchStart?.(this.p2pMatchInfo);
      }
      return;
    }
    if (this.isConnected()) {
      this.sendNow({ type: 'rematch' });
    }
  }

  public disconnect(): void {
    this.intentionalClose = true;
    this.roomAttemptSeq += 1;
    this.pendingRelayJoin = null;
    this.relayHostedActive = false;
    this.pendingQueue = [];
    this.resetP2p(true);
    this.stopHttpTransport();
    if (this.pingTimer !== null) {
      window.clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        // ignore
      }
      this.ws = null;
    }
    this.emitStatus('idle', null);
  }
}

export const multiplayerClient = new MultiplayerClient();
