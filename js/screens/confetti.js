// A short burst of confetti for a finished goal. It never gets in the way of taps.

const COLORS = ['#f5c451', '#3b6d11', '#97c459', '#d85a30', '#4a7bd0', '#ffffff'];
const PIECES = 110;
const LENGTH = 2400; // Milliseconds.

export function celebrate() {
  // Some people turn off motion on their phone because it makes them unwell.
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const canvas = document.createElement('canvas');
  canvas.className = 'confetti';
  canvas.setAttribute('aria-hidden', 'true');
  const sharpness = Math.min(devicePixelRatio || 1, 2);
  const [width, height] = [innerWidth, innerHeight];
  canvas.width = width * sharpness;
  canvas.height = height * sharpness;
  document.body.append(canvas);
  const pen = canvas.getContext('2d');
  pen.scale(sharpness, sharpness);

  // Pieces burst from both lower corners, then fall.
  const pieces = Array.from({ length: PIECES }, (_, i) => {
    const fromLeft = i % 2 === 0;
    return {
      x: fromLeft ? -10 : width + 10,
      y: height * 0.7,
      speedX: (fromLeft ? 1 : -1) * width * (0.25 + Math.random() * 0.95),
      speedY: -height * (0.7 + Math.random() * 0.75),
      size: 6 + Math.random() * 6,
      turn: Math.random() * 6,
      spin: (Math.random() - 0.5) * 14,
      color: COLORS[i % COLORS.length],
    };
  });

  let start = null;
  function frame(time) {
    start ??= time;
    const seconds = (time - start) / 1000;
    if (time - start > LENGTH) {
      canvas.remove();
      return;
    }
    pen.clearRect(0, 0, width, height);
    pen.globalAlpha = Math.min(1, (LENGTH - (time - start)) / 600); // Fades at the end.
    for (const piece of pieces) {
      const slowing = (1 - Math.exp(-1.6 * seconds)) / 1.6;
      pen.save();
      pen.translate(piece.x + piece.speedX * slowing, piece.y + piece.speedY * slowing + height * 0.32 * seconds ** 2);
      pen.rotate(piece.turn + piece.spin * seconds);
      pen.fillStyle = piece.color;
      // Squashing the height makes each piece look like it's flipping over.
      const flip = Math.abs(Math.cos(piece.turn + piece.spin * seconds));
      pen.fillRect(-piece.size / 2, -piece.size * flip * 0.3, piece.size, piece.size * 0.6 * flip + 1);
      pen.restore();
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
