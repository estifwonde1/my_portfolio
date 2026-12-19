"use client";

class AmbientAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private droneFilter: BiquadFilterNode | null = null;
  private droneNodes: OscillatorNode[] = [];
  private lfo: OscillatorNode | null = null;
  private pendingTimeouts = new Set<number>();
  private suspendTimeout: number | null = null;
  private isEnabled = false;

  private ensureContext(): AudioContext | null {
    if (typeof window === "undefined") return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      try {
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = 0;
        this.masterGain.connect(this.ctx.destination);
      } catch {
        this.ctx = null;
        this.masterGain = null;
        return null;
      }
    }
    if (this.ctx.state === "suspended") {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private clearScheduledChimes() {
    this.pendingTimeouts.forEach((id) => window.clearTimeout(id));
    this.pendingTimeouts.clear();
  }

  public setEnabled(enabled: boolean): boolean {
    if (this.suspendTimeout !== null) {
      window.clearTimeout(this.suspendTimeout);
      this.suspendTimeout = null;
    }

    if (!enabled) {
      this.isEnabled = false;
      this.clearScheduledChimes();
      if (this.ctx && this.masterGain) {
        const now = this.ctx.currentTime;
        this.masterGain.gain.cancelScheduledValues(now);
        this.masterGain.gain.setTargetAtTime(0.0001, now, 0.16);
        const ctxRef = this.ctx;
        this.suspendTimeout = window.setTimeout(() => {
          this.suspendTimeout = null;
          if (!this.isEnabled && ctxRef.state === "running") {
            void ctxRef.suspend();
          }
        }, 650);
      }
      return false;
    }

    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) {
      this.isEnabled = false;
      return false;
    }

    this.isEnabled = true;
    const now = ctx.currentTime;
    this.startDrone(ctx);
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setTargetAtTime(0.15, now, 0.55);
    this.playChime(392.0, 0.8);
    return true;
  }

  private startDrone(ctx: AudioContext) {
    if (this.droneNodes.length > 0 || !this.masterGain) return;

    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 240;
    filter.Q.value = 1.4;
    filter.connect(this.masterGain);
    this.droneFilter = filter;

    const droneGain = ctx.createGain();
    droneGain.gain.value = 0.2;
    droneGain.connect(filter);

    // Warm Lydian ambient pad: D2, A2, E3, F#3
    const freqs = [73.42, 110.0, 164.81, 185.0];
    for (const freq of freqs) {
      const osc = ctx.createOscillator();
      osc.type = freq < 120 ? "sine" : "triangle";
      osc.frequency.value = freq;
      osc.detune.value = (Math.random() - 0.5) * 7;
      osc.connect(droneGain);
      osc.start();
      this.droneNodes.push(osc);
    }

    // Slow breathing filter modulation
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.type = "sine";
    lfo.frequency.value = 0.065;
    lfoGain.gain.value = 85;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    lfo.start();
    this.lfo = lfo;
  }

  public modulateMotion(speedRatio: number, isUncharted: boolean) {
    if (!this.isEnabled || !this.ctx || !this.droneFilter) return;
    const targetFreq =
      210 + Math.min(speedRatio, 1.5) * 190 + (isUncharted ? -55 : 0);
    this.droneFilter.frequency.setTargetAtTime(
      Math.max(120, targetFreq),
      this.ctx.currentTime,
      0.35
    );
  }

  public playChime(baseFreq = 440, duration = 1.0) {
    if (!this.isEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const harmonic = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = "sine";
    osc.frequency.setValueAtTime(baseFreq, now);

    harmonic.type = "sine";
    harmonic.frequency.setValueAtTime(baseFreq * 1.5, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.15, now + 0.06);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    harmonic.connect(gain);
    gain.connect(this.masterGain);

    osc.onended = () => {
      osc.disconnect();
      harmonic.disconnect();
      gain.disconnect();
    };

    osc.start(now);
    harmonic.start(now);
    osc.stop(now + duration + 0.05);
    harmonic.stop(now + duration + 0.05);
  }

  public playDiscoveryChime(isShard = false) {
    if (!this.isEnabled) return;
    const notes = isShard
      ? [440.0, 554.37, 659.25, 830.61]
      : [293.66, 369.99, 440.0, 554.37];
    notes.forEach((freq, idx) => {
      const id = window.setTimeout(() => {
        this.pendingTimeouts.delete(id);
        this.playChime(freq, 1.25);
      }, idx * 105);
      this.pendingTimeouts.add(id);
    });
  }

  public playResonancePing() {
    if (!this.isEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const sub = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = "sine";
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(440, now + 0.25);
    osc.frequency.exponentialRampToValueAtTime(293.66, now + 2.2);

    sub.type = "triangle";
    sub.frequency.setValueAtTime(146.83, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.24, now + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.4);

    osc.connect(gain);
    sub.connect(gain);
    gain.connect(this.masterGain);

    osc.onended = () => {
      osc.disconnect();
      sub.disconnect();
      gain.disconnect();
    };

    osc.start(now);
    sub.start(now);
    osc.stop(now + 2.5);
    sub.stop(now + 2.5);
  }

  public playGlidePulse() {
    if (!this.isEnabled) return;
    this.playChime(293.66, 0.42);
  }

  public dispose() {
    this.clearScheduledChimes();
    if (this.suspendTimeout !== null) {
      window.clearTimeout(this.suspendTimeout);
      this.suspendTimeout = null;
    }
    this.droneNodes.forEach((osc) => {
      try {
        osc.stop();
      } catch {
        // ignore already stopped
      }
    });
    this.droneNodes = [];
    if (this.lfo) {
      try {
        this.lfo.stop();
      } catch {
        // ignore
      }
      this.lfo = null;
    }
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
    this.droneFilter = null;
    this.masterGain = null;
    this.isEnabled = false;
  }
}

export const ambientAudio = new AmbientAudioEngine();
