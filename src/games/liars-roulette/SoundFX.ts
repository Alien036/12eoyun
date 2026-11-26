/**
 * SoundFX — Tamamen Web Audio API ile prosedürel ses motoru (harici ses dosyası YOK).
 */
export class SoundFX {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noiseBuf: AudioBuffer | null = null;
  private muted = false;
  private hbTimer: ReturnType<typeof setTimeout> | null = null;
  private hbBpm = 66;
  private hbActive = false;

  /** Kullanıcı etkileşiminden sonra çağrılmalı (autoplay politikası). */
  ensure(): AudioContext | null {
    if (typeof window === "undefined") return null;
    if (!this.ctx) {
      const Ctor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!Ctor) return null;
      try {
        this.ctx = new Ctor();
      } catch {
        return null;
      }
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.8;
      const comp = this.ctx.createDynamicsCompressor();
      this.master.connect(comp);
      comp.connect(this.ctx.destination);
      // 1 sn beyaz gürültü tamponu
      const len = this.ctx.sampleRate;
      this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === "suspended") void this.ctx.resume();
    return this.ctx;
  }

  isMuted(): boolean {
    return this.muted;
  }

  setMuted(m: boolean): void {
    this.muted = m;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(m ? 0 : 0.8, this.ctx.currentTime, 0.02);
    }
    if (m) this.stopHeartbeat();
  }

  toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  // ---------- yardımcılar ----------
  private noiseBurst(
    when: number,
    dur: number,
    filter: BiquadFilterType,
    f0: number,
    f1: number,
    q: number,
    vol: number
  ): void {
    const ctx = this.ctx;
    if (!ctx || !this.master || !this.noiseBuf) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;
    const flt = ctx.createBiquadFilter();
    flt.type = filter;
    flt.Q.value = q;
    flt.frequency.setValueAtTime(f0, when);
    flt.frequency.exponentialRampToValueAtTime(Math.max(20, f1), when + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(vol, when + Math.min(0.005, dur / 3));
    g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    src.connect(flt);
    flt.connect(g);
    g.connect(this.master);
    src.start(when, Math.random() * 0.5);
    src.stop(when + dur + 0.02);
  }

  private tone(
    when: number,
    dur: number,
    type: OscillatorType,
    f0: number,
    f1: number,
    vol: number
  ): void {
    const ctx = this.ctx;
    if (!ctx || !this.master) return;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, when);
    if (f1 !== f0)
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), when + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(vol, when + Math.min(0.006, dur / 3));
    g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    osc.connect(g);
    g.connect(this.master);
    osc.start(when);
    osc.stop(when + dur + 0.02);
  }

  // ---------- efektler ----------
  /** Kupa içinde çoklu zar çarpışması */
  diceRattle(duration = 1.15): void {
    const ctx = this.ensure();
    if (!ctx || this.muted) return;
    const t0 = ctx.currentTime + 0.01;
    const hits = Math.floor(duration * 34);
    for (let i = 0; i < hits; i++) {
      const t = t0 + Math.random() * duration;
      const env = 1 - (t - t0) / (duration * 1.6);
      const f = 2200 + Math.random() * 3800;
      this.noiseBurst(t, 0.022 + Math.random() * 0.02, "bandpass", f, f * 0.7, 3, 0.16 * env);
      if (Math.random() < 0.5)
        this.tone(t, 0.03, "triangle", 900 + Math.random() * 1400, 500, 0.05 * env);
    }
  }

  /** Deri kupanın ahşap masaya sertçe vurulması */
  cupSlam(): void {
    const ctx = this.ensure();
    if (!ctx || this.muted) return;
    const t = ctx.currentTime + 0.005;
    this.tone(t, 0.22, "sine", 150, 48, 0.9);
    this.noiseBurst(t, 0.16, "lowpass", 1400, 200, 0.7, 0.8);
    this.noiseBurst(t, 0.05, "highpass", 2500, 2500, 0.7, 0.25);
  }

  /** Yukarı kalkış / açılış whoosh */
  whoosh(): void {
    const ctx = this.ensure();
    if (!ctx || this.muted) return;
    this.noiseBurst(ctx.currentTime, 0.55, "bandpass", 300, 2600, 1.2, 0.35);
  }

  /** Zar sayma tınısı (index arttıkça perde yükselir) */
  countTick(index: number, joker = false): void {
    const ctx = this.ensure();
    if (!ctx || this.muted) return;
    const t = ctx.currentTime;
    const base = 520 * Math.pow(2, Math.min(index, 14) / 12);
    const f = joker ? base * 1.5 : base;
    this.tone(t, 0.42, "sine", f, f, 0.32);
    this.tone(t, 0.3, "triangle", f * 2.01, f * 2.01, 0.12);
    if (joker) this.tone(t, 0.5, "sine", f * 3, f * 3, 0.08);
  }

  /** Gerilim kalp atışı */
  startHeartbeat(bpm = 64): void {
    this.hbBpm = bpm;
    if (this.hbActive) return;
    this.hbActive = true;
    const beat = () => {
      if (!this.hbActive) return;
      const ctx = this.ensure();
      if (ctx && !this.muted) {
        const t = ctx.currentTime;
        this.tone(t, 0.16, "sine", 70, 38, 0.85);
        this.tone(t + 0.17, 0.14, "sine", 62, 34, 0.55);
      }
      this.hbTimer = setTimeout(beat, 60000 / this.hbBpm);
    };
    beat();
  }

  setHeartbeatBpm(bpm: number): void {
    this.hbBpm = bpm;
  }

  stopHeartbeat(): void {
    this.hbActive = false;
    if (this.hbTimer) clearTimeout(this.hbTimer);
    this.hbTimer = null;
  }

  /** Altıpatlar silindir dönüşü (hızlanıp yavaşlayan çıt çıt) */
  cylinderSpin(duration = 1.0): void {
    const ctx = this.ensure();
    if (!ctx || this.muted) return;
    const t0 = ctx.currentTime + 0.01;
    let t = 0;
    let gap = 0.03;
    while (t < duration) {
      const at = t0 + t;
      this.tone(at, 0.012, "square", 1700 + Math.random() * 500, 900, 0.08);
      this.noiseBurst(at, 0.01, "highpass", 4000, 4000, 1, 0.12);
      t += gap;
      gap *= 1.07; // yavaşlayan ratchet
    }
  }

  /** Hammer kurma (cak) */
  hammerCock(): void {
    const ctx = this.ensure();
    if (!ctx || this.muted) return;
    const t = ctx.currentTime;
    this.tone(t, 0.02, "square", 1200, 700, 0.12);
    this.tone(t + 0.07, 0.025, "square", 1500, 900, 0.14);
    this.noiseBurst(t + 0.07, 0.015, "highpass", 3500, 3500, 1, 0.14);
  }

  /** Boş yuva: metalik KLİK! */
  dryClick(): void {
    const ctx = this.ensure();
    if (!ctx || this.muted) return;
    const t = ctx.currentTime + 0.003;
    this.tone(t, 0.03, "square", 2600, 1100, 0.3);
    this.noiseBurst(t, 0.02, "highpass", 5000, 5000, 1, 0.35);
    this.tone(t + 0.05, 0.05, "triangle", 420, 300, 0.1);
  }

  /** Dolu yuva: şiddetli GÜM! patlaması */
  gunshot(): void {
    const ctx = this.ensure();
    if (!ctx || this.muted) return;
    const t = ctx.currentTime + 0.003;
    this.noiseBurst(t, 0.75, "lowpass", 5000, 150, 0.7, 1.0);
    this.noiseBurst(t, 0.06, "highpass", 1800, 1800, 0.7, 0.9);
    this.tone(t, 0.6, "sine", 110, 28, 1.0);
    this.tone(t, 0.18, "sawtooth", 300, 60, 0.35);
  }

  /** UI tıklaması */
  click(): void {
    const ctx = this.ensure();
    if (!ctx || this.muted) return;
    this.tone(ctx.currentTime, 0.05, "triangle", 760, 520, 0.12);
  }

  /** İddia onayı */
  bidChime(): void {
    const ctx = this.ensure();
    if (!ctx || this.muted) return;
    const t = ctx.currentTime;
    this.tone(t, 0.22, "triangle", 440, 440, 0.18);
    this.tone(t + 0.09, 0.3, "triangle", 660, 660, 0.18);
  }

  invalid(): void {
    const ctx = this.ensure();
    if (!ctx || this.muted) return;
    this.tone(ctx.currentTime, 0.18, "sawtooth", 160, 110, 0.15);
  }

  /** Zafer akoru */
  victory(): void {
    const ctx = this.ensure();
    if (!ctx || this.muted) return;
    const t = ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      this.tone(t + i * 0.12, 0.9, "triangle", f, f, 0.2);
      this.tone(t + i * 0.12, 0.9, "sine", f / 2, f / 2, 0.12);
    });
  }

  dispose(): void {
    this.stopHeartbeat();
    if (this.ctx) {
      void this.ctx.close().catch(() => undefined);
      this.ctx = null;
      this.master = null;
    }
  }
}
