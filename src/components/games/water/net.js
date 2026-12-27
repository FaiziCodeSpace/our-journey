"use client";

/**
 * The line between your two phones.
 *
 * First choice is a direct connection (WebRTC): fast, and nothing goes
 * through the server. Some mobile networks block that, so until it opens,
 * and whenever it drops, messages go through the server's mailbox instead.
 * The game can't tell the difference, it's just a bit less smooth.
 *
 *   snap   where I am right now. Only the newest matters, old ones are dropped.
 *   event  something that happened. Always arrives, once, in order.
 */
const ICE = [{ urls: ["stun:stun.l.google.com:19302", "stun:stun.cloudflare.com:3478"] }];
const RELAY_MS = 280;
const RETRY_MS = 14000;

export class Link {
  constructor({ you, post, onSnap, onEvent }) {
    this.caller = you === "me"; // one side always calls, so they never both do
    this.post = post;
    this.onSnap = onSnap;
    this.onEvent = onEvent;
    this.sid = Math.random().toString(36).slice(2, 10);
    this.born = Date.now(); // by this phone's clock, only ever compared with its own older sessions
    this.peerBorn = 0;
    this.seq = 0;
    this.recent = []; // my latest events, repeated on the relay until surely seen
    this.got = { sid: null, seq: 0, n: 0 };
    this.n = 0;
    this.snap = null;
    this.lastHeard = 0;
    this.dead = false;
    this.tries = 0;
    // A short wait: if this copy is thrown away at once, it never says hello.
    setTimeout(() => this.sendSignal({}), 60);
    this.relayLoop();
  }

  get direct() {
    return this.dc?.readyState === "open";
  }
  /** Seconds since the other phone was last heard from. */
  get silence() {
    return this.lastHeard ? (performance.now() - this.lastHeard) / 1000 : Infinity;
  }

  /* ---- sending ---- */
  sendSnap(snap) {
    this.snap = snap;
    this.n++;
    if (this.direct && this.dc.bufferedAmount < 20000) this.push({ s: snap, n: this.n });
  }
  send(type, data = {}) {
    const e = { q: ++this.seq, k: type, ...data };
    this.recent = [...this.recent, e].slice(-24);
    if (this.direct) this.push({ e: [e] });
    else this.hurry = true;
  }
  push(msg) {
    try {
      this.dc.send(JSON.stringify({ i: this.sid, ...msg }));
    } catch {} // closing: the relay picks it up
  }

  async relayLoop() {
    while (!this.dead) {
      const started = performance.now();
      // Nobody answering? Say hello again, in case an older message overwrote mine.
      if (this.hello && this.silence > 4 && started - this.saidAt > 4000) this.sendSignal(this.hello);
      if (!this.direct && document.visibilityState !== "hidden" && this.snap) {
        this.hurry = false;
        const reply = await this.post({ kind: "net", data: { i: this.sid, born: this.born, to: this.peerSid, n: this.n, s: this.snap, e: this.recent } });
        // The mailbox may still hold last time's messages: only take ones written to me, now.
        try {
          if (reply?.data?.i) this.meet(reply.data.i, reply.data.born);
          if (reply?.data?.to === this.sid && reply.data.i === this.peerSid) this.receive(reply.data);
        } catch (err) {
          console.error("[link] bad message:", err); // never let one message end the connection
        }
      }
      const left = RELAY_MS - (performance.now() - started);
      await new Promise((r) => setTimeout(r, Math.max(40, this.hurry ? 40 : left)));
    }
  }

  /* ---- receiving ---- */
  receive(m) {
    if (this.dead || !m?.i) return;
    if (m.i !== this.got.sid) {
      if (this.peerSid && m.i !== this.peerSid) return;
      // First words from them since one of us opened the game: whatever they did before that is over.
      this.got = { sid: m.i, seq: m.e?.at(-1)?.q || 0, n: 0 };
    }
    for (const e of m.e || []) {
      if (e.q <= this.got.seq) continue;
      this.got.seq = e.q;
      this.lastHeard = performance.now();
      this.onEvent(e);
    }
    if (m.s && m.n > this.got.n) {
      this.got.n = m.n;
      this.lastHeard = performance.now();
      this.onSnap(m.s);
    }
  }

  /* ---- finding each other ---- */
  sendSignal(extra) {
    if (this.dead) return;
    this.hello = extra;
    this.saidAt = performance.now();
    this.post({ kind: "signal", data: { sid: this.sid, born: this.born, ...extra } });
  }

  /** Who is on the other end right now? Their newest session wins, however late the older ones turn up. */
  meet(sid, born = 0) {
    if (sid === this.peerSid) return true;
    if (born < this.peerBorn) return false;
    this.peerSid = sid;
    this.peerBorn = born;
    this.hangUp();
    this.tries = 0;
    this.calledAt = 0;
    return true;
  }

  /** Called with whatever the game's normal once-a-second update says. */
  async signal(theirs) {
    if (this.dead || !theirs?.sid) return;
    if (!this.meet(theirs.sid, theirs.born)) return;
    if (typeof RTCPeerConnection === "undefined") return; // the mailbox will do
    if (this.caller) {
      if (theirs.answer && theirs.to === this.sid && theirs.call === this.call && this.pc && !this.pc.currentRemoteDescription) {
        await this.pc.setRemoteDescription({ type: "answer", sdp: theirs.answer }).catch(() => {});
      }
      const stale = !this.calledAt || performance.now() - this.calledAt > RETRY_MS * Math.min(4, this.tries);
      if (!this.direct && stale && this.tries < 6) {
        this.calledAt = performance.now();
        this.tries++;
        this.call = `${this.sid}-${this.tries}`;
        const pc = this.dial();
        this.listen(pc.createDataChannel("game"));
        await pc.setLocalDescription(await pc.createOffer());
        await this.gathered(pc);
        if (pc === this.pc) this.sendSignal({ offer: pc.localDescription.sdp, to: this.peerSid, call: this.call });
      }
    } else if (theirs.offer && theirs.to === this.sid && theirs.call !== this.call) {
      this.call = theirs.call;
      const pc = this.dial();
      pc.ondatachannel = (e) => this.listen(e.channel);
      await pc.setRemoteDescription({ type: "offer", sdp: theirs.offer });
      await pc.setLocalDescription(await pc.createAnswer());
      await this.gathered(pc);
      if (pc === this.pc) this.sendSignal({ answer: pc.localDescription.sdp, to: this.peerSid, call: this.call });
    }
  }

  dial() {
    this.hangUp();
    this.pc = new RTCPeerConnection({ iceServers: ICE });
    return this.pc;
  }
  /** Waits for the whole address list, so one message each way is enough. */
  gathered(pc) {
    return new Promise((done) => {
      if (pc.iceGatheringState === "complete") return done();
      const t = setTimeout(done, 2500);
      pc.addEventListener("icegatheringstatechange", () => {
        if (pc.iceGatheringState !== "complete") return;
        clearTimeout(t);
        done();
      });
    });
  }
  listen(dc) {
    this.dc = dc;
    dc.onmessage = (e) => {
      try {
        this.receive(JSON.parse(e.data));
      } catch {}
    };
    // Anything sent while the line was opening may only be in the mailbox.
    dc.onopen = () => this.push({ e: this.recent });
    dc.onclose = () => {
      if (this.dc === dc) {
        this.dc = null;
        this.calledAt = 0;
        this.tries = Math.min(this.tries, 2);
      }
    };
  }
  hangUp() {
    const { pc, dc } = this;
    this.pc = this.dc = null;
    dc?.close();
    pc?.close();
  }
  close() {
    this.dead = true;
    this.hangUp();
  }
}
