export function drawCat(ctx, x, y, size, pose, phase, fur = '#ff9941') {
  const ink = '#203555', white = '#fffdf3', blue = '#aacde0';
  const orange = fur, red = '#ec5932', cream = '#fff3d8';
  const t = phase || 0;
  const wave = Math.sin(t * 3.5);
  const jump = pose === 'jump', bump = pose === 'bump';
  const cheer = pose === 'cheer', land = pose === 'land';
  const airborne = jump || bump;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 100, size / 100);
  ctx.scale(land ? 1.09 : 1, land ? 0.86 : 1);
  ctx.translate(0, -100);
  ctx.lineCap = ctx.lineJoin = 'round';

  function paint(fill, stroke, width) {
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.lineWidth = width;
      ctx.strokeStyle = stroke;
      ctx.stroke();
    }
  }
  function oval(cx, cy, rx, ry, fill, stroke = null, width = 2.3, angle = 0) {
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, angle, 0, Math.PI * 2);
    paint(fill, stroke, width);
  }
  function path(d, fill, stroke = ink, width = 2.3) {
    const shape = new Path2D(d);
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill(shape);
    }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = width;
      ctx.stroke(shape);
    }
  }
  function line(d, color = ink, width = 1.8) {
    path(d, null, color, width);
  }

  // The tail swings from the hip, behind the backpack.
  ctx.save();
  ctx.translate(-13, 78);
  ctx.rotate((airborne ? 0.5 : 0) + wave * 0.15);
  const tail = 'M0 0 C-12 9 -26 4 -28 -7 Q-30 -15 -24 -17';
  line(tail, ink, 12);
  line(tail, orange, 7.7);
  line('M-28 -8 Q-29 -15 -24 -17', cream, 7.8);
  line('M-24 -6 L-31 -4 M-20 0 L-25 6', '#dc682a', 2.7);
  ctx.restore();
  path('M-12 56 L-23 56 Q-29 56 -29 63 L-29 76 Q-29 81 -23 81 L-13 81Z', '#76a3bd');
  path('M-28 69 L-28 62 Q-28 57 -23 57 L-17 57 L-17 69Z', blue, null);
  line('M-28 69 H-20');
  line('M-25 73 V76', '#ffe47c', 2.8);

  function boot(bx, by, angle) {
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(angle);
    path('M-6 -3 Q0 -7 6 -3 L6 8 Q13 9 11 16 Q10 19 -5 18 Q-9 18 -8 13Z', white);
    path('M-6 6 L5 6 L5 9 L-6 10Z', blue, null);
    line('M-7 14 Q1 15 10 14', ink, 2);
    line('M-5 3 H5', '#ff8541', 2.5);
    ctx.restore();
  }
  if (airborne) {
    boot(7, 80, bump ? -0.65 : -0.47);
    boot(-8, 79, bump ? 0.53 : 0.83);
  } else {
    boot(7, 80.5, -0.07);
    boot(-9, 80.5, 0.05);
  }

  function arm(ax, ay, angle) {
    ctx.save();
    ctx.translate(ax, ay);
    ctx.rotate(angle);
    path('M-5 -1 Q0 -7 5 -1 Q8 4 6 12 L-5 12 Q-8 5 -5 -1Z', white);
    path('M-5 0 Q-7 7 -4 11 H0 Q-3 6 -2 0Z', blue, null);
    path('M-5 11 Q-9 17 -3 21 Q5 24 7 17 Q11 15 8 12 Q6 10 4 12Z', white);
    path('M-6 9 H6 V13 H-6Z', orange, ink, 1.6);
    ctx.restore();
  }
  arm(14, 64, cheer ? -2.31 + wave * 0.15 : airborne ? -1.76 : land ? -1.1 : -0.46);
  path('M-13 56 Q-20 69 -16 81 Q-14 88 3 87 Q19 87 19 79 L16 58Z', white);
  path('M-13 60 Q-18 82 -9 84 Q-2 86 8 85 L13 82 Q-5 83 -6 61Z', blue, null);
  line('M-13 78 Q1 82 17 78', ink, 2.5);
  path('M-1 66 H12 Q14 66 14 68 V75 H-1Z', '#5a819e', ink, 1.6);
  oval(3, 70, 1.6, 1.6, '#ffda77');
  line('M8 70 H11', '#93fcdf', 1.8);
  path('M-14 56 Q-24 55 -35 62 L-32 65 L-36 69 Q-24 69 -11 61Z', red);
  path('M-19 60 L-30 63 L-26 64Z', '#ffc46e', null);
  arm(-13, 64, cheer ? 2.23 + wave * 0.18 : airborne ? 1.67 : land ? 1.15 : 0.37 + wave * 0.09);
  path('M-19 55 Q-4 59 18 55 L20 61 Q5 68 -16 63 Q-21 62 -19 55Z', red);
  line('M-15 59 Q-6 62 7 61', '#ffb345', 2.6);

  // Helmet shell, inset glass and ear receiver.
  ctx.save();
  ctx.translate(0, 32 + (airborne ? 0 : 0.6 + 0.6 * wave));
  ctx.rotate(bump ? -0.16 : cheer ? -0.09 : 0.025 * wave);
  ctx.translate(0, -32);
  oval(0, 31.9, 33, 30.5, white, ink, 2.7);
  const glass = ctx.createLinearGradient(0, 5, 0, 59);
  glass.addColorStop(0, '#81cde4');
  glass.addColorStop(0.56, '#ddf9fa');
  glass.addColorStop(1, '#77aac6');
  oval(2, 32, 28.9, 26.6, glass, ink, 1.9);
  oval(-29, 34, 6.3, 10, blue, ink, 2.2);
  oval(-30, 33, 3, 6, white);
  line('M-30 31 V35', orange, 2.5);

  // One continuous silhouette keeps the cheek tufts readable at small sizes.
  const face = 'M-20 30 Q-23 20 -20 13 Q-18 10 -8 19 Q0 16 10 19 Q21 10 22 15 L22 30 Q28 38 24 45 Q20 55 3 55 Q-16 55 -21 46 Q-26 40 -20 30Z';
  path(face, orange, null);
  ctx.save();
  ctx.clip(new Path2D(face));
  path('M-25 40 Q-11 44 -4 35 Q3 24 7 33 Q12 40 26 37 L28 57 H-28Z', cream, null);
  path('M-5 16 L-2 23 Q0 27 1 16 M4 16 L6 23 Q8 24 9 16 M-23 29 L-14 32 L-23 34 M-24 35 L-16 37 L-24 39', '#d9632c', null);
  ctx.restore();
  path(face, null, ink, 2);
  path('M-18 17 L-12 22 L-18 26Z M19 17 L14 22 L19 25Z', '#ffaf9c', '#bd5c36', 1.2);
  oval(-12, 41, 4.1, 2.2, '#ffa292');
  oval(20, 40, 3.4, 2, '#ffa292');
  if (bump) {
    line('M-10 31 L-4 35 L-10 38 M18 31 L13 35 L18 38', ink, 2.4);
  } else if (cheer || land || Math.cos(t * 2) < -0.994) {
    line('M-11 36 Q-7 30 -3 36 M12 36 Q15 30 19 36', ink, 2.3);
  } else {
    for (const eye of [-6, 16]) {
      oval(eye, 34.4, 3.5, 4.9, ink);
      oval(eye + 1, 32.6, 1.3, 1.45, '#fff');
    }
  }
  if (cheer || jump) {
    path('M1 41 Q6 43 11 41 Q10 49 6 49 Q2 49 1 41Z', '#ac4a46', ink, 1.6);
    oval(6, 46, 2.7, 1.6, '#ffafa2');
  } else if (bump) {
    oval(6, 44, 2.6, 2.8, ink);
  } else {
    line('M6 39 Q3 45 0 41 M6 39 Q9 45 12 41', ink, 1.6);
  }
  path('M3.5 37.5 Q6 36 8.5 37.5 Q6 42 3.5 37.5Z', '#bc5847', ink, 1);
  line('M-16 40 L-24 39 M-16 43 L-23 45 M21 42 L26 43', ink, 1.2);
  line('M-22 24 Q-19 15 -10 12', 'rgba(255,255,255,0.86)', 3.4);
  oval(-23, 29, 1.5, 2.2, '#fff');
  line('M24 46 Q20 52 12 54', 'rgba(255,255,255,0.7)', 2.5);
  ctx.restore();
  ctx.restore();
}
