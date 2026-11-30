let sfxCtx: AudioContext | null = null;

function getSfxContext(): AudioContext | null {
  if (typeof window === 'undefined') {
    return null;
  }
  if (!sfxCtx) {
    const Ctor =
      window.AudioContext ||
      (window as unknown as {webkitAudioContext?: typeof AudioContext})
        .webkitAudioContext;
    if (!Ctor) {
      return null;
    }
    sfxCtx = new Ctor();
  }
  if (sfxCtx.state === 'suspended') {
    void sfxCtx.resume();
  }
  return sfxCtx;
}

function playTone(
  frequency: number,
  durationMs: number,
  type: OscillatorType,
  gainPeak: number,
  delaySec = 0,
  slideToFreq?: number,
): void {
  const ctx = getSfxContext();
  if (!ctx) return;

  const now = ctx.currentTime + delaySec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(frequency, now);
  if (slideToFreq !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(
      slideToFreq,
      now + durationMs / 1000,
    );
  }

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + durationMs / 1000);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + durationMs / 1000 + 0.02);
}

export function playMeowSound(enabled: boolean): void {
  if (!enabled) return;
  playTone(540, 140, 'triangle', 0.08, 0, 760);
  playTone(760, 220, 'triangle', 0.075, 0.13, 470);
}

export function playPurrSound(enabled: boolean): void {
  if (!enabled) return;
  playTone(160, 140, 'sine', 0.06, 0, 190);
  playTone(195, 160, 'sine', 0.05, 0.15, 155);
}

export function playEatSound(enabled: boolean): void {
  if (!enabled) return;
  playTone(260, 75, 'triangle', 0.07, 0, 170);
  playTone(310, 75, 'triangle', 0.07, 0.13, 190);
  playTone(290, 90, 'triangle', 0.07, 0.26, 200);
}

export function playBubbleWashSound(enabled: boolean): void {
  if (!enabled) return;
  [440, 580, 720, 880, 1020].forEach((freq, idx) => {
    playTone(freq, 70, 'sine', 0.05, idx * 0.07, freq * 1.25);
  });
}

export function playCoinBuySound(enabled: boolean): void {
  if (!enabled) return;
  playTone(987.77, 90, 'sine', 0.07, 0);
  playTone(1318.51, 160, 'sine', 0.075, 0.08);
}

export function playErrorSound(enabled: boolean): void {
  if (!enabled) return;
  playTone(210, 120, 'triangle', 0.06, 0, 160);
}
