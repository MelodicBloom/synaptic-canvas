import { it, expect, vi, afterEach } from "vitest";
import { AudioEngine } from "../../src/audio/AudioEngine";
afterEach(() => vi.unstubAllGlobals());
it("stops a microphone that resolves after cancellation", async () => {
  let resolve!: (stream: MediaStream) => void;
  const stop = vi.fn();
  vi.stubGlobal("navigator", {
    mediaDevices: {
      getUserMedia: () =>
        new Promise<MediaStream>((r) => {
          resolve = r;
        }),
    },
  });
  vi.stubGlobal("window", globalThis);
  const engine = new AudioEngine();
  const pending = engine.startMicrophone();
  await Promise.resolve();
  await engine.stop();
  resolve({ getTracks: () => [{ stop }] } as unknown as MediaStream);
  await pending;
  expect(stop).toHaveBeenCalledOnce();
  expect(engine.stream).toBeNull();
});
it("reports permission denial without retaining resources", async () => {
  vi.stubGlobal("navigator", {
    mediaDevices: {
      getUserMedia: async () => {
        throw new Error("permission denied");
      },
    },
  });
  vi.stubGlobal("window", globalThis);
  const engine = new AudioEngine();
  await expect(engine.startMicrophone()).rejects.toThrow("permission denied");
  expect(engine.context).toBeNull();
  expect(engine.stream).toBeNull();
});
it("ignores a stale permission failure after a newer source starts", async () => {
  let reject!: (reason: Error) => void;
  const activeStop = vi.fn();
  let calls = 0;
  vi.stubGlobal("navigator", {
    mediaDevices: {
      getUserMedia: () => {
        calls++;
        return calls === 1
          ? new Promise((_, r) => {
              reject = r;
            })
          : Promise.resolve({ getTracks: () => [{ stop: activeStop }] });
      },
    },
  });
  vi.stubGlobal("window", globalThis);
  vi.stubGlobal(
    "AudioContext",
    class {
      state = "running";
      sampleRate = 48000;
      createAnalyser() {
        return {
          fftSize: 0,
          disconnect: vi.fn(),
          getByteFrequencyData: vi.fn(),
        };
      }
      createMediaStreamSource() {
        return { connect: vi.fn(), disconnect: vi.fn() };
      }
      async resume() {}
      async close() {
        this.state = "closed";
      }
    },
  );
  const engine = new AudioEngine();
  const stale = engine.startMicrophone();
  await Promise.resolve();
  await engine.startMicrophone();
  reject(new Error("old denial"));
  await expect(stale).resolves.toBeUndefined();
  expect(activeStop).not.toHaveBeenCalled();
  expect(engine.status).toBe("Listening");
  await engine.stop();
});
