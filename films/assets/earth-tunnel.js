// The cut face is a uniform material. Concentric marks indicate distance only.
function tunnelGlobe(ctx, x, y, radius, time, opening) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(radius / 220, radius / 220)
  const circle = (r, fill) => {
    ctx.beginPath()
    ctx.arc(0, 0, r, 0, Math.PI * 2)
    ctx.fillStyle = fill
    ctx.fill()
  }
  const glow = ctx.createRadialGradient(0, 0, 210, 0, 0, 252)
  glow.addColorStop(0, '#70edff9a')
  glow.addColorStop(1, '#36bfff00')
  circle(253, glow)
  circle(223, '#c1fbff')
  const ocean = ctx.createLinearGradient(-150, -190, 150, 190)
  ocean.addColorStop(0, '#48ddf4')
  ocean.addColorStop(0.6, '#168ac8')
  ocean.addColorStop(1, '#165086')
  circle(220, ocean)
  ctx.save()
  ctx.clip()
  const land = new Path2D('M-225 -10 Q-185 -67 -198 -99 L-145 -152 L-116 -149 L-100 -181 L-47 -197 L-42 -160 L-78 -126 L-64 -112 L-92 -79 Q-142 -95 -130 -51 L-161 -40 L-168 0 L-124 22 L-102 61 L-68 72 L-82 114 L-101 128 L-115 183 L-150 143 L-151 81 L-180 45 Z M25 -210 L91 -202 L140 -175 L174 -150 L214 -132 L212 -78 L186 -38 L164 -68 L138 -49 L131 -14 L97 -56 L71 -43 L63 -71 L26 -74 L58 -120 L36 -152 Z M37 -44 L74 -30 L89 -1 L128 10 L96 54 L79 114 L46 133 L34 74 L4 42 L-4 7 Z M175 67 L205 85 L181 148 L133 152 L127 100 Z')
  ctx.fillStyle = '#6bd4a0'
  ctx.fill(land)
  ctx.lineWidth = 4
  ctx.strokeStyle = '#b6eb99'
  ctx.stroke(land)
  ctx.fillStyle = '#e1f6ff'
  for (const sign of [-1, 1]) {
    ctx.save()
    ctx.scale(1, sign)
    ctx.fill(new Path2D('M-123 -220 L-114 -194 Q-88 -201 -52 -184 Q-21 -172 12 -196 L70 -181 L134 -211 L100 -229 Z'))
    ctx.restore()
  }
  ctx.strokeStyle = '#edffff99'
  ctx.lineWidth = 5
  ctx.lineCap = 'round'
  for (let i = 0; i < 13; i++) {
    const px = ((i * 137 + 4 * time) % 480) - 240
    const py = ((i * 53) % 356) - 178
    ctx.beginPath()
    ctx.moveTo(px, py)
    ctx.quadraticCurveTo(px + 24, py - 9, px + 53, py - 4)
    ctx.stroke()
  }
  if (opening > 0) {
    ctx.beginPath()
    ctx.rect(-201 * opening, -220, 402 * opening, 440)
    ctx.clip()
    circle(207, '#164369')
    circle(202, '#fac584')
    const face = ctx.createLinearGradient(-175, -145, 145, 167)
    face.addColorStop(0, '#eb9862')
    face.addColorStop(1, '#bb525d')
    circle(197, face)
    ctx.strokeStyle = '#ffe2ae6e'
    ctx.setLineDash([3, 8])
    ctx.lineWidth = 1.5
    for (let r = 49; r < 197; r += 49) {
      ctx.beginPath()
      ctx.arc(0, 0, r, 0, Math.PI * 2)
      ctx.stroke()
    }
    ctx.setLineDash([])
    ctx.fillStyle = '#ffdda3'
    ctx.fillRect(-32, -220, 64, 440)
    ctx.fillStyle = '#132241'
    ctx.fillRect(-28, -220, 56, 440)
    for (let k = -10; k <= 10; k++) {
      ctx.fillStyle = k % 5 === 0 ? '#fffacb' : '#80bedf'
      const length = k % 5 === 0 ? 10 : 5
      ctx.fillRect(-28, k * 21, length, 2)
      ctx.fillRect(28 - length, k * 21, length, 2)
    }
  }
  ctx.restore()
  ctx.restore()
}

// Positive displacement points toward the entrance. Phase is angular frequency × time.
function tunnelState(phase, drag) {
  const k = Math.sqrt(1 - drag * drag)
  const envelope = Math.exp(-drag * phase)
  const sine = Math.sin(k * phase) / k
  return {
    position: envelope * (Math.cos(k * phase) + drag * sine),
    velocity: -envelope * sine
  }
}

function tunnelMinutes(density) {
  return Math.PI * Math.sqrt(6371000 / (9.81 * density)) / 60
}

function tunnelPlot(phase, end, drag, compare) {
  const left = 689, top = 358, width = 492, height = 164
  const mid = top + height / 2
  for (const [caption, y] of [["Entry", top], ["Center", mid], ["Far side", top + height]]) {
    label(caption, left - 17, y, 20, blue, 'right')
    line(left, y, left + width, y, '#bedfff55', 1.5)
  }
  function trace(rate, color) {
    c.beginPath()
    for (let k = 0; k <= 300; k++) {
      const u = k / 300
      const value = tunnelState(end * rate * u, drag).position
      c.lineTo(left + width * u, mid - value * height / 2)
    }
    c.lineWidth = 4
    c.strokeStyle = color
    c.stroke()
    const markerX = left + width * phase / end
    const markerY = mid - tunnelState(phase * rate, drag).position * height / 2
    oval(markerX, markerY, 10, 10, ink)
    oval(markerX, markerY, 7, 7, color)
  }
  line(left + width * phase / end, top - 4, left + width * phase / end, top + height + 4, cream, 1.5)
  if (compare) trace(1, blue)
  trace(compare ? Math.SQRT2 : 1, yellow)
}

const episode = {
  title: "Through the center of Earth",
  controls: [
    {key:'density', label:"Starting density", min:0.5, max:2, step:0.1, value:1, unit:"× Earth's"},
    {key:'drag', label:"Final damping ratio", min:0, max:0.8, step:0.05, value:0.2, unit:''}
  ],
  facts: "Assume a uniform, nonrotating sphere of radius 6,371 km. The thin tunnel removes negligible mass. Release Hajimi from rest. For a density d times Earth's mean density, ω = √(9.81d / 6371000). Signed displacement from the center obeys x″ = −ω²x. Without drag the one-way trip takes π/ω seconds. Scene five doubles the starting density. The final scene restores that density and adds drag acceleration −2ζωx′ with damping ratio ζ. Dashed circles mark distance. Read the clock for physical time.",
  lines(p) {
    const minutes = tunnelMinutes(p.density)
    return [
      "If a tunnel ran right through Earth, where would Hajimi end up?",
      "On this uniform planet, gravity gets weaker closer to the center.",
      "At the center, gravity is zero, but Hajimi is moving fastest!",
      "In about " + (p.density === 1 ? "42" : Math.round(minutes)) + " minutes Hajimi reaches the far side, then falls back.",
      "Double the density. The one-way trip now takes about " + (p.density === 1 ? "30" : Math.round(minutes / Math.SQRT2)) + " minutes.",
      p.drag ? "Add drag, and Hajimi slowly settles at the center." : "Without drag, Hajimi keeps traveling back and forth."
    ]
  },
  draw(i, t, p) {
    c.save()
    const u = limit(t / 7)
    const minutes = tunnelMinutes(p.density)
    const damping = i === 5 ? p.drag : 0
    const phase = Math.PI * [0, 0.4 * u, 0.4 + 0.2 * u, 0.6 + 0.55 * u, u, 6 * u][i]
    const rate = i === 4 ? Math.SQRT2 : 1
    const state = tunnelState(phase * rate, damping)
    const elapsed = minutes * phase / Math.PI
    const centerX = 323, centerY = 326, radius = 215
    const catY = centerY - radius * state.position
    tunnelGlobe(c, centerX, centerY, radius, t + i * 7, i ? 1 : 0.18 + 0.82 * ease((t - 0.6) / 3.1))
    if (i === 0) {
      label("A tunnel", 621, 170, 74, cream,'left',610)
      label("through Earth?", 616, 273, 81, yellow,'left',605)
      label("Through the center · released from rest", 626, 394, 31, mint, 'left', 609)
      label("Uniform density and no rotation", 626, 451, 27, cream)
      label("No air in the tunnel", 626, 494, 27, cream)
      star(1155, 99, 14, mint)
      star(1045, 541, 10, yellow)
      const size = 99 - 37 * ease(t / 4)
      drawCat(c, centerX, catY + 4, size, 'idle', t)
      for (let j = 0; j < 3; j++) {
        const y = 180 + (t * 65 + j * 99) % 295
        line(centerX - 10, y, centerX, y + 9, mint, 4)
        line(centerX, y + 9, centerX + 10, y, mint, 4)
      }
      c.restore()
      return
    }
    const speed = Math.abs(state.velocity) * Math.sqrt(9.81 * p.density * rate ** 2 * 6371000) / 1000
    const gravity = Math.abs(state.position) * 9.81 * p.density * rate ** 2
    const titles = ['', "Weaker gravity below", "Fastest at the center", "There and back", "Double the density", damping ? "Less far each time" : "Back and forth"]
    label(titles[i], 608, 91, 56, cream, 'left', 613)
    box(centerX - 129, 577, 258, 46, 23, '#101b43cf')
    label("Elapsed   " + elapsed.toFixed(1) + " min", centerX, 600, 28, cream, 'center')
    label("Entry", centerX - 58, centerY - radius - 16, 23, cream, 'right')
    label("Far side", centerX - 58, centerY + radius + 15, 23, cream, 'right')
    line(centerX - 121, centerY, centerX - 31, centerY, '#fff5dbbb', 2)
    label("Center", centerX - 72, centerY - 21, 22, cream, 'center')
    if (i === 1 || i === 2) {
      box(588, 425, 614, 151, 26, '#101b43ad')
      const dy = radius * state.position
      if (Math.abs(dy) > 12) {
        const x = centerX + 64
        const sign = Math.sign(dy)
        line(x, catY, x, centerY, yellow, 5)
        line(x - 8, centerY - sign * 10, x, centerY, yellow, 5)
        line(x + 8, centerY - sign * 10, x, centerY, yellow, 5)
      }
      label("Gravity", 615, 193, 28, yellow)
      label(gravity.toFixed(2) + ' m/s²', 1180, 193, 39, yellow, 'right')
      box(615, 233, 565, 15, 8, '#bad9ff38')
      box(615, 233, 565 * Math.abs(state.position), 15, 8, yellow)
      label("Speed", 615, 320, 28, mint)
      label(speed.toFixed(2) + ' km/s', 1180, 320, 39, mint, 'right')
      box(615, 360, 565, 15, 8, '#bad9ff38')
      box(615, 360, 565 * Math.abs(state.velocity), 15, 8, mint)
      if (i === 1) {
        label("Halve the distance to the center.", 615, 473, 34, cream, 'left', 578)
        label("Gravity falls by half, too.", 615, 530, 35, yellow)
      } else {
        label("Center at about " + (minutes / 2).toFixed(1) + " min", 615, 470, 35, cream)
        label("Inertia carries Hajimi onward.", 615, 529, 35, mint)
      }
    } else {
      box(591, 143, 638, 455, 28, '#101b43bc')
      if (i === 3) {
        label("One way ≈ " + minutes.toFixed(1) + " min", 627, 208, 46, yellow)
        label("Speed falls to zero on arrival.", 627, 281, 26, cream)
      } else if (i === 4) {
        label("Original density   " + minutes.toFixed(1) + " min", 629, 201, 35, blue)
        label("Double density   " + (minutes / Math.SQRT2).toFixed(1) + " min", 629, 270, 35, yellow)
      } else {
        label("Damping ratio   " + damping.toFixed(2), 628, 204, 41, mint)
        label(damping ? "Drag opposes motion and grows with speed." : "Each trip begins at the same height.", 628, 270, 24, cream, 'left', 564)
      }
      const end = Math.PI * (i === 5 ? 6 : i === 4 ? 1 : 1.25)
      tunnelPlot(phase, end, damping, i === 4)
      label('0', 689, 559, 20, blue, 'center')
      label((end / Math.PI * minutes).toFixed(1) + " min", 1181, 559, 20, blue, 'right')
    }
    for (let j = 6; j > 0; j--) {
      const past = tunnelState(Math.max(0, phase * rate - j * 0.053), damping)
      oval(centerX, centerY - radius * past.position, 7 - j * 0.55, 7 - j * 0.55, '#a2ffef88')
    }
    c.save()
    c.translate(centerX, catY)
    c.rotate(0.16 * state.velocity)
    drawCat(c, 0, 29, 61, 'jump', t)
    c.restore()
    c.restore()
  }
};
