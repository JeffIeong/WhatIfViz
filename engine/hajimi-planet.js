export function drawPlanet(ctx, x, y, r, hue, pattern, ears, ring, t) {
  if (!(r > 0)) return;
  const ink = '#272653';
  const cream = '#fff7e5';
  const tau = Math.PI * 2;
  const time = t || 0;
  const color = (offset, saturation, lightness) =>
    `hsl(${Number(hue) + offset}, ${saturation}%, ${lightness}%)`;
  const oval = (cx, cy, rx, ry, fill, angle = 0) => {
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, angle, 0, tau);
    ctx.fillStyle = fill;
    ctx.fill();
  };
  const stroke = (width, paint = ink) => {
    ctx.lineWidth = width;
    ctx.strokeStyle = paint;
    ctx.stroke();
  };
  const sparkle = (cx, cy, size) => {
    ctx.beginPath();
    ctx.moveTo(cx, cy - size);
    for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
      ctx.quadraticCurveTo(cx, cy, cx + dx * size * 0.8, cy + dy * size);
    }
    ctx.fillStyle = '#fffefa';
    ctx.fill();
  };
  const orbit = (front) => {
    ctx.save();
    ctx.rotate(-0.21 + 0.025 * Math.sin(time * 0.7));
    const start = front ? 0 : Math.PI;
    ctx.beginPath();
    ctx.ellipse(0, 0, 1.475, 0.68, 0, start, start + Math.PI);
    stroke(0.27);
    stroke(0.19, '#ffad68');
    stroke(0.125, '#ffe68b');
    ctx.beginPath();
    ctx.ellipse(0, 0, 1.51, 0.715, 0, start, start + Math.PI);
    stroke(0.034, '#fff9d8');
    if (front) {
      sparkle(-1.21, 0.39, 0.095);
      sparkle(1.29, 0.33, 0.06);
    }
    ctx.restore();
  };
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(r, r);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (ring) orbit(false);
  const surface = ctx.createRadialGradient(-0.39, -0.55, 0.05, -0.2, -0.28, 1.32);
  surface.addColorStop(0, color(-9, 98, 87));
  surface.addColorStop(0.64, color(0, 89, 72));
  surface.addColorStop(1, color(18, 68, 52));
  if (ears) {
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.scale(side, 1);
      ctx.beginPath();
      ctx.moveTo(0.22, -0.87);
      ctx.bezierCurveTo(0.45, -1.04, 0.68, -1.27, 0.77, -1.23);
      ctx.bezierCurveTo(0.87, -1.2, 0.92, -0.78, 0.89, -0.45);
      ctx.fillStyle = color(0, 90, 78);
      ctx.fill();
      stroke(0.057);
      ctx.beginPath();
      ctx.moveTo(0.46, -0.8);
      ctx.quadraticCurveTo(0.68, -1.05, 0.72, -1.04);
      ctx.quadraticCurveTo(0.79, -1.02, 0.78, -0.56);
      ctx.fillStyle = '#ff99a9';
      ctx.fill();
      stroke(0.028, '#b75c87');
      ctx.restore();
    }
  }
  ctx.save();
  oval(0, 0, 1, 1, surface);
  ctx.clip();
  if (pattern === 'stripe') {
    ctx.save();
    ctx.rotate(-0.16);
    for (const [level, width, paint] of [
      [-0.83, 0.1, '#fff5c499'], [-0.65, 0.065, '#823b842e'],
      [-0.43, 0.14, '#fff5d894'], [-0.31, 0.035, '#fff9eeaa'],
      [0.07, 0.13, '#8e479338'], [0.32, 0.07, '#fff3cda8'],
      [0.58, 0.17, '#fff5cd8c'], [0.81, 0.055, '#703e8933']
    ]) {
      ctx.beginPath();
      ctx.moveTo(-1.1, level - 0.1);
      ctx.bezierCurveTo(-0.5, level + 0.1, 0.36, level + 0.08, 1.1, level - 0.1);
      stroke(width, paint);
    }
    oval(0.58, -0.44, 0.19, 0.084, '#fff3c9ad', -0.08);
    oval(0.58, -0.44, 0.13, 0.048, '#da647870', -0.08);
    ctx.restore();
  } else if (pattern === 'crater') {
    for (const [cx, cy, size, angle] of [
      [-0.64, -0.53, 0.19, -0.9], [-0.4, -0.69, 0.063, -0.4],
      [0.21, -0.74, 0.13, 0.3], [0.69, -0.42, 0.17, 0.94],
      [0.82, -0.1, 0.075, 1.35], [-0.83, 0.22, 0.12, 1.3],
      [0.26, 0.82, 0.16, -0.25], [-0.4, 0.74, 0.092, 0.55]
    ]) {
      oval(cx, cy + size * 0.14, size, size * 0.7, '#fff9dc8a', angle);
      oval(cx, cy, size, size * 0.7, '#40256742', angle);
      oval(cx + size * 0.1, cy + size * 0.08, size * 0.8, size * 0.54, '#ffffff29', angle);
    }
  } else {
    for (const [cx, cy, size] of [[-0.64, -0.53, 0.36], [0.42, -0.6, 0.32],
      [0.94, -0.07, 0.29], [-0.81, 0.35, 0.3], [0.24, 0.85, 0.38]]) {
      ctx.save();
      ctx.translate(cx + 0.04 * Math.sin(time * 0.5 + cy * 5), cy);
      ctx.scale(size, size);
      ctx.beginPath();
      ctx.moveTo(-1, 0.2);
      ctx.bezierCurveTo(-1.1, -0.14, -0.73, -0.38, -0.47, -0.25);
      ctx.bezierCurveTo(-0.34, -0.95, 0.44, -0.83, 0.48, -0.28);
      ctx.bezierCurveTo(0.84, -0.36, 1.05, -0.07, 1, 0.2);
      ctx.quadraticCurveTo(0, 0.37, -1, 0.2);
      ctx.fillStyle = '#fffaf1a8';
      ctx.fill();
      ctx.restore();
    }
  }
  ctx.beginPath();
  ctx.moveTo(0, -0.44);
  ctx.bezierCurveTo(0.19, -0.44, 0.21, -0.27, 0.44, -0.27);
  ctx.bezierCurveTo(0.95, -0.24, 0.91, 0.47, 0.43, 0.55);
  ctx.quadraticCurveTo(0, 0.69, -0.43, 0.55);
  ctx.bezierCurveTo(-0.91, 0.47, -0.95, -0.24, -0.44, -0.27);
  ctx.bezierCurveTo(-0.21, -0.27, -0.19, -0.44, 0, -0.44);
  ctx.fillStyle = cream;
  ctx.fill();
  const shade = ctx.createRadialGradient(-0.12, -0.19, 0.69, -0.12, -0.19, 1.2);
  shade.addColorStop(0, '#49327800');
  shade.addColorStop(0.69, '#4932781a');
  shade.addColorStop(0.71, '#49327842');
  shade.addColorStop(1, '#49327864');
  oval(0, 0, 1, 1, shade);
  ctx.beginPath();
  ctx.arc(0, 0, 0.91, 3.35, 4.88);
  stroke(0.044, '#ffffff63');
  sparkle(-0.48, -0.58, 0.115);
  oval(-0.6, -0.42, 0.035, 0.035, '#fffdf7');
  ctx.restore();
  ctx.beginPath();
  ctx.arc(0, 0, 1, 0, tau);
  stroke(0.057);
  const blink = Math.pow(Math.max(0, Math.sin(time * 1.33 - 1 + Number(hue) * 0.03)), 180);
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(side, 1);
    oval(0.49, 0.19, 0.14, 0.077, '#ffabb0');
    for (const cx of [0.45, 0.52]) {
      ctx.beginPath();
      ctx.moveTo(cx, 0.165);
      ctx.lineTo(cx - 0.018, 0.205);
      stroke(0.018, '#ef778d');
    }
    ctx.save();
    ctx.translate(0.32, 0.006);
    ctx.scale(1, 1 - 0.85 * blink);
    oval(0, 0, 0.088, 0.116, ink);
    oval(-0.024 * side, -0.044, 0.032, 0.032, '#ffffff');
    oval(0.025 * side, 0.057, 0.019, 0.015, '#9491d8');
    ctx.restore();
    ctx.beginPath();
    ctx.moveTo(0.66, 0.09);
    ctx.lineTo(0.87, 0.042);
    ctx.moveTo(0.67, 0.18);
    ctx.lineTo(0.86, 0.22);
    stroke(0.029);
    ctx.restore();
  }
  ctx.beginPath();
  ctx.moveTo(-0.14, 0.16);
  ctx.bezierCurveTo(-0.125, 0.245, 0, 0.235, 0, 0.135);
  ctx.bezierCurveTo(0, 0.235, 0.125, 0.245, 0.14, 0.16);
  stroke(0.039);
  oval(0, 0.11, 0.049, 0.033, '#a24c68');
  if (ring) orbit(true);
  ctx.restore();
}
