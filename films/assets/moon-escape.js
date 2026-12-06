const episode = {
  title: "Will the Moon escape?",
  controls: [{ key: 'mass', label: "Earth's remaining mass", min: 10, max: 100, step: 1, value: 50, unit: '%' }],
  facts: "The Moon starts in a circular orbit. Earth loses mass instantly and symmetrically. The Moon receives no impulse. Ignore the Sun and other bodies. For a remaining mass fraction f, the new escape speed is √(2f) times the original orbital speed. At exactly half the mass, the Moon escapes with speed tending to zero at infinity. Bodies are drawn out of scale.",
  lines(p) {
    const amount = p.mass === 50 ? "half" : p.mass === 100 ? "all" : p.mass + "%";
    return [
      "If Earth suddenly lost mass, would the Moon escape?",
      "Start the Moon in a circular orbit. Only Earth's gravity pulls on it.",
      "Earth keeps " + amount + " of its mass. The Moon's speed stays the same at that instant.",
      p.mass === 100 ? "Gravity stays the same. The Moon stays in its original circle."
        : p.mass > 50 ? "The orbit stretches into an ellipse. The Moon will come back."
        : p.mass === 50 ? "The Moon just escapes. It slows down along a parabolic path."
        : "The Moon escapes on a hyperbola, with speed to spare.",
      "From left to right, a lighter Earth sends the Moon on a different path.",
      "At half Earth's mass, the Moon is moving at exactly the new escape speed."
    ];
  },
  // Distances use the initial radius, time uses radius / initial speed.
  // The anomaly s keeps the conic continuous through the parabolic case.
  point(f, s) {
    const k = 2 * f - 1;
    if (k === 0) return [1 - s * s / 4, s, s + s ** 3 / 12];
    const w = Math.sqrt(Math.abs(k)), a = w * s;
    const y = (k > 0 ? Math.sin(a) : Math.sinh(a)) / w;
    const x = 1 - f * (1 - (k > 0 ? Math.cos(a) : Math.cosh(a))) / k;
    return [x, y, s + (1 - f) * (s - y) / k];
  },
  draw(i, t, p) {
    const f = p.mass / 100, tau = Math.PI * 2;
    const status = f === 1 ? "Circle" : f > 0.5 ? "Ellipse" : f === 0.5 ? "Parabola" : "Hyperbola";
    const verdict = f > 0.5 ? "Returns" : f === 0.5 ? "Just escapes" : "Escapes";
    const moon = (x, y, r) => drawPlanet(c, x, y, r, 43, 'crater', true, false, t);
    const earth = (x, y, r) => drawPlanet(c, x, y, r, 196, 'cloud', false, false, t);
    const path = (points, color, width, dash = []) => {
      c.save();
      c.lineCap = 'round';
      c.lineJoin = 'round';
      c.setLineDash(dash);
      c.beginPath();
      for (const [x, y] of points) c.lineTo(x, y);
      c.strokeStyle = color;
      c.lineWidth = width;
      c.stroke();
      c.restore();
    };
    const arrow = (x, y, dx, dy, col) => {
      const a = Math.atan2(dy, dx);
      line(x, y, x + dx, y + dy, col, 6);
      c.save();
      c.translate(x + dx, y + dy);
      c.rotate(a);
      path([[-15, -10], [0, 0], [-15, 10]], col, 6);
      c.restore();
    };
    const circle = (x, y, r) => {
      c.save();
      c.beginPath();
      c.arc(x, y, r, 0, tau);
      c.strokeStyle = '#cadfff9c';
      c.setLineDash([7, 10]);
      c.lineWidth = 3;
      c.stroke();
      c.restore();
    };
    const chip = (text, x, y, width, col) => {
      box(x, y, width, 56, 28, col);
      label(text, x + width / 2, y + 28, 27, ink, 'center', width - 18);
    };
    // Fit a full ellipse when possible. Near escape, follow a finite arc.
    const orbit = (mass, left, top, width, height, progress, small) => {
      const k = 2 * mass - 1;
      const end = k > 0
        ? Math.min(tau / Math.sqrt(k), 3.8 + 4.7 * ease(k / 0.35))
        : 3.8 / Math.sqrt(1 - 1.6 * k);
      const point = s => episode.point(mass, s);
      const track = Array.from({ length: 221 }, (_, j) => point(end * j / 220));
      const xs = track.map(a => a[0]), ys = track.map(a => a[1]);
      const xmin = Math.min(-1, ...xs), xmax = Math.max(1, ...xs);
      const ymin = Math.min(-1, ...ys), ymax = Math.max(1, ...ys);
      const scale = Math.min(width / (xmax - xmin), height / (ymax - ymin));
      const cx = left + (width - scale * (xmax + xmin)) / 2;
      const cy = top + (height + scale * (ymax + ymin)) / 2;
      const project = ([x, y]) => [cx + x * scale, cy - y * scale];
      const elapsed = limit(progress) * point(end)[2];
      let lo = 0, hi = end;
      for (let j = 0; j < 30; j++) {
        const mid = (lo + hi) / 2;
        if (point(mid)[2] < elapsed) lo = mid;
        else hi = mid;
      }
      const current = point(lo), [mx, my] = project(current);
      circle(cx, cy, scale);
      path(track.map(project), '#fff3bb8c', 3, [4, 8]);
      path([...track.filter(a => a[2] <= elapsed).map(project), [mx, my]], yellow, small ? 4 : 6);
      const size = Math.min(small ? 29 : 52, scale * 0.38);
      earth(cx, cy, size);
      moon(mx, my, size * 0.66);
      if (!small) {
        box(720, 548, 376, 54, 27, '#101939cc');
        label("Distance   " + fmt(Math.hypot(current[0], current[1])) + " × starting distance", 908, 575, 24, cream, 'center', 344);
      }
    };
    c.save();
    if (i === 0) {
      const drift = 8 * Math.sin(t * 1.5);
      label("THE MOON'S ORBIT", 72, 91, 32, mint);
      label("A lighter Earth.", 66, 205, 71, cream, 'left',570);
      label("A runaway Moon?", 62, 321, 68, yellow, 'left',556);
      chip("Mass left   " + p.mass + '%', 74, 428, 270, mint);
      const trail = Array.from({ length: 90 }, (_, j) => {
        const s = j / 89;
        return [575 + 467 * s, 570 - 320 * s * s + drift * s];
      });
      path(trail, cream, 5, [7, 15]);
      earth(750, 482, 113);
      moon(1042, 250 + drift, 143);
      star(908, 101, 16, mint);
      star(1196, 345, 20, yellow);
      star(523, 493, 11, cream);
      drawCat(c, 435, 597, 165, 'cheer', t);
    } else if (i === 1 || i === 2) {
      const before = i === 1, x = 890, y = 320, radius = 218;
      const a = before ? -tau * (1 - limit(t / 6.7)) : 0;
      const mx = x + radius * Math.cos(a), my = y - radius * Math.sin(a);
      label(before ? "One lap" : "Freeze time", 67, 103, 66);
      label(before ? "Circular orbit" : "Earth mass left", 72, 203, 31, blue);
      label(before ? '100%' : p.mass + '%', 65, 292, 95, yellow);
      label("Moon velocity", 75, 410, 32, mint);
      label(before ? "Tangent to the orbit" : "Unchanged", 75, 463, 35);
      label("Earth's pull", 75, 539, 27, yellow, 'left',151);
      label(before ? "Toward the center" : "Now at " + p.mass + '%', 253, 539, 26, cream);
      circle(x, y, radius);
      if (!before && f < 1) {
        for (let j = 0; j < 18; j++) {
          const d = (t * 0.55 + j * 0.27) % 1;
          c.globalAlpha = (1 - d) * (1 - f);
          star(x + (89 + d * 114) * Math.cos(j * 2.4), y + (89 + d * 114) * Math.sin(j * 2.4), 7, mint);
        }
        c.globalAlpha = 1;
      }
      earth(x, y, 75);
      arrow(mx, my, -122 * Math.sin(a), -122 * Math.cos(a), mint);
      const force = 39 + 93 * (before ? 1 : f);
      arrow(mx, my, -force * Math.cos(a), force * Math.sin(a), yellow);
      moon(mx, my, 35);
    } else if (i === 3) {
      label("Let time run", 65, 98, 60);
      label(status, 61, 211, 76, yellow);
      chip(verdict, 68, 287, 206, mint);
      label("Mass remaining   " + p.mass + '%', 70, 408, 32);
      line(72, 491, 126, 491, yellow, 5);
      label("New path", 147, 491, 27);
      path([[72, 549], [126, 549]], '#cadfffbb', 4, [6, 7]);
      label("Old orbit", 147, 549, 27);
      orbit(f, 578, 91, 660, 409, t / 6.65, false);
    } else if (i === 4) {
      label("What changes when Earth loses mass?", 65, 68, 49);
      [0.75, 0.5, 0.3].forEach((mass, j) => {
        const x = 46 + j * 402;
        box(x, 132, 382, 461, 35, '#10193acc');
        label("Mass left   " + mass * 100 + '%', x + 191, 177, 32, j === 1 ? yellow : cream, 'center');
        orbit(mass, x + 42, 236, 298, 220, t / 6.6, true);
        label(["Ellipse · bound", "Parabola · threshold", "Hyperbola · escape"][j], x + 191, 535, 30, mint, 'center');
      });
    } else {
      label("The escape threshold", 64, 80, 58);
      label("Mass left   " + p.mass + '%', 69, 176, 37, cream);
      chip(verdict, 415, 147, 201, mint);
      const threshold = Math.sqrt(2 * f);
      for (const [j, value, col, text] of [[0, 1, mint, "Orbital speed"], [1, threshold, yellow, "Escape speed"]]) {
        const y = 266 + j * 110;
        label(text, 70, y, 25, col, 'left', 163);
        box(251, y - 14, 472, 28, 14, '#101939aa');
        box(251, y - 14, 318 * value, 28, 14, col);
        label(value.toFixed(2) + ' ×', 749, y, 31, cream);
      }
      path([[569, 222], [569, 418]], '#fff8db9c', 3, [5, 7]);
      moon(1040, 260 + Math.sin(t * 1.6) * 7, 111);
      box(64, 469, 1149, 111, 28, '#101939cb');
      label("Mass left ≤ 50%", 102, 524, 43, yellow);
      label("Orbital speed ≥ escape speed", 1164, 524, 38, cream, 'right');
    }
    c.restore();
  }
};
