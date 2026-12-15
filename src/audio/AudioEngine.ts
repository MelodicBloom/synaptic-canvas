import { aggregateBands } from "./bands";
import { runtime } from "../rendering/runtime";
export class AudioEngine {
  context: AudioContext | null = null;
  analyser: AnalyserNode | null = null;
  source: AudioNode | null = null;
  stream: MediaStream | null = null;
  element: HTMLAudioElement | null = null;
  url = "";
  data = new Uint8Array(512);
  epoch = 0;
  timer = 0;
  sensitivity = 1;
  status = "Microphone off";
  async startMicrophone() {
    const epoch = this.epoch + 1;
    await this.stop();
    if (epoch !== this.epoch) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (epoch !== this.epoch) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      this.stream = stream;
      this.context = new AudioContext();
      this.analyser = this.context.createAnalyser();
      this.analyser.fftSize = 1024;
      this.source = this.context.createMediaStreamSource(stream);
      this.source.connect(this.analyser);
      await this.context.resume();
      if (epoch !== this.epoch) return;
      this.status = "Listening";
      this.startSampling();
    } catch (error) {
      if (epoch !== this.epoch) return;
      await this.stop();
      throw error;
    }
  }
  async startFile(file: File) {
    const epoch = this.epoch + 1;
    await this.stop();
    if (epoch !== this.epoch) return;
    try {
      this.context = new AudioContext();
      this.analyser = this.context.createAnalyser();
      this.analyser.fftSize = 1024;
      this.url = URL.createObjectURL(file);
      this.element = new Audio(this.url);
      this.element.loop = true;
      this.source = this.context.createMediaElementSource(this.element);
      this.source.connect(this.analyser);
      this.analyser.connect(this.context.destination);
      await this.context.resume();
      if (epoch !== this.epoch) return;
      await this.element.play();
      if (epoch !== this.epoch) return;
      this.status = "Playing local file";
      this.startSampling();
    } catch (error) {
      if (epoch !== this.epoch) return;
      await this.stop();
      throw error;
    }
  }
  startSampling() {
    let previous = performance.now();
    this.timer = window.setInterval(() => {
      if (!this.analyser || !this.context) return;
      this.analyser.getByteFrequencyData(this.data);
      const bands = aggregateBands(this.data, this.context.sampleRate, 1024);
      const now = performance.now();
      const alpha =
        1 - Math.exp(-Math.min(0.25, (now - previous) / 1000) / 0.105);
      previous = now;
      for (const key of ["bass", "mid", "treble", "level"] as const)
        runtime.audio[key] +=
          (Math.min(1, bands[key] * this.sensitivity) - runtime.audio[key]) *
          alpha;
    }, 30);
  }
  async stop() {
    this.epoch++;
    clearInterval(this.timer);
    this.element?.pause();
    this.source?.disconnect();
    this.analyser?.disconnect();
    this.stream?.getTracks().forEach((t) => t.stop());
    const closingContext = this.context;
    if (this.url) URL.revokeObjectURL(this.url);
    this.context = null;
    this.analyser = null;
    this.source = null;
    this.stream = null;
    this.element = null;
    this.url = "";
    this.status = "Microphone off";
    runtime.audio = { bass: 0, mid: 0, treble: 0, level: 0 };
    if (closingContext && closingContext.state !== "closed")
      await closingContext.close();
  }
}
export const audioEngine = new AudioEngine();
