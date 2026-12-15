export type AudioBands = {
  bass: number;
  mid: number;
  treble: number;
  level: number;
};
export function aggregateBands(
  data: Uint8Array,
  sampleRate: number,
  fftSize: number,
): AudioBands {
  const average = (min: number, max: number) => {
    let sum = 0,
      count = 0;
    for (
      let i = Math.ceil((min * fftSize) / sampleRate);
      i <= Math.min(data.length - 1, Math.floor((max * fftSize) / sampleRate));
      i++
    ) {
      sum += data[i] / 255;
      count++;
    }
    return count ? sum / count : 0;
  };
  const bass = average(20, 250),
    mid = average(250, 2000),
    treble = average(2000, Math.min(12000, sampleRate / 2));
  return { bass, mid, treble, level: (bass + mid + treble) / 3 };
}
