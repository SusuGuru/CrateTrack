import type { BrowserContext } from '@playwright/test';

export async function installQrCamera(context: BrowserContext) {
  await context.addInitScript(() => {
    const media = navigator.mediaDevices;
    if (!media) return;
    media.getUserMedia = async () => {
      const source = sessionStorage.getItem('test-qr');
      if (!source) throw new Error('Missing QR fixture');
      const image = new Image();
      image.src = source;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = 640;
      canvas.height = 480;
      const drawing = canvas.getContext('2d')!;
      let frameNumber = 0;
      function frame() {
        drawing.fillStyle = '#fff';
        drawing.fillRect(0, 0, 640, 480);
        drawing.imageSmoothingEnabled = false;
        drawing.drawImage(image, 159 + frameNumber % 3, 80, 320, 320);
        frameNumber += 1;
      }
      const stream = canvas.captureStream(0);
      const track = stream.getVideoTracks()[0] as CanvasCaptureMediaStreamTrack;
      frame();
      track.requestFrame();
      const timer = window.setInterval(() => {
        if (track.readyState === 'ended') clearInterval(timer);
        else {
          frame();
          track.requestFrame();
        }
      }, 100);
      return stream;
    };
  });
}
