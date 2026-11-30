export interface VoiceEngineCallbacks {
  onMicLevel: (level: number) => void;
  onMouthLevel: (level: number) => void;
  onSpeechStart: () => void;
  onRepeatStart: () => void;
  onRepeatEnd: () => void;
  onError: (reason: 'denied' | 'unsupported') => void;
}

const SPEECH_START_RMS = 0.022;
const SILENCE_RMS = 0.015;
const SILENCE_STOP_MS = 850;
const MIN_PHRASE_MS = 320;
const MAX_PHRASE_MS = 6500;
const PRE_ROLL_MS = 320;
const TOM_PITCH_RATE = 1.42;

export class TalkingTomVoiceEngine {
  private callbacks: VoiceEngineCallbacks;
  private audioCtx: AudioContext | null = null;
  private stream: MediaStream | null = null;
  private sourceNode: MediaStreamAudioSourceNode | null = null;
  private processorNode: ScriptProcessorNode | null = null;
  private silentGain: GainNode | null = null;
  private playbackSource: AudioBufferSourceNode | null = null;
  private mouthRafId: number | null = null;

  private isListening = false;
  private isCapturing = false;
  private isTomSpeaking = false;

  private preRoll: Float32Array[] = [];
  private capturedChunks: Float32Array[] = [];
  private capturedSamples = 0;
  private silenceSamples = 0;
  private preRollMaxChunks = 8;

  constructor(callbacks: VoiceEngineCallbacks) {
    this.callbacks = callbacks;
  }

  public async start(): Promise<boolean> {
    if (this.isListening) {
      return true;
    }

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      typeof navigator.mediaDevices.getUserMedia !== 'function'
    ) {
      this.callbacks.onError('unsupported');
      return false;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });

      const Ctor =
        window.AudioContext ||
        (window as unknown as {webkitAudioContext?: typeof AudioContext})
          .webkitAudioContext;
      if (!Ctor) {
        stream.getTracks().forEach((t) => t.stop());
        this.callbacks.onError('unsupported');
        return false;
      }

      const ctx = new Ctor();
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }

      const source = ctx.createMediaStreamSource(stream);
      const bufferSize = 2048;
      const processor = ctx.createScriptProcessor(bufferSize, 1, 1);
      const silentGain = ctx.createGain();
      silentGain.gain.value = 0;

      this.preRollMaxChunks = Math.max(
        2,
        Math.ceil(((ctx.sampleRate * PRE_ROLL_MS) / 1000) / bufferSize),
      );

      processor.onaudioprocess = (event) => {
        if (!this.isListening || this.isTomSpeaking) {
          return;
        }
        const input = event.inputBuffer.getChannelData(0);
        const frame = new Float32Array(input);
        this.processFrame(frame, ctx.sampleRate);
      };

      source.connect(processor);
      processor.connect(silentGain);
      silentGain.connect(ctx.destination);

      this.audioCtx = ctx;
      this.stream = stream;
      this.sourceNode = source;
      this.processorNode = processor;
      this.silentGain = silentGain;
      this.isListening = true;
      this.resetCaptureBuffers();

      return true;
    } catch {
      this.callbacks.onError('denied');
      return false;
    }
  }

  public stop(): void {
    this.isListening = false;
    this.isCapturing = false;
    this.isTomSpeaking = false;
    this.stopPlayback();

    if (this.processorNode) {
      this.processorNode.onaudioprocess = null;
      this.processorNode.disconnect();
      this.processorNode = null;
    }
    if (this.sourceNode) {
      this.sourceNode.disconnect();
      this.sourceNode = null;
    }
    if (this.silentGain) {
      this.silentGain.disconnect();
      this.silentGain = null;
    }
    if (this.stream) {
      this.stream.getTracks().forEach((track) => track.stop());
      this.stream = null;
    }
    if (this.audioCtx) {
      void this.audioCtx.close();
      this.audioCtx = null;
    }

    this.resetCaptureBuffers();
    this.callbacks.onMicLevel(0);
    this.callbacks.onMouthLevel(0);
  }

  public flushAndRepeat(): void {
    if (!this.isListening || !this.isCapturing || !this.audioCtx) {
      return;
    }
    this.finalizeCapture(this.audioCtx);
  }

  private resetCaptureBuffers(): void {
    this.preRoll = [];
    this.capturedChunks = [];
    this.capturedSamples = 0;
    this.silenceSamples = 0;
  }

  private processFrame(frame: Float32Array, sampleRate: number): void {
    let sumSq = 0;
    for (let i = 0; i < frame.length; i += 1) {
      sumSq += frame[i] * frame[i];
    }
    const rms = Math.sqrt(sumSq / frame.length);
    const normalized = Math.min(1, rms * 7.5);
    this.callbacks.onMicLevel(normalized);

    if (!this.isCapturing) {
      this.preRoll.push(frame);
      if (this.preRoll.length > this.preRollMaxChunks) {
        this.preRoll.shift();
      }

      if (rms >= SPEECH_START_RMS) {
        this.isCapturing = true;
        this.capturedChunks = [...this.preRoll];
        this.capturedSamples = this.capturedChunks.reduce(
          (acc, chunk) => acc + chunk.length,
          0,
        );
        this.silenceSamples = 0;
        this.preRoll = [];
        this.callbacks.onSpeechStart();
      }
      return;
    }

    this.capturedChunks.push(frame);
    this.capturedSamples += frame.length;

    if (rms < SILENCE_RMS) {
      this.silenceSamples += frame.length;
    } else {
      this.silenceSamples = 0;
    }

    const capturedMs = (this.capturedSamples / sampleRate) * 1000;
    const silenceMs = (this.silenceSamples / sampleRate) * 1000;

    if (
      (silenceMs >= SILENCE_STOP_MS && capturedMs >= MIN_PHRASE_MS) ||
      capturedMs >= MAX_PHRASE_MS
    ) {
      if (this.audioCtx) {
        this.finalizeCapture(this.audioCtx);
      }
    }
  }

  private finalizeCapture(ctx: AudioContext): void {
    this.isCapturing = false;
    this.callbacks.onMicLevel(0);

    const totalSamples = this.capturedSamples;
    const chunks = this.capturedChunks;
    this.resetCaptureBuffers();

    const durationMs = (totalSamples / ctx.sampleRate) * 1000;
    if (durationMs < MIN_PHRASE_MS || chunks.length === 0) {
      this.callbacks.onRepeatEnd();
      return;
    }

    // Concatenate PCM chunks and apply gentle normalization
    const merged = new Float32Array(totalSamples);
    let offset = 0;
    let peak = 0;
    for (const chunk of chunks) {
      merged.set(chunk, offset);
      for (let i = 0; i < chunk.length; i += 1) {
        const abs = Math.abs(chunk[i]);
        if (abs > peak) peak = abs;
      }
      offset += chunk.length;
    }

    if (peak < 0.015) {
      this.callbacks.onRepeatEnd();
      return;
    }

    const gainBoost = Math.min(2.4, 0.85 / peak);
    for (let i = 0; i < merged.length; i += 1) {
      merged[i] = Math.max(-1, Math.min(1, merged[i] * gainBoost));
    }

    const buffer = ctx.createBuffer(1, merged.length, ctx.sampleRate);
    buffer.copyToChannel(merged, 0);

    this.playPitchShiftedBuffer(ctx, buffer);
  }

  private playPitchShiftedBuffer(
    ctx: AudioContext,
    buffer: AudioBuffer,
  ): void {
    this.stopPlayback();
    this.isTomSpeaking = true;
    this.callbacks.onRepeatStart();

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = TOM_PITCH_RATE;

    // Slight bright presence boost for Tom's playful voice
    const filter = ctx.createBiquadFilter();
    filter.type = 'highshelf';
    filter.frequency.value = 1800;
    filter.gain.value = 4;

    const analyser = ctx.createAnalyser();
    analyser.fftSize = 256;
    const dataArray = new Uint8Array(analyser.frequencyBinCount);

    source.connect(filter);
    filter.connect(analyser);
    analyser.connect(ctx.destination);

    const updateMouth = () => {
      if (!this.isTomSpeaking) {
        this.callbacks.onMouthLevel(0);
        return;
      }
      analyser.getByteTimeDomainData(dataArray);
      let sum = 0;
      for (let i = 0; i < dataArray.length; i += 1) {
        const centered = (dataArray[i] - 128) / 128;
        sum += centered * centered;
      }
      const rms = Math.sqrt(sum / dataArray.length);
      this.callbacks.onMouthLevel(Math.min(1, rms * 4.5));
      this.mouthRafId = window.requestAnimationFrame(updateMouth);
    };

    source.onended = () => {
      if (this.mouthRafId !== null) {
        window.cancelAnimationFrame(this.mouthRafId);
        this.mouthRafId = null;
      }
      this.playbackSource = null;
      this.callbacks.onMouthLevel(0);
      // Brief settle delay before re-enabling mic capture so room echo clears
      window.setTimeout(() => {
        this.isTomSpeaking = false;
        this.callbacks.onRepeatEnd();
      }, 220);
    };

    this.playbackSource = source;
    source.start();
    this.mouthRafId = window.requestAnimationFrame(updateMouth);
  }

  private stopPlayback(): void {
    if (this.mouthRafId !== null) {
      window.cancelAnimationFrame(this.mouthRafId);
      this.mouthRafId = null;
    }
    if (this.playbackSource) {
      try {
        this.playbackSource.onended = null;
        this.playbackSource.stop();
        this.playbackSource.disconnect();
      } catch {
        // Ignore if already stopped
      }
      this.playbackSource = null;
    }
  }
}
