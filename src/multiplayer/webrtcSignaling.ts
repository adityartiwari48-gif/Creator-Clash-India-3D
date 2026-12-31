import {
  doc,
  getDoc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
} from '@firebase/firestore';
import { db } from '../firebase/config';
import { ArenaId, FighterId } from '../types/game';

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

function generateRoomCode(): string {
  let code = '';
  for (let i = 0; i < 5; i++) {
    code += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
  }
  return code;
}

function waitForIceGathering(pc: RTCPeerConnection, timeoutMs = 2200): Promise<void> {
  if (pc.iceGatheringState === 'complete') return Promise.resolve();
  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      pc.removeEventListener('icegatheringstatechange', onState);
      pc.removeEventListener('icecandidate', onCand);
      window.clearTimeout(timer);
      resolve();
    };
    const onState = () => {
      if (pc.iceGatheringState === 'complete') finish();
    };
    const onCand = (ev: RTCPeerConnectionIceEvent) => {
      if (!ev.candidate) finish();
    };
    const timer = window.setTimeout(finish, timeoutMs);
    pc.addEventListener('icegatheringstatechange', onState);
    pc.addEventListener('icecandidate', onCand);
  });
}

export interface WebRtcRoomCallbacks {
  onOpen: (info: {
    role: 'host' | 'guest';
    roomCode: string;
    arenaId: ArenaId;
    p1FighterId: FighterId;
    p2FighterId: FighterId;
  }) => void;
  onMessage: (msg: Record<string, unknown>) => void;
  onClose: (reason: string) => void;
  onError: (message: string) => void;
}

export class WebRtcFirestoreRoom {
  private pc: RTCPeerConnection | null = null;
  private dc: RTCDataChannel | null = null;
  private unsubSnapshot: (() => void) | null = null;
  private handshakeTimer: number | null = null;
  private disconnectTimer: number | null = null;
  private roomCode: string | null = null;
  private open = false;
  private disposed = false;

  public isOpen(): boolean {
    return this.open && this.dc !== null && this.dc.readyState === 'open';
  }

  public send(payload: Record<string, unknown>): boolean {
    if (!this.isOpen()) return false;
    try {
      this.dc!.send(JSON.stringify(payload));
      return true;
    } catch {
      return false;
    }
  }

  public getRoomCode(): string | null {
    return this.roomCode;
  }

  public async host(
    fighterId: FighterId,
    arenaId: ArenaId,
    cb: WebRtcRoomCallbacks,
    preferredCode?: string
  ): Promise<string | null> {
    this.cleanup(false);
    this.disposed = false;
    if (typeof RTCPeerConnection === 'undefined') {
      return null;
    }

    try {
      const code =
        preferredCode && /^[A-Z2-9]{5}$/.test(preferredCode)
          ? preferredCode
          : generateRoomCode();
      this.roomCode = code;
      const pc = new RTCPeerConnection(RTC_CONFIG);
      this.pc = pc;

      const dc = pc.createDataChannel('clash', { ordered: false, maxRetransmits: 2 });
      this.dc = dc;

      let matchInfo = {
        role: 'host' as const,
        roomCode: code,
        arenaId,
        p1FighterId: fighterId,
        p2FighterId: 'gamerfleet' as FighterId,
      };

      let opened = false;
      let failedSent = false;
      const failOnce = (reason: string) => {
        if (this.disposed || opened || failedSent) return;
        failedSent = true;
        if (this.handshakeTimer !== null) {
          window.clearTimeout(this.handshakeTimer);
          this.handshakeTimer = null;
        }
        cb.onError(reason);
      };

      const fireOpen = () => {
        if (this.disposed || opened) return;
        opened = true;
        this.open = true;
        if (this.handshakeTimer !== null) {
          window.clearTimeout(this.handshakeTimer);
          this.handshakeTimer = null;
        }
        cb.onOpen(matchInfo);
      };
      dc.onopen = fireOpen;
      dc.onmessage = (ev) => {
        try {
          const parsed = JSON.parse(String(ev.data)) as Record<string, unknown>;
          cb.onMessage(parsed);
        } catch {
          // ignore
        }
      };
      dc.onclose = () => {
        if (this.open && !this.disposed) {
          this.open = false;
          cb.onClose('Your opponent disconnected from the room.');
        }
      };
      pc.oniceconnectionstatechange = () => {
        if (pc.iceConnectionState === 'failed' && !this.open && !this.disposed) {
          failOnce('Direct P2P blocked by network. Switching to server relay...');
        }
      };
      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'connected') {
          if (this.disconnectTimer !== null) {
            window.clearTimeout(this.disconnectTimer);
            this.disconnectTimer = null;
          }
          return;
        }
        if (pc.connectionState === 'failed' && !this.open && !this.disposed) {
          failOnce('Direct P2P blocked by network. Switching to server relay...');
          return;
        }
        if (pc.connectionState === 'failed' && this.open && !this.disposed) {
          this.open = false;
          cb.onClose('Connection to your opponent was lost.');
          return;
        }
        if (pc.connectionState === 'disconnected' && this.open && !this.disposed) {
          if (this.disconnectTimer === null) {
            this.disconnectTimer = window.setTimeout(() => {
              this.disconnectTimer = null;
              if (
                this.open &&
                !this.disposed &&
                (pc.connectionState === 'disconnected' || pc.connectionState === 'failed')
              ) {
                this.open = false;
                cb.onClose('Connection to your opponent was lost.');
              }
            }, 5000);
          }
        }
      };

      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      await waitForIceGathering(pc, 1600);
      const localSdp = pc.localDescription;
      if (!localSdp) throw new Error('Failed to create offer');
      const offerStr = JSON.stringify(localSdp);
      if (offerStr.length > 11500) throw new Error('Offer too large');

      const ref = doc(db, 'online_rooms', code);
      await setDoc(ref, {
        code,
        status: 'waiting',
        arenaId,
        p1FighterId: fighterId,
        p2FighterId: '',
        hostOffer: offerStr,
        guestAnswer: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      let answerApplied = false;
      this.unsubSnapshot = onSnapshot(
        ref,
        (snap) => {
          if (this.disposed || answerApplied || !snap.exists()) return;
          const data = snap.data();
          if (data.status === 'joined' && typeof data.guestAnswer === 'string' && data.guestAnswer.length > 10) {
            answerApplied = true;
            if (typeof data.p2FighterId === 'string' && data.p2FighterId.length > 0) {
              matchInfo = {
                ...matchInfo,
                p2FighterId: data.p2FighterId as FighterId,
              };
            }
            try {
              const ansDesc = JSON.parse(data.guestAnswer) as RTCSessionDescriptionInit;
              void pc.setRemoteDescription(ansDesc).catch(() => {
                failOnce('Could not complete direct peer connection.');
              });
              if (this.handshakeTimer !== null) window.clearTimeout(this.handshakeTimer);
              this.handshakeTimer = window.setTimeout(() => {
                if (!this.disposed && !this.open) {
                  failOnce('Direct connection timed out.');
                  this.cleanup(true);
                }
              }, 6500);
            } catch {
              failOnce('Invalid answer from opponent.');
            }
          }
        },
        () => {
          if (!this.disposed && !this.open) {
            failOnce('Could not watch room updates.');
          }
        }
      );

      return code;
    } catch {
      this.cleanup(false);
      return null;
    }
  }

  public async join(
    rawCode: string,
    fighterId: FighterId,
    cb: WebRtcRoomCallbacks
  ): Promise<'ok' | 'not_found' | 'full' | 'failed'> {
    this.cleanup(false);
    this.disposed = false;
    const code = rawCode.trim().toUpperCase();
    if (!/^[A-Z2-9]{5}$/.test(code)) return 'not_found';
    if (typeof RTCPeerConnection === 'undefined') return 'failed';

    try {
      const ref = doc(db, 'online_rooms', code);
      const snap = await getDoc(ref);
      if (!snap.exists()) return 'not_found';
      const data = snap.data();
      if (data.status !== 'waiting' || !data.hostOffer) return 'full';

      this.roomCode = code;
      const arenaId = (data.arenaId as ArenaId) || 'mumbai_rooftop';
      const p1FighterId = (data.p1FighterId as FighterId) || 'sourav_joshi';
      const offerDesc = JSON.parse(String(data.hostOffer)) as RTCSessionDescriptionInit;

      const pc = new RTCPeerConnection(RTC_CONFIG);
      this.pc = pc;

      const matchInfo = {
        role: 'guest' as const,
        roomCode: code,
        arenaId,
        p1FighterId,
        p2FighterId: fighterId,
      };

      let opened = false;
      let failedSent = false;
      const failOnce = (reason: string) => {
        if (this.disposed || opened || failedSent) return;
        failedSent = true;
        if (this.handshakeTimer !== null) {
          window.clearTimeout(this.handshakeTimer);
          this.handshakeTimer = null;
        }
        cb.onError(reason);
        this.cleanup(false);
      };

      pc.ondatachannel = (ev) => {
        const dc = ev.channel;
        this.dc = dc;
        const fireOpen = () => {
          if (this.disposed || opened) return;
          opened = true;
          this.open = true;
          if (this.handshakeTimer !== null) {
            window.clearTimeout(this.handshakeTimer);
            this.handshakeTimer = null;
          }
          cb.onOpen(matchInfo);
        };
        dc.onopen = fireOpen;
        if (dc.readyState === 'open') {
          fireOpen();
        }
        dc.onmessage = (mEv) => {
          try {
            const parsed = JSON.parse(String(mEv.data)) as Record<string, unknown>;
            cb.onMessage(parsed);
          } catch {
            // ignore
          }
        };
        dc.onclose = () => {
          if (this.open && !this.disposed) {
            this.open = false;
            cb.onClose('Your opponent disconnected from the room.');
          }
        };
      };
      pc.oniceconnectionstatechange = () => {
        if (pc.iceConnectionState === 'failed' && !this.open && !this.disposed) {
          failOnce('Direct P2P blocked by network.');
        }
      };
      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'connected') {
          if (this.disconnectTimer !== null) {
            window.clearTimeout(this.disconnectTimer);
            this.disconnectTimer = null;
          }
          return;
        }
        if (pc.connectionState === 'failed' && !this.open && !this.disposed) {
          failOnce('Direct P2P blocked by network.');
          return;
        }
        if (pc.connectionState === 'failed' && this.open && !this.disposed) {
          this.open = false;
          cb.onClose('Connection to your opponent was lost.');
          return;
        }
        if (pc.connectionState === 'disconnected' && this.open && !this.disposed) {
          if (this.disconnectTimer === null) {
            this.disconnectTimer = window.setTimeout(() => {
              this.disconnectTimer = null;
              if (
                this.open &&
                !this.disposed &&
                (pc.connectionState === 'disconnected' || pc.connectionState === 'failed')
              ) {
                this.open = false;
                cb.onClose('Connection to your opponent was lost.');
              }
            }, 5000);
          }
        }
      };

      await pc.setRemoteDescription(offerDesc);
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      await waitForIceGathering(pc, 1600);
      const localSdp = pc.localDescription;
      if (!localSdp) return 'failed';
      const answerStr = JSON.stringify(localSdp);
      if (answerStr.length > 11500) return 'failed';

      await updateDoc(ref, {
        status: 'joined',
        p2FighterId: fighterId,
        guestAnswer: answerStr,
        updatedAt: serverTimestamp(),
      });

      // Fast timeout safeguard if NAT blocks direct P2P handshake so client switches to relay
      if (this.handshakeTimer !== null) window.clearTimeout(this.handshakeTimer);
      this.handshakeTimer = window.setTimeout(() => {
        if (!this.disposed && !this.open) {
          failOnce('Direct connection timed out.');
        }
      }, 6000);

      return 'ok';
    } catch {
      this.cleanup(false);
      return 'failed';
    }
  }

  public cleanup(markClosed = true): void {
    this.disposed = true;
    this.open = false;
    if (this.handshakeTimer !== null) {
      window.clearTimeout(this.handshakeTimer);
      this.handshakeTimer = null;
    }
    if (this.disconnectTimer !== null) {
      window.clearTimeout(this.disconnectTimer);
      this.disconnectTimer = null;
    }
    if (this.unsubSnapshot) {
      this.unsubSnapshot();
      this.unsubSnapshot = null;
    }
    if (markClosed && this.roomCode) {
      const code = this.roomCode;
      this.roomCode = null;
      void updateDoc(doc(db, 'online_rooms', code), {
        status: 'closed',
        updatedAt: serverTimestamp(),
      }).catch(() => {
        // ignore cleanup errors
      });
    } else {
      this.roomCode = null;
    }
    if (this.dc) {
      try {
        this.dc.close();
      } catch {
        // ignore
      }
      this.dc = null;
    }
    if (this.pc) {
      try {
        this.pc.close();
      } catch {
        // ignore
      }
      this.pc = null;
    }
  }
}
