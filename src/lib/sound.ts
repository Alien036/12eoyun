"use client";

// Harici .mp3 / .wav dosyası kullanmadan tüm 5 oyunun katmanlı seslerini Web Audio API ile sentezler
// + Mobil dokunsal geri bildirim (navigator.vibrate) desteği

class ArcadeSoundEngine {
  private ctx: AudioContext | null = null;
  private muted: boolean = false;

  private ensureContext(): AudioContext | null {
    if (typeof window === "undefined") return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    if (!this.muted) {
      this.playClick();
    }
    return this.muted;
  }

  // Mobil cihazlarda dokunsal geri bildirim (Haptic Feedback)
  public vibrate(pattern: number | number[] = 12): void {
    if (this.muted || typeof navigator === "undefined") return;
    try {
      if (typeof navigator.vibrate === "function") {
        navigator.vibrate(pattern);
      }
    } catch {
      // Desteklemeyen tarayıcılarda sessizce geç
    }
  }

  private createNoiseBuffer(ctx: AudioContext, durationSec: number): AudioBuffer {
    const bufferSize = Math.max(1, Math.floor(ctx.sampleRate * durationSec));
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const output = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      const env = 1 - i / bufferSize;
      output[i] = (Math.random() * 2 - 1) * env;
    }
    return buffer;
  }

  /**
   * "FINISH HIM!" anonsu: derin bas vuruşu + metalik gong, ardından
   * /audio/finish-him.mp3 anonsu hafif yavaşlatılmış olarak çalar.
   */
  public playFinishHim(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (ctx) {
      const now = ctx.currentTime;
      // Bas vuruşu (düşen sinüs)
      const kick = ctx.createOscillator();
      const kickGain = ctx.createGain();
      kick.type = "sine";
      kick.frequency.setValueAtTime(120, now);
      kick.frequency.exponentialRampToValueAtTime(32, now + 0.6);
      kickGain.gain.setValueAtTime(0.7, now);
      kickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.9);
      kick.connect(kickGain);
      kickGain.connect(ctx.destination);
      kick.start(now);
      kick.stop(now + 0.95);
      // Metalik gong (uyumsuz harmonikler, uzun sönüm)
      [98, 147.5, 196.7, 263.2, 351.1].forEach((f, i) => {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = i % 2 ? "triangle" : "sine";
        o.frequency.setValueAtTime(f, now);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.exponentialRampToValueAtTime(0.16 / (i + 1), now + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 2.4);
        o.connect(g);
        g.connect(ctx.destination);
        o.start(now);
        o.stop(now + 2.5);
      });
      // Çarpma gürültüsü
      const noise = ctx.createBufferSource();
      noise.buffer = this.createNoiseBuffer(ctx, 0.35);
      const nf = ctx.createBiquadFilter();
      nf.type = "lowpass";
      nf.frequency.setValueAtTime(900, now);
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.35, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
      noise.connect(nf);
      nf.connect(ng);
      ng.connect(ctx.destination);
      noise.start(now);
    }
    this.vibrate([60, 40, 120]);

    // Anons: /audio/finish-him.mp3, hafif yavaşlatılmış (0.85x, perde de hafif kalınlaşır)
    try {
      if (typeof window === "undefined") return;
      const audio = new Audio("/audio/finish-him.mp3");
      audio.preload = "auto";
      audio.volume = 1;
      audio.playbackRate = 0.85;
      (audio as HTMLAudioElement & { preservesPitch?: boolean }).preservesPitch = false;
      window.setTimeout(() => {
        void audio.play().catch(() => {});
      }, 180);
    } catch {
      // Ses dosyası çalınamazsa sadece efekt sesi kalır
    }
  }

  public playClick(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(780, now + 0.04);
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.05);
  }

  public playPickup(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(360, now);
    osc.frequency.exponentialRampToValueAtTime(680, now + 0.06);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.075);
  }

  public playBlockPlace(cellCount: number = 4): void {
    if (this.muted) return;
    this.vibrate(10);
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Katman 1: Tok akrilik gövde sesi
    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = "triangle";
    sub.frequency.setValueAtTime(Math.max(130, 195 - cellCount * 6), now);
    sub.frequency.exponentialRampToValueAtTime(74, now + 0.085);
    subGain.gain.setValueAtTime(0.22, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    sub.connect(subGain);
    subGain.connect(ctx.destination);
    sub.start(now);
    sub.stop(now + 0.095);

    // Katman 2: Parlak jel/cam tıkırtısı
    const hi = ctx.createOscillator();
    const hiGain = ctx.createGain();
    hi.type = "sine";
    hi.frequency.setValueAtTime(580 + cellCount * 22, now);
    hi.frequency.exponentialRampToValueAtTime(920, now + 0.048);
    hiGain.gain.setValueAtTime(0.09, now);
    hiGain.gain.exponentialRampToValueAtTime(0.001, now + 0.052);
    hi.connect(hiGain);
    hiGain.connect(ctx.destination);
    hi.start(now);
    hi.stop(now + 0.056);
  }

  // Block Blast: Kombo arttıkça yükselen pentatonik akorlar (C5 -> D5 -> E5 -> G5 -> A5 -> C6)
  public playBlockClear(linesCleared: number, combo: number): void {
    if (this.muted) return;
    this.vibrate(linesCleared >= 2 || combo >= 2 ? [18, 28, 26] : 20);
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const semitoneShift = Math.min(Math.max(combo - 1, 0) * 2, 14);
    const pitchFactor = Math.pow(2, semitoneShift / 12);
    // Pentatonik dizi: C5, D5, E5, G5, A5, C6
    const pentatonic = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
    const count = Math.min(3 + linesCleared, pentatonic.length);

    for (let i = 0; i < count; i++) {
      const start = now + i * 0.042;
      const freq = pentatonic[i] * pitchFactor;

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = linesCleared >= 3 || combo >= 3 ? "triangle" : "sine";
      osc.frequency.setValueAtTime(freq, start);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.03, start + 0.24);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.16, start + 0.014);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.28);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.3);

      // Üst oktav kristal parıltısı
      const shimmer = ctx.createOscillator();
      const sGain = ctx.createGain();
      shimmer.type = "sine";
      shimmer.frequency.setValueAtTime(freq * 2, start);
      sGain.gain.setValueAtTime(0.045, start);
      sGain.gain.exponentialRampToValueAtTime(0.001, start + 0.16);
      shimmer.connect(sGain);
      sGain.connect(ctx.destination);
      shimmer.start(start);
      shimmer.stop(start + 0.18);
    }
  }

  // Satranç: Gerçekçi ahşap tahta tıkırtısı (filtrelenmiş gürültü darbesi + tok gövde)
  public playChessMove(isCapture: boolean = false, isCheck: boolean = false): void {
    if (this.muted) return;
    this.vibrate(isCheck ? [20, 30, 25] : isCapture ? 18 : 10);
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Katman 1: Ahşap temas darbesi (bandpass noise burst)
    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = this.createNoiseBuffer(ctx, 0.032);
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(isCapture ? 1150 : 820, now);
    filter.Q.setValueAtTime(2.2, now);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(isCapture ? 0.28 : 0.18, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.03);
    noiseSrc.connect(filter);
    filter.connect(nGain);
    nGain.connect(ctx.destination);
    noiseSrc.start(now);

    // Katman 2: Ahşap satranç tahtası gövde rezonansı
    const wood = ctx.createOscillator();
    const woodGain = ctx.createGain();
    wood.type = "triangle";
    wood.frequency.setValueAtTime(isCapture ? 250 : 185, now);
    wood.frequency.exponentialRampToValueAtTime(62, now + 0.075);
    woodGain.gain.setValueAtTime(isCapture ? 0.28 : 0.21, now);
    woodGain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    wood.connect(woodGain);
    woodGain.connect(ctx.destination);
    wood.start(now);
    wood.stop(now + 0.085);

    if (isCapture) {
      const snap = ctx.createOscillator();
      const snapGain = ctx.createGain();
      snap.type = "sine";
      snap.frequency.setValueAtTime(920, now);
      snap.frequency.exponentialRampToValueAtTime(260, now + 0.042);
      snapGain.gain.setValueAtTime(0.12, now);
      snapGain.gain.exponentialRampToValueAtTime(0.001, now + 0.046);
      snap.connect(snapGain);
      snapGain.connect(ctx.destination);
      snap.start(now);
      snap.stop(now + 0.05);
    }

    if (isCheck) {
      const chime = ctx.createOscillator();
      const chimeGain = ctx.createGain();
      chime.type = "triangle";
      chime.frequency.setValueAtTime(880, now + 0.045);
      chime.frequency.setValueAtTime(1174.66, now + 0.12);
      chimeGain.gain.setValueAtTime(0.15, now + 0.045);
      chimeGain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
      chime.connect(chimeGain);
      chimeGain.connect(ctx.destination);
      chime.start(now + 0.045);
      chime.stop(now + 0.34);
    }
  }

  // Bilardo: İstaka deri uç vuruşu
  public playCueStrike(powerRatio: number = 0.6): void {
    if (this.muted) return;
    const clamped = Math.min(1, Math.max(0.15, powerRatio));
    this.vibrate(Math.round(10 + clamped * 20));
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(240 + clamped * 190, now);
    osc.frequency.exponentialRampToValueAtTime(68, now + 0.065);
    gain.gain.setValueAtTime(0.28 * clamped, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.075);

    const tip = ctx.createOscillator();
    const tipGain = ctx.createGain();
    tip.type = "sine";
    tip.frequency.setValueAtTime(1250 + clamped * 600, now);
    tip.frequency.exponentialRampToValueAtTime(420, now + 0.025);
    tipGain.gain.setValueAtTime(0.14 * clamped, now);
    tipGain.gain.exponentialRampToValueAtTime(0.001, now + 0.028);
    tip.connect(tipGain);
    tipGain.connect(ctx.destination);
    tip.start(now);
    tip.stop(now + 0.03);
  }

  // Bilardo: Hıza duyarlı fenolik reçine / fildişi "clack" çarpışma sesi
  public playBallHit(intensity: number = 0.5): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const clamped = Math.min(1, Math.max(0, intensity));
    const vol = Math.min(0.28, clamped * 0.27);
    if (vol <= 0.018) return;
    if (clamped > 0.45) {
      this.vibrate(8);
    }

    const now = ctx.currentTime;
    // Birincil reçine rezonansı
    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();
    osc1.type = "sine";
    osc1.frequency.setValueAtTime(1680 + clamped * 520, now);
    osc1.frequency.exponentialRampToValueAtTime(680, now + 0.028);
    gain1.gain.setValueAtTime(vol, now);
    gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.032);
    osc1.connect(gain1);
    gain1.connect(ctx.destination);
    osc1.start(now);
    osc1.stop(now + 0.035);

    // İkincil parlak tık katmanı
    const osc2 = ctx.createOscillator();
    const gain2 = ctx.createGain();
    osc2.type = "triangle";
    osc2.frequency.setValueAtTime(2650 + clamped * 750, now);
    osc2.frequency.exponentialRampToValueAtTime(1120, now + 0.016);
    gain2.gain.setValueAtTime(vol * 0.55, now);
    gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.019);
    osc2.connect(gain2);
    gain2.connect(ctx.destination);
    osc2.start(now);
    osc2.stop(now + 0.022);
  }

  // Bilardo: Bant sekmesi
  public playCushionBounce(intensity: number = 0.4): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const vol = Math.min(0.17, Math.max(0.02, intensity * 0.16));
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(145, now);
    osc.frequency.exponentialRampToValueAtTime(58, now + 0.062);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.066);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.07);
  }

  // Bilardo: Top deliğe düştüğünde tok hazne sesi + ödül tınısı
  public playPocketDrop(): void {
    if (this.muted) return;
    this.vibrate([16, 24, 18]);
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Tok cep çukuru düşüş sesi
    const thud = ctx.createOscillator();
    const thudGain = ctx.createGain();
    thud.type = "sine";
    thud.frequency.setValueAtTime(142, now);
    thud.frequency.exponentialRampToValueAtTime(48, now + 0.13);
    thudGain.gain.setValueAtTime(0.28, now);
    thudGain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    thud.connect(thudGain);
    thudGain.connect(ctx.destination);
    thud.start(now);
    thud.stop(now + 0.15);

    // Ödül akoru
    const notes = [392.0, 523.25, 659.25];
    notes.forEach((f, idx) => {
      const start = now + 0.04 + idx * 0.045;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(f, start);
      gain.gain.setValueAtTime(0.13, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.14);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.15);
    });
  }

  // Solitaire: Keskin kağıt hışırtısı / kart çevirme sesi
  public playCardFlip(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const whiteNoise = ctx.createBufferSource();
    whiteNoise.buffer = this.createNoiseBuffer(ctx, 0.052);

    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(1650, now);
    filter.frequency.exponentialRampToValueAtTime(2800, now + 0.048);
    filter.Q.setValueAtTime(1.5, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.052);

    whiteNoise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    whiteNoise.start(now);
  }

  // Solitaire: Yuva (Foundation) kart yerleşimi — stepIndex ile yükselen nota dizisi
  public playCardFoundation(stepIndex: number = 0): void {
    if (this.muted) return;
    this.vibrate(8);
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const semitones = Math.min(stepIndex, 24);
    const baseFreq = 523.25 * Math.pow(2, semitones / 12);

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.25, now + 0.11);
    gain.gain.setValueAtTime(0.15, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  // Sudoku: Doğru rakam girişi
  public playSudokuCorrect(): void {
    if (this.muted) return;
    this.vibrate(10);
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(659.25, now);
    osc.frequency.exponentialRampToValueAtTime(987.77, now + 0.095);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  // Sudoku: Satır / Sütun / 3x3 Kutu tamamlandığında altın parıltı dalgası sesi
  public playShimmerWave(): void {
    if (this.muted) return;
    this.vibrate([12, 20, 16]);
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [587.33, 739.99, 880.0, 1174.66];
    notes.forEach((f, idx) => {
      const start = now + idx * 0.04;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(f, start);
      gain.gain.setValueAtTime(0.12, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.2);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.22);
    });
  }

  // 2 Kişilik Düello "VS" Karşılaşma Giriş Sesi
  public playDuelClash(): void {
    if (this.muted) return;
    this.vibrate([25, 35, 40]);
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const impact = ctx.createOscillator();
    const iGain = ctx.createGain();
    impact.type = "sawtooth";
    impact.frequency.setValueAtTime(160, now);
    impact.frequency.exponentialRampToValueAtTime(48, now + 0.28);
    iGain.gain.setValueAtTime(0.2, now);
    iGain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    impact.connect(iGain);
    iGain.connect(ctx.destination);
    impact.start(now);
    impact.stop(now + 0.32);

    const chord = [440, 554.37, 659.25, 880];
    chord.forEach((f, idx) => {
      const start = now + 0.05 + idx * 0.035;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(f, start);
      g.gain.setValueAtTime(0.13, start);
      g.gain.exponentialRampToValueAtTime(0.001, start + 0.35);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.37);
    });
  }

  // Hatalı hamle / yanlış PIN / yanlış Sudoku rakamı
  public playInvalid(): void {
    if (this.muted) return;
    this.vibrate([30, 30, 30]);
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(185, now);
    osc.frequency.linearRampToValueAtTime(120, now + 0.16);
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  // Rekor / Galibiyet kutlama fanfarı
  public playVictory(): void {
    if (this.muted) return;
    this.vibrate([25, 40, 25, 40, 60]);
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5];
    const times = [0, 0.085, 0.17, 0.27, 0.4, 0.5];
    const durs = [0.09, 0.09, 0.09, 0.14, 0.09, 0.38];

    notes.forEach((f, idx) => {
      const start = now + times[idx];
      const dur = durs[idx];
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(f, start);
      gain.gain.setValueAtTime(0.18, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + dur + 0.02);
    });
  }

  public playGameOver(): void {
    if (this.muted) return;
    this.vibrate([45, 50, 75]);
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [392.0, 349.23, 311.13, 261.63];
    notes.forEach((f, idx) => {
      const start = now + idx * 0.12;
      const dur = idx === 3 ? 0.38 : 0.14;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(f, start);
      gain.gain.setValueAtTime(0.11, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + dur + 0.02);
    });
  }

  // Sıra değişim sesi (Yumuşak neon geçiş tınısı)
  public playTurnChange(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(510, now + 0.075);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  // 1) Chain Reaction: Atom küresi yerleştirme ve zincirleme dalga patlaması
  public playChainOrbPlace(): void {
    if (this.muted) return;
    this.vibrate(8);
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(760, now + 0.065);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.075);
  }

  public playChainExplosion(waveDepth: number = 1): void {
    if (this.muted) return;
    this.vibrate(waveDepth >= 3 ? [15, 20, 18] : 14);
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const clampedWave = Math.min(12, Math.max(1, waveDepth));
    const pitchMult = Math.pow(2, (clampedWave - 1) / 10);

    // Katman 1: Plazma dalgası bas vuruşu
    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = "triangle";
    sub.frequency.setValueAtTime(170 * pitchMult, now);
    sub.frequency.exponentialRampToValueAtTime(52, now + 0.14);
    subGain.gain.setValueAtTime(0.24, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    sub.connect(subGain);
    subGain.connect(ctx.destination);
    sub.start(now);
    sub.stop(now + 0.16);

    // Katman 2: Atomik kristal parıltı
    const ping = ctx.createOscillator();
    const pingGain = ctx.createGain();
    ping.type = "sine";
    ping.frequency.setValueAtTime(520 * pitchMult, now);
    ping.frequency.exponentialRampToValueAtTime(980 * pitchMult, now + 0.11);
    pingGain.gain.setValueAtTime(0.13, now);
    pingGain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    ping.connect(pingGain);
    pingGain.connect(ctx.destination);
    ping.start(now);
    ping.stop(now + 0.13);
  }

  // 2) Kızma Birader (Ludo): 3D Zar Tıkırtısı, Piyon Adımı ve Kırma Şovu
  public playDiceRoll(): void {
    if (this.muted) return;
    this.vibrate([10, 25, 10, 25, 14]);
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // 5 ardışık kemik/akrilik zar çarpma tıkırtısı
    const offsets = [0, 0.055, 0.115, 0.18, 0.25];
    offsets.forEach((off, idx) => {
      const t = now + off;
      const noise = ctx.createBufferSource();
      noise.buffer = this.createNoiseBuffer(ctx, 0.025);
      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(1400 + idx * 180, t);
      filter.Q.setValueAtTime(3.0, t);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.2, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.024);
      noise.connect(filter);
      filter.connect(g);
      g.connect(ctx.destination);
      noise.start(t);

      const tone = ctx.createOscillator();
      const tg = ctx.createGain();
      tone.type = "triangle";
      tone.frequency.setValueAtTime(520 + idx * 75, t);
      tone.frequency.exponentialRampToValueAtTime(240, t + 0.03);
      tg.gain.setValueAtTime(0.12, t);
      tg.gain.exponentialRampToValueAtTime(0.001, t + 0.032);
      tone.connect(tg);
      tg.connect(ctx.destination);
      tone.start(t);
      tone.stop(t + 0.035);
    });
  }

  public playPawnStep(stepIdx: number = 0): void {
    if (this.muted) return;
    this.vibrate(6);
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const freq = 440 + (stepIdx % 6) * 45;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.35, now + 0.055);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.065);
  }

  public playLudoCapture(): void {
    if (this.muted) return;
    this.vibrate([25, 30, 35]);
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const smash = ctx.createOscillator();
    const sGain = ctx.createGain();
    smash.type = "sawtooth";
    smash.frequency.setValueAtTime(320, now);
    smash.frequency.exponentialRampToValueAtTime(64, now + 0.22);
    sGain.gain.setValueAtTime(0.24, now);
    sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    smash.connect(sGain);
    sGain.connect(ctx.destination);
    smash.start(now);
    smash.stop(now + 0.25);

    const cheer = [587.33, 880.0];
    cheer.forEach((f, i) => {
      const st = now + 0.06 + i * 0.06;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(f, st);
      g.gain.setValueAtTime(0.15, st);
      g.gain.exponentialRampToValueAtTime(0.001, st + 0.16);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(st);
      osc.stop(st + 0.17);
    });
  }

  // 3) Kare Kapmaca & SOS Arenası: Neon Çizgi ve Lazer SOS Sesi
  public playLaserLine(): void {
    if (this.muted) return;
    this.vibrate(8);
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(880, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.065);
    gain.gain.setValueAtTime(0.13, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.075);
  }

  public playLaserSos(combo: number = 1): void {
    if (this.muted) return;
    this.vibrate([16, 22, 20]);
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const mult = Math.pow(2, Math.min(8, Math.max(0, combo - 1)) / 12);

    // Lazer tarama ışını
    const beam = ctx.createOscillator();
    const bGain = ctx.createGain();
    beam.type = "sawtooth";
    beam.frequency.setValueAtTime(440 * mult, now);
    beam.frequency.exponentialRampToValueAtTime(1320 * mult, now + 0.16);
    bGain.gain.setValueAtTime(0.14, now);
    bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    beam.connect(bGain);
    bGain.connect(ctx.destination);
    beam.start(now);
    beam.stop(now + 0.19);

    // Akor onayı
    const notes = [523.25 * mult, 659.25 * mult, 783.99 * mult];
    notes.forEach((f, idx) => {
      const st = now + idx * 0.04;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(f, st);
      g.gain.setValueAtTime(0.13, st);
      g.gain.exponentialRampToValueAtTime(0.001, st + 0.18);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(st);
      osc.stop(st + 0.19);
    });
  }

  // 4) Topçu Tanklar: Top Atışı + Mermi Islığı + Krater Patlaması
  public playTankFire(): void {
    if (this.muted) return;
    this.vibrate([20, 20]);
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Namlu patlaması
    const boom = ctx.createOscillator();
    const bGain = ctx.createGain();
    boom.type = "sawtooth";
    boom.frequency.setValueAtTime(190, now);
    boom.frequency.exponentialRampToValueAtTime(45, now + 0.16);
    bGain.gain.setValueAtTime(0.26, now);
    bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    boom.connect(bGain);
    bGain.connect(ctx.destination);
    boom.start(now);
    boom.stop(now + 0.19);

    // Kısa mermi ıslığı
    const whistle = ctx.createOscillator();
    const wGain = ctx.createGain();
    whistle.type = "sine";
    whistle.frequency.setValueAtTime(980, now + 0.04);
    whistle.frequency.exponentialRampToValueAtTime(460, now + 0.34);
    wGain.gain.setValueAtTime(0.07, now + 0.04);
    wGain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    whistle.connect(wGain);
    wGain.connect(ctx.destination);
    whistle.start(now + 0.04);
    whistle.stop(now + 0.37);
  }

  public playTankExplosion(isBig: boolean = false): void {
    if (this.muted) return;
    this.vibrate(isBig ? [35, 30, 45] : [25, 25]);
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const dur = isBig ? 0.42 : 0.28;

    // Gürültü krater patlaması (lowpass)
    const noise = ctx.createBufferSource();
    noise.buffer = this.createNoiseBuffer(ctx, dur);
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(isBig ? 620 : 480, now);
    filter.frequency.exponentialRampToValueAtTime(75, now + dur);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(isBig ? 0.36 : 0.28, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(ctx.destination);
    noise.start(now);

    // Alt bas sarsıntısı
    const sub = ctx.createOscillator();
    const sGain = ctx.createGain();
    sub.type = "sine";
    sub.frequency.setValueAtTime(125, now);
    sub.frequency.exponentialRampToValueAtTime(32, now + dur);
    sGain.gain.setValueAtTime(0.32, now);
    sGain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    sub.connect(sGain);
    sGain.connect(ctx.destination);
    sub.start(now);
    sub.stop(now + dur + 0.02);
  }

  // 5) Hafıza Arenası: Kart Eşleşme Sesi (Komboya göre yükselen kristal akor)
  public playMemoryMatch(combo: number = 1): void {
    if (this.muted) return;
    this.vibrate([14, 22, 16]);
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const shift = Math.min(10, Math.max(0, combo - 1));
    const mult = Math.pow(2, shift / 12);
    const chord = [523.25 * mult, 659.25 * mult, 783.99 * mult, 1046.5 * mult];

    chord.forEach((f, idx) => {
      const st = now + idx * 0.038;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(f, st);
      g.gain.setValueAtTime(0.15, st);
      g.gain.exponentialRampToValueAtTime(0.001, st + 0.22);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(st);
      osc.stop(st + 0.24);
    });
  }

  // Block Blast Türkçe Gaza Getirici Söz (Hype Callout) Neşeli Zafer Tınısı
  public playHypeCheer(tier: number = 1): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const clampedTier = Math.min(5, Math.max(1, tier));
    const baseNotes =
      clampedTier >= 4
        ? [523.25, 659.25, 783.99, 1046.5, 1318.51]
        : clampedTier >= 3
        ? [523.25, 659.25, 783.99, 1046.5]
        : clampedTier >= 2
        ? [523.25, 659.25, 783.99]
        : [587.33, 880.0];

    baseNotes.forEach((freq, idx) => {
      const start = now + 0.06 + idx * 0.048;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, start);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.04, start + 0.2);
      g.gain.setValueAtTime(0.13, start);
      g.gain.exponentialRampToValueAtTime(0.001, start + 0.22);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.24);
    });
  }

  // ============================================================================
  // YÜKSEK GERİLİMLİ PSİKOLOJİK DÜELLO SES MOTORU (Buckshot, Blöf & Kablo Ruleti)
  // ============================================================================

  // Pompalı Tüfek Mekanik Kurma (*ŞAK-ŞAK* mermi sürme sesi)
  public playShotgunRack(): void {
    if (this.muted) return;
    this.vibrate([18, 45, 22]);
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // 1. darbe: Geri çekiş (*ŞAK*)
    const strokes = [
      { offset: 0, filterFreq: 1350, pitchStart: 280, pitchEnd: 110 },
      { offset: 0.13, filterFreq: 1750, pitchStart: 360, pitchEnd: 140 },
    ];

    strokes.forEach((st) => {
      const t = now + st.offset;
      const noise = ctx.createBufferSource();
      noise.buffer = this.createNoiseBuffer(ctx, 0.065);
      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(st.filterFreq, t);
      filter.Q.setValueAtTime(2.4, t);
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.32, t);
      nGain.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
      noise.connect(filter);
      filter.connect(nGain);
      nGain.connect(ctx.destination);
      noise.start(t);

      const metal = ctx.createOscillator();
      const mGain = ctx.createGain();
      metal.type = "sawtooth";
      metal.frequency.setValueAtTime(st.pitchStart, t);
      metal.frequency.exponentialRampToValueAtTime(st.pitchEnd, t + 0.055);
      mGain.gain.setValueAtTime(0.22, t);
      mGain.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
      metal.connect(mGain);
      mGain.connect(ctx.destination);
      metal.start(t);
      metal.stop(t + 0.065);
    });
  }

  // Pompalı Tüfek DOLU (Kırmızı) Ateşleme: Ağır alt bas patlama + gürültü + kulak çınlaması
  public playShotgunBlast(isSawedOff: boolean = false): void {
    if (this.muted) return;
    this.vibrate(isSawedOff ? [70, 30, 90, 40, 60] : [55, 25, 70]);
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const dur = isSawedOff ? 0.58 : 0.44;

    // Katman 1: Barut gürültü patlaması
    const noise = ctx.createBufferSource();
    noise.buffer = this.createNoiseBuffer(ctx, dur);
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(isSawedOff ? 1200 : 880, now);
    filter.frequency.exponentialRampToValueAtTime(65, now + dur);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(isSawedOff ? 0.52 : 0.42, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(ctx.destination);
    noise.start(now);

    // Katman 2: Göğüs kafesini titreten alt bas darbesi
    const sub = ctx.createOscillator();
    const sGain = ctx.createGain();
    sub.type = "sawtooth";
    sub.frequency.setValueAtTime(isSawedOff ? 165 : 135, now);
    sub.frequency.exponentialRampToValueAtTime(26, now + dur);
    sGain.gain.setValueAtTime(isSawedOff ? 0.45 : 0.36, now);
    sGain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    sub.connect(sGain);
    sGain.connect(ctx.destination);
    sub.start(now);
    sub.stop(now + dur + 0.02);

    // Katman 3: İnce kulak çınlaması (Tinnitus / Ear Ringing)
    const ring = ctx.createOscillator();
    const rGain = ctx.createGain();
    ring.type = "sine";
    ring.frequency.setValueAtTime(3480, now + 0.08);
    rGain.gain.setValueAtTime(0.001, now + 0.08);
    rGain.gain.linearRampToValueAtTime(isSawedOff ? 0.085 : 0.055, now + 0.16);
    rGain.gain.exponentialRampToValueAtTime(0.0008, now + 1.05);
    ring.connect(rGain);
    rGain.connect(ctx.destination);
    ring.start(now + 0.08);
    ring.stop(now + 1.08);
  }

  // Kuru Metalik Tetik Sesi (*KLİK!* — Boş Mermi)
  public playDryClick(): void {
    if (this.muted) return;
    this.vibrate(14);
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const snap = ctx.createOscillator();
    const sGain = ctx.createGain();
    snap.type = "triangle";
    snap.frequency.setValueAtTime(2400, now);
    snap.frequency.exponentialRampToValueAtTime(420, now + 0.022);
    sGain.gain.setValueAtTime(0.28, now);
    sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.026);
    snap.connect(sGain);
    sGain.connect(ctx.destination);
    snap.start(now);
    snap.stop(now + 0.03);

    const body = ctx.createOscillator();
    const bGain = ctx.createGain();
    body.type = "square";
    body.frequency.setValueAtTime(680, now + 0.008);
    body.frequency.exponentialRampToValueAtTime(190, now + 0.035);
    bGain.gain.setValueAtTime(0.14, now + 0.008);
    bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.038);
    body.connect(bGain);
    bGain.connect(ctx.destination);
    body.start(now + 0.008);
    body.stop(now + 0.042);
  }

  // El Testeresi (Namlu Kesme Metal Gıcırtısı)
  public playHandSaw(): void {
    if (this.muted) return;
    this.vibrate([25, 20, 30, 20, 35]);
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // 3 ileri-geri metal kesme darbesi
    [0, 0.14, 0.28].forEach((off, idx) => {
      const t = now + off;
      const noise = ctx.createBufferSource();
      noise.buffer = this.createNoiseBuffer(ctx, 0.11);
      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(2100 + idx * 250, t);
      filter.Q.setValueAtTime(4.2, t);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.25, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.105);
      noise.connect(filter);
      filter.connect(g);
      g.connect(ctx.destination);
      noise.start(t);

      const screech = ctx.createOscillator();
      const sg = ctx.createGain();
      screech.type = "sawtooth";
      screech.frequency.setValueAtTime(620 + idx * 90, t);
      screech.frequency.linearRampToValueAtTime(980 + idx * 110, t + 0.095);
      sg.gain.setValueAtTime(0.14, t);
      sg.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
      screech.connect(sg);
      sg.connect(ctx.destination);
      screech.start(t);
      screech.stop(t + 0.105);
    });
  }

  // Kelepçe Şangırtısı (Metalik Ratchet Kilit Sesi)
  public playHandcuffs(): void {
    if (this.muted) return;
    this.vibrate([15, 25, 15, 25]);
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    [0, 0.055, 0.11, 0.175].forEach((off, idx) => {
      const t = now + off;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(1850 + idx * 210, t);
      osc.frequency.exponentialRampToValueAtTime(920, t + 0.038);
      g.gain.setValueAtTime(0.2, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.042);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.046);
    });
  }

  // Defibrilatör Elektroşok / Şarj Kaybı veya Yükleme Vızıltısı
  public playDefibShock(isHeal: boolean = false): void {
    if (this.muted) return;
    this.vibrate(isHeal ? [18, 30, 22] : [45, 25, 55]);
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    if (isHeal) {
      // Kapasitör şarj yükselişi
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(280, now);
      osc.frequency.exponentialRampToValueAtTime(1120, now + 0.24);
      g.gain.setValueAtTime(0.16, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.27);
    } else {
      // Elektrik ark çarpması
      const zap = ctx.createOscillator();
      const zg = ctx.createGain();
      zap.type = "sawtooth";
      zap.frequency.setValueAtTime(140, now);
      zap.frequency.linearRampToValueAtTime(65, now + 0.22);
      zg.gain.setValueAtTime(0.28, now);
      zg.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      zap.connect(zg);
      zg.connect(ctx.destination);
      zap.start(now);
      zap.stop(now + 0.25);
    }
  }

  // Adrenalin Kalp Atışı Bası (*LUB-DUB*)
  public playHeartbeat(): void {
    if (this.muted) return;
    this.vibrate([22, 60, 16]);
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    [
      { off: 0, freq: 78, vol: 0.34 },
      { off: 0.14, freq: 64, vol: 0.24 },
    ].forEach((b) => {
      const t = now + b.off;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(b.freq, t);
      osc.frequency.exponentialRampToValueAtTime(34, t + 0.11);
      g.gain.setValueAtTime(b.vol, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.13);
    });
  }

  // Teneke İçecek Açma & Mermi Tahliye (*PSSST-KLİK*)
  public playSodaEject(): void {
    if (this.muted) return;
    this.vibrate([12, 20]);
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const hiss = ctx.createBufferSource();
    hiss.buffer = this.createNoiseBuffer(ctx, 0.12);
    const filter = ctx.createBiquadFilter();
    filter.type = "highpass";
    filter.frequency.setValueAtTime(2600, now);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    hiss.connect(filter);
    filter.connect(g);
    g.connect(ctx.destination);
    hiss.start(now);

    setTimeout(() => {
      this.playShotgunRack();
    }, 110);
  }

  // CRT Monitör / Gizli Telefon / Voltmetre Bip Sesi
  public playCrtBeep(freq: number = 960): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = "square";
    osc.frequency.setValueAtTime(freq, now);
    g.gain.setValueAtTime(0.08, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.07);
  }

  // Altıpatlar (Revolver) Silindir Döndürme Sesi (Blöf Ruleti)
  public playRevolverSpin(): void {
    if (this.muted) return;
    this.vibrate([8, 18, 8, 18, 8, 22]);
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const clicks = [0, 0.038, 0.08, 0.128, 0.185, 0.25, 0.325];
    clicks.forEach((off, i) => {
      const t = now + off;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(1450 - i * 65, t);
      osc.frequency.exponentialRampToValueAtTime(520, t + 0.018);
      g.gain.setValueAtTime(0.18, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.022);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.025);
    });
  }

  // Yüksek Gerilim Kablo Kesme (*ÇIT* veya Kısa Devre Patlaması)
  public playWireCut(status: "safe" | "overload" | "explosion" = "safe"): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Yan keski metal *ÇIT* sesi
    const snip = ctx.createOscillator();
    const sGain = ctx.createGain();
    snip.type = "triangle";
    snip.frequency.setValueAtTime(2600, now);
    snip.frequency.exponentialRampToValueAtTime(620, now + 0.025);
    sGain.gain.setValueAtTime(0.24, now);
    sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.03);
    snip.connect(sGain);
    sGain.connect(ctx.destination);
    snip.start(now);
    snip.stop(now + 0.032);

    if (status === "explosion") {
      this.playShotgunBlast(false);
    } else if (status === "overload") {
      this.playDefibShock(false);
    } else {
      this.vibrate(12);
    }
  }

  // Boş/Dolu Pompalı Kovanının Masaya Düşüp Sekme Sesi (Pirinç + Plastik Tıkırtısı)
  public playShellCasingDrop(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const bounces = [
      { off: 0, freq: 2150, vol: 0.16 },
      { off: 0.085, freq: 2480, vol: 0.11 },
      { off: 0.145, freq: 2720, vol: 0.065 },
    ];

    bounces.forEach((b) => {
      const t = now + b.off;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(b.freq, t);
      osc.frequency.exponentialRampToValueAtTime(780, t + 0.032);
      g.gain.setValueAtTime(b.vol, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.035);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.038);
    });
  }

  // Demir Eşya Sandığı: Hidrolik Yükseliş Motor Uğultusu + Mekanik Kilit
  public playCrateHydraulic(): void {
    if (this.muted) return;
    this.vibrate([12, 24, 14]);
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Katman 1: Hidrolik piston / servo motor yükseliş uğultusu
    const hum = ctx.createOscillator();
    const humGain = ctx.createGain();
    hum.type = "sawtooth";
    hum.frequency.setValueAtTime(68, now);
    hum.frequency.exponentialRampToValueAtTime(148, now + 0.38);
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(420, now);
    humGain.gain.setValueAtTime(0.01, now);
    humGain.gain.linearRampToValueAtTime(0.18, now + 0.08);
    humGain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
    hum.connect(filter);
    filter.connect(humGain);
    humGain.connect(ctx.destination);
    hum.start(now);
    hum.stop(now + 0.44);

    // Katman 2: Masa hizasına mekanik oturma kilidi (*TAK!*)
    const lock = ctx.createOscillator();
    const lockGain = ctx.createGain();
    lock.type = "triangle";
    lock.frequency.setValueAtTime(520, now + 0.36);
    lock.frequency.exponentialRampToValueAtTime(140, now + 0.43);
    lockGain.gain.setValueAtTime(0.24, now + 0.36);
    lockGain.gain.exponentialRampToValueAtTime(0.001, now + 0.44);
    lock.connect(lockGain);
    lockGain.connect(ctx.destination);
    lock.start(now + 0.36);
    lock.stop(now + 0.45);
  }

  // Demir Eşya Sandığı: Mandal Açılışı ve Demir Kapak *KLANK!* Sesi
  public playCrateLidOpen(): void {
    if (this.muted) return;
    this.vibrate([18, 22]);
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Katman 1: Ön metal mandal tıkırtısı
    const latch = ctx.createOscillator();
    const lGain = ctx.createGain();
    latch.type = "square";
    latch.frequency.setValueAtTime(1750, now);
    latch.frequency.exponentialRampToValueAtTime(620, now + 0.032);
    lGain.gain.setValueAtTime(0.18, now);
    lGain.gain.exponentialRampToValueAtTime(0.001, now + 0.038);
    latch.connect(lGain);
    lGain.connect(ctx.destination);
    latch.start(now);
    latch.stop(now + 0.04);

    // Katman 2: Ağır demir kapak menteşe ve *KLANK!* çarpması
    const clank = ctx.createOscillator();
    const cGain = ctx.createGain();
    clank.type = "triangle";
    clank.frequency.setValueAtTime(980, now + 0.09);
    clank.frequency.exponentialRampToValueAtTime(240, now + 0.24);
    cGain.gain.setValueAtTime(0.26, now + 0.09);
    cGain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    clank.connect(cGain);
    cGain.connect(ctx.destination);
    clank.start(now + 0.09);
    clank.stop(now + 0.28);

    // Katman 3: Metalik rezonans tınısı
    const ring = ctx.createOscillator();
    const rGain = ctx.createGain();
    ring.type = "sine";
    ring.frequency.setValueAtTime(1420, now + 0.095);
    ring.frequency.exponentialRampToValueAtTime(860, now + 0.26);
    rGain.gain.setValueAtTime(0.12, now + 0.095);
    rGain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    ring.connect(rGain);
    rGain.connect(ctx.destination);
    ring.start(now + 0.095);
    ring.stop(now + 0.29);
  }

  // Demir Eşya Sandığı: Kapağın Sertçe Kapanması (*BAM!*) ve Geri Çekiliş
  public playCrateLidSlam(): void {
    if (this.muted) return;
    this.vibrate([28, 18]);
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Katman 1: Sert demir kapak çarpması (*BAM!*)
    const slam = ctx.createOscillator();
    const sGain = ctx.createGain();
    slam.type = "sawtooth";
    slam.frequency.setValueAtTime(320, now);
    slam.frequency.exponentialRampToValueAtTime(52, now + 0.16);
    sGain.gain.setValueAtTime(0.32, now);
    sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    slam.connect(sGain);
    sGain.connect(ctx.destination);
    slam.start(now);
    slam.stop(now + 0.19);

    // Katman 2: Metalik kapak darbe gürültüsü
    const noise = ctx.createBufferSource();
    noise.buffer = this.createNoiseBuffer(ctx, 0.08);
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(1100, now);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.24, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(ctx.destination);
    noise.start(now);

    // Katman 3: Hidrolik aşağı iniş uğultusu
    const down = ctx.createOscillator();
    const dGain = ctx.createGain();
    down.type = "sine";
    down.frequency.setValueAtTime(140, now + 0.12);
    down.frequency.exponentialRampToValueAtTime(55, now + 0.42);
    dGain.gain.setValueAtTime(0.14, now + 0.12);
    dGain.gain.exponentialRampToValueAtTime(0.001, now + 0.44);
    down.connect(dGain);
    dGain.connect(ctx.destination);
    down.start(now + 0.12);
    down.stop(now + 0.45);
  }

  // Eşyanın Masadaki Tebeşir Kareye Bırakılma Sesi (*TOK!* — Ahşap + Metal Bırakma Darbesi)
  public playItemPlaceThud(): void {
    if (this.muted) return;
    this.vibrate(14);
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Katman 1: Tok masa gövde darbesi
    const thud = ctx.createOscillator();
    const tGain = ctx.createGain();
    thud.type = "triangle";
    thud.frequency.setValueAtTime(210, now);
    thud.frequency.exponentialRampToValueAtTime(58, now + 0.095);
    tGain.gain.setValueAtTime(0.28, now);
    tGain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    thud.connect(tGain);
    tGain.connect(ctx.destination);
    thud.start(now);
    thud.stop(now + 0.11);

    // Katman 2: Metalik/sert cisim temas tıkırtısı
    const clink = ctx.createOscillator();
    const cGain = ctx.createGain();
    clink.type = "sine";
    clink.frequency.setValueAtTime(1180, now);
    clink.frequency.exponentialRampToValueAtTime(380, now + 0.036);
    cGain.gain.setValueAtTime(0.14, now);
    cGain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
    clink.connect(cGain);
    cGain.connect(ctx.destination);
    clink.start(now);
    clink.stop(now + 0.045);
  }

  // Sekizgen Masa Merkezi Döner Tüfek Halkası (Rotating Turret Ring) Mekanik Dönüş Sesi
  public playTurretRotate(): void {
    if (this.muted) return;
    this.vibrate([10, 18, 12]);
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Dişli çark / rulman dönüş uğultusu
    const servo = ctx.createOscillator();
    const sGain = ctx.createGain();
    servo.type = "sawtooth";
    servo.frequency.setValueAtTime(95, now);
    servo.frequency.linearRampToValueAtTime(145, now + 0.14);
    servo.frequency.exponentialRampToValueAtTime(72, now + 0.28);
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(520, now);
    sGain.gain.setValueAtTime(0.16, now);
    sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.29);
    servo.connect(filter);
    filter.connect(sGain);
    sGain.connect(ctx.destination);
    servo.start(now);
    servo.stop(now + 0.3);

    // 3 adet mekanik kilit mandalı tıkırtısı
    [0.04, 0.12, 0.22].forEach((off, i) => {
      const t = now + off;
      const click = ctx.createOscillator();
      const cGain = ctx.createGain();
      click.type = "triangle";
      click.frequency.setValueAtTime(1120 + i * 160, t);
      click.frequency.exponentialRampToValueAtTime(340, t + 0.025);
      cGain.gain.setValueAtTime(0.18, t);
      cGain.gain.exponentialRampToValueAtTime(0.001, t + 0.028);
      click.connect(cGain);
      cGain.connect(ctx.destination);
      click.start(t);
      click.stop(t + 0.03);
    });
  }

  // Uzaktan Kumanda (Remote): Tur Dönüş Yönünü Tersine Çevirme Röle & Bip Sesi
  public playTurretReverse(): void {
    if (this.muted) return;
    this.vibrate([18, 25, 22]);
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Çift tonlu elektronik sinyal
    [
      { off: 0, freq: 880 },
      { off: 0.075, freq: 1320 },
    ].forEach((b) => {
      const t = now + b.off;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "square";
      osc.frequency.setValueAtTime(b.freq, t);
      g.gain.setValueAtTime(0.12, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.065);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.07);
    });

    this.playTurretRotate();
  }

  // Elenme Efekti (Spotlight Off): Ağır Şalter *ÇAT!* Kapanışı ve Güç Düşüşü
  public playSpotlightOff(): void {
    if (this.muted) return;
    this.vibrate([35, 30, 45]);
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Katman 1: Endüstriyel şalter *ÇAT!* darbesi
    const clunk = ctx.createOscillator();
    const cGain = ctx.createGain();
    clunk.type = "square";
    clunk.frequency.setValueAtTime(460, now);
    clunk.frequency.exponentialRampToValueAtTime(58, now + 0.09);
    cGain.gain.setValueAtTime(0.32, now);
    cGain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    clunk.connect(cGain);
    cGain.connect(ctx.destination);
    clunk.start(now);
    clunk.stop(now + 0.11);

    // Katman 2: Transformatör güç kesilme çöküşü
    const down = ctx.createOscillator();
    const dGain = ctx.createGain();
    down.type = "sawtooth";
    down.frequency.setValueAtTime(220, now + 0.04);
    down.frequency.exponentialRampToValueAtTime(32, now + 0.48);
    dGain.gain.setValueAtTime(0.22, now + 0.04);
    dGain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
    down.connect(dGain);
    dGain.connect(ctx.destination);
    down.start(now + 0.04);
    down.stop(now + 0.52);
  }

  // ============================================================================
  // MONOPOLY AKILLI TAHTA PROSEDÜREL SES EFEKTLERİ
  // ============================================================================

  // Monopoly: Çift Zar Yuvarlanma Sesi (1.1sn Boyunca Yumuşak Masa Oyunu Zar Tıkırtısı)
  public playMonopolyDiceRoll(): void {
    if (this.muted) return;
    this.vibrate([12, 24, 12, 28, 16]);
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const hits = [0, 0.09, 0.19, 0.3, 0.42, 0.56, 0.71, 0.88, 1.05];
    hits.forEach((off, idx) => {
      const t = now + off;
      const noise = ctx.createBufferSource();
      noise.buffer = this.createNoiseBuffer(ctx, 0.035);
      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(950 + idx * 85, t);
      filter.Q.setValueAtTime(2.2, t);
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.15, t);
      nGain.gain.exponentialRampToValueAtTime(0.001, t + 0.032);
      noise.connect(filter);
      filter.connect(nGain);
      nGain.connect(ctx.destination);
      noise.start(t);

      const osc = ctx.createOscillator();
      const oGain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(360 + idx * 32, t);
      osc.frequency.exponentialRampToValueAtTime(150, t + 0.04);
      oGain.gain.setValueAtTime(0.13, t);
      oGain.gain.exponentialRampToValueAtTime(0.001, t + 0.042);
      osc.connect(oGain);
      oGain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.045);
    });
  }

  // Monopoly: Adım Adım Piyon Zıplama Sesi (Yükselen Ton)
  public playMonopolyStep(stepIndex: number = 0): void {
    if (this.muted) return;
    this.vibrate(8);
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const baseFreq = 340 + (stepIndex % 12) * 28;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.38, now + 0.055);
    gain.gain.setValueAtTime(0.15, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.07);
  }

  // Monopoly: Satın Alma / Kira Ödeme / Maaş Alma (*Ka-Ching!* Çift Tonlu Yazar Kasa Çanı)
  public playMonopolyCash(isPositive: boolean = true): void {
    if (this.muted) return;
    this.vibrate(isPositive ? [14, 24, 18] : [20, 30]);
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const notes = isPositive ? [987.77, 1318.51] : [659.25, 493.88];
    notes.forEach((freq, idx) => {
      const t = now + idx * 0.075;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.2, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.26);

      const bell = ctx.createOscillator();
      const bGain = ctx.createGain();
      bell.type = "sine";
      bell.frequency.setValueAtTime(freq * 2, t);
      bGain.gain.setValueAtTime(0.08, t);
      bGain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      bell.connect(bGain);
      bGain.connect(ctx.destination);
      bell.start(t);
      bell.stop(t + 0.2);
    });
  }

  // Monopoly: Şans / Kamu Fonu Kart Çevirme Sesi
  public playMonopolyCardDraw(): void {
    this.playCardFlip();
  }

  // Monopoly: Hapse Girme Sesi (Ağır Metalik Demir Parmaklık Kilidi)
  public playMonopolyJail(): void {
    if (this.muted) return;
    this.vibrate([35, 25, 45]);
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Demir kapı kapanışı + metalik çubuk rezonansı
    [0, 0.09].forEach((off, idx) => {
      const t = now + off;
      const clank = ctx.createOscillator();
      const gain = ctx.createGain();
      clank.type = idx === 0 ? "sawtooth" : "triangle";
      clank.frequency.setValueAtTime(idx === 0 ? 480 : 820, t);
      clank.frequency.exponentialRampToValueAtTime(110, t + 0.18);
      gain.gain.setValueAtTime(0.26, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
      clank.connect(gain);
      gain.connect(ctx.destination);
      clank.start(t);
      clank.stop(t + 0.22);
    });
  }

  // Monopoly: Açık Artırma (İhale) Teklif / Tokmak Sesi
  public playMonopolyGavel(): void {
    if (this.muted) return;
    this.vibrate(14);
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(620, now);
    osc.frequency.exponentialRampToValueAtTime(180, now + 0.08);
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.095);
  }

  // Monopoly: İflas Dramatik Çöküş Sesi
  public playMonopolyBankrupt(): void {
    if (this.muted) return;
    this.vibrate([40, 30, 60]);
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const notes = [392.0, 349.23, 311.13, 261.63];
    notes.forEach((f, idx) => {
      const t = now + idx * 0.11;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(f, t);
      osc.frequency.exponentialRampToValueAtTime(f * 0.92, t + 0.14);
      gain.gain.setValueAtTime(0.18, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.17);
    });
  }

  // Masa Oyunları: Seramik Çini / Karo Yerleştirme (Azul, Carcassonne, Kingdomino, Blokus)
  public playTabletopTilePlace(): void {
    if (this.muted) return;
    this.vibrate(14);
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(540, now);
    osc.frequency.exponentialRampToValueAtTime(240, now + 0.065);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  // Masa Oyunları: Mücevher / Taş Toplama (Splendor, Azul)
  public playTabletopGemCollect(): void {
    if (this.muted) return;
    this.vibrate(10);
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [880, 1174.66].forEach((f, idx) => {
      const t = now + idx * 0.045;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.14, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.15);
    });
  }

  // Masa Oyunları: Duvar Örme / Tahta Vuruş (Quoridor, Mini Risk)
  public playTabletopWallBuild(): void {
    if (this.muted) return;
    this.vibrate(20);
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "square";
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(95, now + 0.09);
    gain.gain.setValueAtTime(0.13, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  // Zar Arenası & Mini Risk: Kılıç / Savaş Darbesi
  public playTabletopSwordHit(): void {
    if (this.muted) return;
    this.vibrate([22, 18, 28]);
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(720, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.14);
    gain.gain.setValueAtTime(0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  // Zar Arenası: Kalkan / Şifa Parıltısı
  public playTabletopShieldBlock(): void {
    if (this.muted) return;
    this.vibrate(14);
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99].forEach((f, idx) => {
      const t = now + idx * 0.035;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.12, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.16);
    });
  }

  // Masa Oyunları: Puan / Kombo Artışı (Azul, Yahtzee, Carcassonne, Kingdomino)
  public playTabletopScorePop(): void {
    if (this.muted) return;
    this.vibrate([12, 18]);
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [587.33, 783.99, 1046.5].forEach((f, idx) => {
      const t = now + idx * 0.05;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.15, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.19);
    });
  }
}

export const sound = new ArcadeSoundEngine();
