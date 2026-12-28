let c
const ink = '#263c50',
  white = '#fffefa',
  blue = '#338ac1',
  teal = '#26ada9',
  red = '#f3534b',
  edge = '#526a80'
function r(x, y, w, h, color) {
  c.fillStyle = color
  c.fillRect(Math.round(x), Math.round(y), w, h)
}
function box(x, y, w, h, color, b = ink) {
  r(x, y, w, h, b)
  r(x + 1, y + 1, w - 2, h - 2, color)
}
function shadow(x, y, w) {
  r(x - w / 2, y - 2, w, 4, '#20374e30')
  r(x - w / 2 + 3, y - 3, w - 6, 6, '#20374e19')
}
function plus(x, y, a, color) {
  r(x - a, y - 3 * a, a * 2, a * 6, color)
  r(x - 3 * a, y - a, a * 6, a * 2, color)
}
function label(text, x, y, size = 7, color = ink) {
  c.font = 'bold ' + size + 'px monospace'
  c.textAlign = 'center'
  c.fillStyle = color
  c.fillText(text, x, y)
}
function tree(x, y, s = 1) {
  c.save()
  c.translate(x, y)
  c.scale(s, s)
  shadow(3, 0, 43)
  box(-4, -20, 9, 21, '#99604b')
  r(-2, -13, 2, 11, '#ce9161')
  for (const [dx, dy, w, h] of [
    [-21, -32, 43, 22],
    [-15, -40, 31, 34],
    [-9, -46, 20, 43],
    [-24, -24, 48, 8],
  ]) {
    r(dx - 1, dy - 1, w + 2, h + 2, '#315d51')
  }
  for (const [dx, dy, w, h] of [
    [-21, -32, 43, 22],
    [-15, -40, 31, 34],
    [-9, -46, 20, 43],
    [-24, -24, 48, 8],
  ])
    r(dx, dy, w, h, '#378060')
  for (const [a, b] of [
    [-12, -23],
    [0, -31],
    [9, -24],
    [-2, -17],
  ]) {
    r(a - 7, b - 6, 15, 12, '#51a862')
    r(a - 4, b - 10, 10, 18, '#51a862')
    r(a - 6, b - 6, 7, 6, '#83c955')
    r(a - 3, b - 9, 6, 5, '#a4d96b')
  }
  c.restore()
}
function plant(x, y) {
  shadow(x, y, 17)
  box(x - 6, y - 10, 12, 11, '#e38958')
  r(x - 4, y - 8, 3, 7, '#ffb779')
  box(x - 7, y - 11, 14, 4, '#ffc384')
  for (let i = -1; i <= 1; i++) {
    box(x - 3 + i * 4, y - 21 + Math.abs(i) * 5, 6, 12, '#368563', '#286357')
    r(x - 2 + i * 4, y - 20 + Math.abs(i) * 5, 3, 7, '#7ac764')
  }
}
function person(x, y, id, role = '', sit = false, step = 0) {
  let skin = ['#ffc18c', '#9f5e42', '#f9aa7b', '#d78653', '#ffcb95'][id % 5],
    hair = ['#653c36', '#2d2938', '#c26e38', '#50312c', '#f7bc52', '#794137'][id % 6],
    shirt =
      role === 'doctor'
        ? white
        : role === 'nurse'
          ? teal
          : ['#e86756', '#6c85d7', '#f7bb50', '#9b76d0', '#4cb4a1', '#f1829f', '#3898c9'][id % 7]
  c.save()
  c.translate(Math.round(x), Math.round(y))
  shadow(0, 0, 17)
  for (let j of [-1, 1]) {
    box(j * 3 - 2, -8, 5, 8 + step * j, '#374e6a')
    r(j * 3 - 1, -2 + step * j, 3, 1, white)
  }
  if (sit) c.translate(0, 4)
  box(-6, -15, 12, 10, shirt)
  r(-4, -13, 2, 6, '#ffffff56')
  for (let j of [-1, 1]) {
    box(j * 6 - 2, -14, 4, 8, shirt)
    r(j * 6 - 1, -9, 2, 2, skin)
  }
  if (role) {
    r(-1, -14, 3, 6, role === 'doctor' ? blue : '#136469')
    r(3, -11, 2, 2, role === 'doctor' ? red : white)
  }
  box(-7, -26, 14, 13, hair)
  r(-5, -23, 11, 9, skin)
  r(-6, -20, 2, 4, skin)
  r(-5, -25, 11, 4, hair)
  r(-4, -27, 8, 3, ink)
  r(-4, -26, 8, 3, hair)
  r(-5, -23, 3, 5, hair)
  r(-4, -25, 6, 1, '#ffffff35')
  if (id % 3 === 0) {
    r(3, -22, 3, 4, hair)
    r(-7, -21, 2, 7, hair)
  }
  r(-2, -19, 1, 2, ink)
  r(4, -19, 1, 2, ink)
  r(0, -15, 2, 1, '#ac6053')
  if (role === 'nurse') {
    box(-6, -28, 13, 7, white)
    plus(0, -25, 1, red)
  }
  c.restore()
}
function bed(x, y, p) {
  shadow(x + 2, y + 1, 34)
  for (let j of [-12, 9]) box(x + j, y - 4, 4, 6, edge)
  box(x - 14, y - 37, 28, 35, '#9ebccd')
  box(x - 13, y - 34, 26, 28, white, edge)
  box(x - 10, y - 32, 20, 11, '#eaf3f7', '#bbccd3')
  if (p) {
    person(x, y - 6, p.id)
  }
  box(x - 13, y - 19, 26, 14, p?.status === 'Boarding' ? '#f4b756' : '#7fc9ee', edge)
  r(x - 12, y - 18, 24, 3, p?.status === 'Boarding' ? '#ffe198' : '#bceafb')
  r(x + 9, y - 15, 2, 9, '#243b541e')
  box(x - 14, y - 9, 28, 8, '#c4d9e3')
  r(x - 13, y - 8, 26, 2, white)
  r(x - 6, y - 6, 12, 2, '#8cabbf')
}
function computer(x, y) {
  box(x - 4, y - 6, 9, 7, '#7196aa')
  box(x - 10, y - 17, 21, 14, '#28485c')
  r(x - 8, y - 15, 17, 9, '#5cc5e0')
  r(x - 7, y - 14, 6, 7, '#c8fbf6')
  r(x + 1, y - 13, 6, 1, white)
  r(x + 1, y - 10, 4, 1, white)
  box(x - 9, y, 19, 4, '#dbe6ec')
}
function desk(x, y, w) {
  r(x + 3, y + 3, w, 7, '#1e344322')
  box(x, y - 9, w, 17, '#7ab7c7')
  r(x + 2, y + 4, w - 4, 2, '#548ca2')
  for (let i = 15; i < w; i += 20) r(x + i, y - 6, 1, 10, '#5193a9')
  box(x - 1, y - 15, w + 2, 12, '#ffdc9a')
  r(x, y - 6, w, 2, '#d29965')
  r(x, y - 14, w, 2, '#fff3c7')
  for (let i = x + 19; i < x + w - 8; i += 44) computer(i, y - 11)
}
function wall(x, y, w) {
  r(x + 3, y + 4, w, 5, '#1e34432a')
  box(x, y - 30, w, 31, '#d5e6ed', edge)
  r(x + 1, y - 9, w - 2, 9, '#85c7d0')
  r(x + 1, y - 11, w - 2, 2, '#4195ab')
  r(x + 1, y - 2, w - 2, 2, '#64879b')
  box(x - 1, y - 34, w + 2, 7, '#f9fdff', edge)
}
function divider(x, y, h) {
  r(x + 3, y + 4, 6, h, '#233c4f1f')
  box(x - 3, y, 7, h, '#91bcca', edge)
  box(x - 3, y, 7, h - 11, white, edge)
}
function ambulance(x, y, flash) {
  c.save()
  c.translate(x, y)
  shadow(0, 0, 94)
  box(-45, -39, 63, 36, white)
  box(16, -31, 20, 28, white)
  box(32, -21, 14, 18, white)
  r(16, -28, 5, 24, white)
  r(31, -19, 7, 14, white)
  box(21, -29, 13, 12, '#58b2d1')
  r(23, -28, 3, 9, '#b9efff')
  r(-44, -16, 62, 6, red)
  r(18, -14, 26, 4, red)
  r(-44, -8, 88, 4, '#b8d0de')
  plus(-30, -27, 3, red)
  box(-15, -33, 26, 13, '#4197be')
  r(-13, -31, 22, 3, '#89d9f5')
  r(-3, -32, 2, 11, ink)
  box(-43, -41, 58, 4, '#d7e7ee')
  box(20, -36, 10, 6, flash ? '#ff9185' : red)
  box(-41, -43, 9, 6, flash ? red : '#ff9489')
  box(39, -19, 7, 5, '#ffe064')
  for (let j of [-28, 28]) {
    r(j - 7, -7, 14, 9, ink)
    r(j - 5, -10, 10, 15, ink)
    box(j - 4, -7, 8, 9, '#bfd6de')
    r(j - 2, -5, 4, 5, edge)
  }
  c.restore()
}
function background() {
  r(0, 0, 600, 400, '#92cc83')
  for (let i = 0; i < 900; i++) {
    let x = (i * 13417) % 599,
      y = (i * i * 13) % 359
    r(x, y, 3, 2, i % 2 ? '#7eba70' : '#abda82')
  }
  r(0, 308, 600, 46, '#c4d3d6')
  for (let i = 0; i < 600; i += 24) r(i, 308, 1, 48, '#a8bec2')
  r(0, 349, 600, 51, '#667989')
  r(0, 349, 600, 3, white)
  r(0, 352, 600, 3, edge)
  for (let i = 0; i < 600; i += 42) r(i, 386, 25, 3, '#f7dc97')
  for (let i = 356; i < 400; i += 9) r(113, i, 65, 5, '#e6ecee')
  for (let i = 0; i < 18; i++) tree(i * 39, 39 + (i % 4) * 4, 1.25)
  for (let x of [8, 590]) for (let y = 68; y < 325; y += 42) tree(x, y, 1.3)
  r(39, 43, 536, 288, '#1f495538')
  box(30, 32, 540, 292, edge)
  r(36, 50, 528, 266, '#ecf4f5')
  for (let x = 36; x < 564; x += 16)
    for (let y = 54; y < 316; y += 16) {
      r(x, y, 15, 15, (x + y) % 32 ? '#dcebee' : '#e2eff1')
    }
  wall(32, 60, 536)
  for (let x = 44; x < 548; x += 58) {
    box(x, 32, 37, 19, '#81d3e7', edge)
    r(x + 2, 34, 33, 3, '#53a8ca')
    r(x + 17, 33, 2, 17, white)
    r(x + 4, 37, 3, 12, '#c6f9ff')
  }
  divider(33, 32, 287)
  divider(566, 32, 287)
  divider(222, 31, 112)
  divider(222, 198, 121)
  // reception
  desk(67, 113, 124)
  plant(48, 111)
  plant(207, 111)
  wall(35, 155, 184)
  for (let x of [48, 183]) {
    box(x, 127, 21, 22, white)
    plus(x + 10, 138, 2, red)
  }
  for (let y of [202, 241, 280])
    for (let j = 0; j < 4; j++) {
      let x = 65 + j * 37 + (j > 1 ? 13 : 0)
      shadow(x, y, 26)
      box(x - 12, y - 22, 24, 19, '#498ab3')
      box(x - 12, y - 10, 24, 9, '#67afd6')
      r(x - 10, y - 9, 20, 2, '#a4dcf2')
      r(x - 10, y - 3, 3, 5, edge)
      r(x + 7, y - 3, 3, 5, edge)
    }
  // ward
  for (let y of [109, 213])
    for (let j = 0; j < 6; j++) {
      let x = 256 + j * 55
      if (y === 213) wall(x - 27, 164, 55)
      if (j) divider(x - 27, y - 56, 52)
      box(x + 14, y - 40, 11, 10, ink)
      r(x + 16, y - 35, 7, 1, '#5cfb9f')
      r(x + 19, y - 38, 1, 6, '#5cfb9f')
      r(x + 18, y - 30, 2, 25, edge)
      r(x + 15, y - 6, 8, 2, edge)
      r(x - 22, y - 38, 2, 32, edge)
      r(x - 24, y - 38, 8, 2, edge)
      box(x - 20, y - 36, 6, 10, '#abe5f0', edge)
    }
  wall(268, 262, 251)
  desk(318, 292, 149)
  for (let x of [244, 536]) plant(x, 282)
  for (let x of [492]) {
    box(x, 257, 21, 32, '#86c7d7')
    r(x + 2, 259, 17, 16, '#285974')
    for (let k = 0; k < 3; k++) r(x + 4 + 5 * k, 262, 3, 9, k % 2 ? red : '#ffce72')
    r(x + 4, 279, 13, 4, ink)
  }
  wall(32, 321, 71)
  wall(188, 321, 380)
  for (let x of [65, 228, 292, 489, 536]) {
    box(x - 20, 294, 41, 19, '#75bddc', edge)
    r(x - 18, 296, 37, 3, '#5295b9')
    r(x, 295, 2, 17, white)
    r(x - 13, 300, 3, 11, '#bbf0ff')
  }
  for (let x of [102, 172]) box(x, 296, 16, 29, '#71c1df')
  box(96, 286, 99, 17, red)
  label('EMERGENCY', 146, 298, 10, white)
  for (let x of [18, 578, 66, 508]) tree(x, 343, x === 66 ? 0.79 : 1.05)
  for (let x of [100, 202, 239, 455]) {
    box(x, 332, 5, 12, '#ffb644')
    r(x + 1, 336, 3, 2, white)
  }
}
export function sprite(type) {
  let a = document.createElement('canvas')
  a.width = 48
  a.height = 44
  c = a.getContext('2d')
  if (type === 'beds') {
    bed(22, 41)
    plus(36, 12, 3, red)
  } else if (type === 'doctor') {
    c.scale(1.4, 1.4)
    person(16, 29, 5, 'doctor')
  } else {
    person(14, 36, 8, 'nurse')
    person(32, 41, 1, 'nurse')
  }
  return a.toDataURL()
}
export function hospital(canvas) {
  let bg = document.createElement('canvas')
  bg.width = canvas.width = 600
  bg.height = canvas.height = 400
  c = bg.getContext('2d')
  background()
  let hits = []
  function draw(frame, t, active, choice, minute = 0) {
    c = canvas.getContext('2d')
    c.drawImage(bg, 0, 0)
    hits = []
    const phase = minute % 60
    const van =
      phase < 25 || !t
        ? 304
        : phase < 38
          ? 304 + Math.pow((phase - 25) / 13, 2) * 370
          : phase < 45
            ? -60
            : 304 - Math.pow((60 - phase) / 15, 2) * 364
    // The grounds darken; treatment rooms stay lit.
    const night = Math.min(1, minute / 175)
    c.save()
    c.globalAlpha = 0.1 + 0.55 * night
    const shade = '#142354'
    r(0, 0, 600, 26, shade)
    r(0, 26, 30, 295, shade)
    r(570, 26, 30, 295, shade)
    r(0, 321, 600, 79, shade)
    c.globalAlpha = 0.08 + night * 0.24
    for (let x of [65, 228, 292, 338, 390, 443, 489, 536]) r(x - 16, 296, 32, 14, '#ffe7a4')
    c.globalAlpha = 1
    function glow(x, y, radius, color) {
      const g = c.createRadialGradient(x, y, 0, x, y, radius)
      g.addColorStop(0, color)
      g.addColorStop(1, 'transparent')
      c.fillStyle = g
      c.fillRect(x - radius, y - radius, radius * 2, radius * 2)
    }
    for (const x of [87, 475]) {
      r(x - 2, 311, 4, 32, ink)
      r(x - 4, 338, 8, 5, ink)
      box(x - 6, 304, 12, 12, '#ffda7d')
      r(x - 4, 307, 8, 6, '#fffce1')
      r(x - 7, 303, 14, 3, ink)
      r(x - 4, 301, 8, 2, ink)
      c.globalAlpha = 0.25 + night * 0.65
      glow(x, 310, 24, '#fff4ab')
      glow(x, 346, 42, '#ffde82aa')
      c.globalAlpha = 1
    }
    glow(146, 326, 32, '#ff8d5940')
    ambulance(Math.round(van), 380, t % 1000 < 500)
    if (t % 1000 < 500) glow(van + 24, 346, 15, '#ff6448ac')
    else glow(van - 37, 340, 14, '#ff532caa')
    c.restore()
    let i = 0
    const waiting = frame.patients
      .filter((p) => p.status === 'Waiting')
      .sort(
        (a, b) =>
          Number(b.acuity === 'Critical') - Number(a.acuity === 'Critical') || a.arrival - b.arrival,
      )
    for (let p of [...frame.patients.filter((p) => p.bed != null), ...waiting]) {
      let x, y
      if (p.bed != null) {
        x = 256 + (p.bed % 6) * 55
        y = 109 + Math.floor(p.bed / 6) * 104
        bed(x, y, p)
      } else if (p.status === 'Waiting' && i < 12) {
        x = 65 + (i % 4) * 37 + (i % 4 > 1 ? 13 : 0)
        y = 202 + 39 * Math.floor(i / 4)
        person(x, y, p.id, '', true)
        if (p.acuity === 'Critical') {
          box(x + 5, y - 31, 11, 12, '#e73635', '#942e38')
          r(x + 10, y - 29, 2, 5, white)
          r(x + 10, y - 23, 2, 2, white)
        }
        i++
      } else continue
      hits.push({ x, y, p })
    }
    for (let j = 0; j < 12; j++)
      if (!frame.patients.some((p) => p.bed === j))
        bed(256 + (j % 6) * 55, 109 + Math.floor(j / 6) * 104)
    person(89, 101, 1, 'nurse')
    person(164, 100, 3, 'doctor')
    desk(67, 113, 124)
    for (let [x, y, id, role] of [
      [345, 285, 7, 'nurse'],
      [437, 285, 2, 'nurse'],
      [492, 127, 9, 'nurse'],
      [250, 128, 2, 'doctor'],
      [376, 228, 5, 'nurse'],
    ]) {
      const dx = active ? Math.sin(t / 1700 + id) * (x === 376 || x === 492 ? 34 : 5) : 0
      person(x + dx, y, id, role, false, active ? Math.sign(Math.sin(t / 160 + id)) : 0)
    }
    if (frame.boarding > 4 || choice === 'nurses') person(207, 181, 4, 'nurse')
    if (choice === 'nurses' || choice === 'doctor')
      person(414, 127, 2, choice === 'nurses' ? 'nurse' : 'doctor')
    if (choice === 'nurses') person(287, 224, 3, 'nurse')
    desk(318, 292, 149)
    wall(314, 321, 157)
    for (let x of [338, 390, 443]) {
      box(x - 18, 294, 37, 18, '#69acd2', edge)
      r(x - 17, 295, 35, 2, '#a0dbef')
      r(x, 295, 2, 16, white)
      r(x - 12, 296, 3, 14, '#a5e5f4')
    }
  }
  return {
    draw,
    hit(x, y) {
      return hits.find((h) => Math.abs(x - h.x) < 16 && y > h.y - 34 && y < h.y + 4)?.p
    },
  }
}
export function portrait(id) {
  const face = document.createElement('canvas')
  face.width = 22
  face.height = 28
  c = face.getContext('2d')
  person(11, 28, id)
  return face.toDataURL()
}
