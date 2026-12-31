// Turns a drawn card into a PNG away from the page. Chromium makes a canvas's file in the page's
// idle time, and after a tap it put that off for seven seconds (measured 30 Dec 2026, a processor
// slowed four times); a worker has no idle time to wait for.

const reply = (answer: Blob | null) => (self as unknown as Worker).postMessage(answer);

self.onmessage = async ({ data }: MessageEvent<ImageBitmap>) => {
  try {
    const canvas = new OffscreenCanvas(data.width, data.height);
    canvas.getContext('bitmaprenderer')!.transferFromImageBitmap(data);
    reply(await canvas.convertToBlob({ type: 'image/png' }));
  } catch {
    reply(null);
  }
};
