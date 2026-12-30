// Real Neural Character Voice Player (Gemini Neural TTS / Groq Orpheus / ElevenLabs)
// with real-time Web Audio AnalyserNode waveform amplitude for accurate 3D lip-sync.
// Zero synthetic alien oscillators and zero robotic browser speechSynthesis!

import type { StarterArchetypeId } from "./types";

class YetiNeuralVoicePlayer {
  private ctx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private dataArray: Uint8Array<ArrayBuffer> | null = null;
  private currentSource: AudioBufferSourceNode | null = null;
  private abortController: AbortController | null = null;
  private decodedCache = new Map<string, AudioBuffer>();
  // Neural Voice enabled by default (user can toggle mute anytime in the Yeti header)
  private enabled = true;
  private playing = false;
  private lastProvider = "";
  private unlockBound = false;

  public bindGlobalUnlock(): void {
    if (this.unlockBound || typeof window === "undefined") return;
    this.unlockBound = true;
    const unlock = () => {
      if (this.enabled) this.ensureContext();
    };
    window.addEventListener("pointerdown", unlock, { passive: true });
    window.addEventListener("keydown", unlock, { passive: true });
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === "undefined") return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 256;
      this.analyser.smoothingTimeConstant = 0.65;
      this.analyser.connect(this.ctx.destination);
      this.dataArray = new Uint8Array(new ArrayBuffer(this.analyser.fftSize));
    }

    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public setEnabled(next: boolean): void {
    this.enabled = next;
    if (!next) {
      this.stop();
    } else {
      this.ensureContext();
    }
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public isPlayingAudio(): boolean {
    return this.playing;
  }

  public getLastProvider(): string {
    return this.lastProvider;
  }

  public stop(): void {
    if (this.abortController) {
      this.abortController.abort();
      this.abortController = null;
    }
    if (this.currentSource) {
      try {
        this.currentSource.onended = null;
        this.currentSource.stop();
        this.currentSource.disconnect();
      } catch {
        // already stopped
      }
      this.currentSource = null;
    }
    this.playing = false;
  }

  /**
   * Reads real-time voice RMS amplitude (0..1) directly from the active neural TTS waveform
   * so Lofi's 3D clay mouth opens and closes accurately with every spoken word!
   */
  public getLiveMouthAmplitude(): number {
    if (!this.playing || !this.analyser || !this.dataArray) return 0;
    this.analyser.getByteTimeDomainData(this.dataArray);
    let sumSq = 0;
    for (let i = 0; i < this.dataArray.length; i++) {
      const v = (this.dataArray[i] - 128) / 128;
      sumSq += v * v;
    }
    const rms = Math.sqrt(sumSq / this.dataArray.length);
    // Calibrated speech curve: silence < 0.015 stays closed, conversational peaks hit ~0.85
    const norm = Math.max(0, (rms - 0.012) * 5.2);
    return Math.min(1, norm);
  }

  /**
   * Requests natural neural character speech from /api/ai/tts and plays it cleanly.
   * Returns true if neural audio started playing, false if muted/unavailable.
   */
  public async speak(params: {
    text: string;
    archetype: StarterArchetypeId;
    walletAddress?: string;
    language?: string;
    forcePlay?: boolean;
    onAudioStart?: (durationSec: number) => void;
    onAudioEnd?: () => void;
  }): Promise<boolean> {
    if (!this.enabled && !params.forcePlay) return false;
    const clean = params.text.trim();
    if (!clean) return false;

    this.stop();
    const ctx = this.ensureContext();
    if (!ctx || !this.analyser) return false;

    const ac = new AbortController();
    this.abortController = ac;
    const langKey = params.language || "en";
    const cacheKey = `${langKey}:${clean.toLowerCase()}`;

    try {
      let audioBuffer = this.decodedCache.get(cacheKey);
      if (!audioBuffer) {
        const res = await fetch("/api/ai/tts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: ac.signal,
          body: JSON.stringify({
            text: clean,
            archetype: params.archetype,
            walletAddress: params.walletAddress,
            language: langKey,
          }),
        });

        if (!res.ok) return false;
        this.lastProvider = res.headers.get("X-TTS-Provider") || "neural-tts";
        const arrBuf = await res.arrayBuffer();
        if (ac.signal.aborted) return false;

        audioBuffer = await ctx.decodeAudioData(arrBuf.slice(0));
        if (this.decodedCache.size >= 24) {
          const oldest = this.decodedCache.keys().next().value;
          if (oldest) this.decodedCache.delete(oldest);
        }
        this.decodedCache.set(cacheKey, audioBuffer);
      }

      if (ac.signal.aborted || (!this.enabled && !params.forcePlay)) return false;
      if (ctx.state === "suspended") {
        await ctx.resume().catch(() => {});
      }

      const source = ctx.createBufferSource();
      source.buffer = audioBuffer;
      source.connect(this.analyser);

      this.currentSource = source;
      this.playing = true;
      params.onAudioStart?.(audioBuffer.duration);

      source.onended = () => {
        if (this.currentSource === source) {
          this.currentSource = null;
          this.playing = false;
          params.onAudioEnd?.();
        }
      };

      source.start(0);
      return true;
    } catch {
      this.playing = false;
      return false;
    }
  }
}

export const yetiVoice = new YetiNeuralVoicePlayer();
