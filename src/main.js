import '@fontsource-variable/dm-sans'
import '@fontsource-variable/manrope'
import '@fontsource/ibm-plex-mono/500.css'
import './style.css'
import {
  createIcons,
  Volume2,
  VolumeX,
  CircleHelp,
  ChevronLeft,
  ChevronRight,
  Users,
  BedDouble,
  Clock3,
  HeartPulse,
  Play,
  Pause,
  RotateCcw,
  SkipForward,
  X,
  ArrowRight,
  ClipboardList,
  Check,
  Share2,
  Columns2,
  Info,
  ArrowUpRight,
} from 'lucide'
import { hospital, sprite } from './art'
import { simulate, resources } from './sim'
import { report } from './report'
const icons = {
  Volume2,
  VolumeX,
  CircleHelp,
  ChevronLeft,
  ChevronRight,
  Users,
  BedDouble,
  Clock3,
  HeartPulse,
  Play,
  Pause,
  RotateCcw,
  SkipForward,
  X,
  ArrowRight,
  ClipboardList,
  Check,
  Share2,
  Columns2,
  Info,
  ArrowUpRight,
}
const $ = (s) => document.querySelector(s),
  icon = (n) => '<i data-lucide="' + n + '"></i>',
  refresh = () => createIcons({ icons })
const btn = (id, name, content = '', cls = '') =>
  `<button id="${id}" class="${cls}" aria-label="${name}" title="${name}">${content || icon(id)}</button>`
const shifts = ['Friday Night', 'Boarding Crisis', 'Flu Season']
const descriptions = [
  'The weekend rush is here. All 12 beds are full and the waiting room is filling up.',
  'Seven patients are waiting for inpatient beds. New arrivals need space in the ER.',
  'A wave of flu patients is coming. Your team needs to keep treatment moving.',
]
const choices = {
  doctor: ['Add a doctor', 'Assess more patients at once.'],
  nurses: ['Add two nurses', 'Care for more patients at once.'],
  beds: ['Free inpatient beds', 'Move two now, then transfer twice as often.'],
}
let params = new URLSearchParams(location.search),
  shift = Number(params.get('shift')) || 0
if (![0, 1, 2].includes(shift)) shift = 0
let seed = Number(params.get('seed')) >>> 0 || 42
let choice = 'doctor',
  minute = 0,
  speed = 1,
  playing = false,
  started = false,
  base,
  run,
  sound = false,
  audio,
  last = 0,
  tick = 0,
  resume = false
const time = (m) => {
  let v = m + 420
  return Math.floor(v / 60) + ':' + String(v % 60).padStart(2, '0') + ' PM'
}
const dialog = $('dialog')
const stats = [
  ['Users', 'Waiting', 'waiting'],
  ['BedDouble', 'Beds in use', 'occupied'],
  ['Clock3', 'Boarding', 'boarding'],
  ['HeartPulse', 'Patients seen', 'treated'],
]
$('#app').innerHTML = `
<header><div class="brand"><img src="./cross.svg" alt="">No Beds</div><span class="tag">ER Simulator</span><div class="spacer"></div>
${btn('help', 'How to play', icon('circle-help') + '<span>How to play</span>')}${btn('audio', 'Turn sound on', icon('volume-x'), 'square')}</header>
<main><section class="game">
<div class="metrics">${stats.map(([i, label, k]) => `<div class="metric"><div class="bubble">${icon(i)}</div><div><small>${label}</small><b id="${k}"></b></div></div>`).join('')}</div>
<div class="stage"><div class="map"><canvas id="ward" aria-label="Your ER. Select a patient or use the patient list."></canvas>
<div class="zone reception">Reception</div><div class="zone waiting">Waiting room</div><div class="zone treatment">Treatment</div><div class="zone station">Nurses’ station</div>
</div></div>
<div class="controls">${btn('pause', 'Play shift', icon('play'), 'square dark')}<strong id="clock">7:00 PM</strong>
<input id="time" type="range" aria-label="Shift time" min="0" max="240" value="0"><span class="end">11:00 PM</span><div class="speeds">${[1, 2, 4].map((v) => `<button data-speed="${v}">${v}×</button>`).join('')}</div></div>
</section><aside></aside></main>
<footer><div><span class="dot"></span>Treatment <span class="dot gold"></span>Boarding</div>${btn('roster', 'Patient list', icon('clipboard-list') + 'Patient list')}<div class="spacer"></div>${btn('shuffle', 'New arrivals', icon('rotate-ccw') + 'New arrivals')}${btn('about', 'About the simulation', icon('info') + 'About the simulation')}</footer>`
const ward = hospital($('#ward'))
const art = Object.fromEntries(Object.keys(choices).map((k) => [k, sprite(k)]))
function beep(hz = 520) {
  if (!sound || !window.AudioContext) return
  audio ??= new AudioContext()
  const a = audio.createOscillator(),
    g = audio.createGain()
  a.frequency.value = hz
  g.gain.value = 0.045
  g.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + 0.16)
  a.connect(g).connect(audio.destination)
  a.start()
  a.stop(audio.currentTime + 0.17)
}
function init() {
  base = simulate(shift, 'baseline', seed)
  run = base
  minute = 0
  started = false
  playing = false
  tick = 0
  window.scrollTo(0, 0)
  panel()
  render()
}
function panel() {
  const done = minute === 240,
    staff = resources(shift)
  $('aside').innerHTML = `
 <div class="row"><span class="eyebrow">SHIFT 0${shift + 1} <em>/ 03</em></span><div class="row arrows">${started ? btn('reset', 'Restart shift', icon('rotate-ccw') + ' Restart') : btn('prev', 'Previous shift', icon('chevron-left'), 'square') + btn('next', 'Next shift', icon('chevron-right'), 'square')}</div></div>
 <h1>${shifts[shift]}</h1>
 ${
   !started
     ? `<p>${descriptions[shift]}</p>
 <div class="resources">${staff.doctors} doctors · ${staff.nurses} nurses · Transfers every ${staff.cadence} min</div>
 <hr><h2>Choose an intervention</h2><p class="sub">Get more patients seen by 11 PM.</p>
 <div class="cards">${Object.entries(choices)
   .map(
     ([k, [title, desc]]) =>
       `<button class="card" data-key="${k}" aria-pressed="${choice === k}"><img alt="" src="${art[k]}"><div><b>${title}</b><small>${desc}</small></div><span class="radio">${icon('check')}</span></button>`,
   )
   .join('')}</div>
 ${btn('start', 'Start shift', icon('play') + 'Start shift', 'primary')}`
     : `<div class="selected"><img src="${art[choice]}" alt="">${choices[choice][0]}</div>
 <div class="row live"><h2>${done ? 'Shift complete' : 'Shift progress'}</h2><span id="state"></span></div>
 <div id="progress"></div>
 ${btn('compare', 'Compare shifts', icon('columns-2') + 'Compare shifts', 'outline')}
 ${done ? btn('results', 'View results', 'View results' + icon('arrow-right'), 'primary') : btn('finish', 'Skip to results', icon('skip-forward') + 'Skip to results', 'primary')}`
 }
 `
  refresh()
}
function start() {
  if (started) return
  run = simulate(shift, choice, seed)
  started = true
  window.scrollTo(0, 0)
  playing = true
  tick = 0
  beep(680)
  panel()
  render()
}
function go(m) {
  const was = minute === 240
  minute = Math.max(0, Math.min(m, 240))
  if (minute === 240) {
    playing = false
    beep(850)
  }
  if (was !== (minute === 240)) panel()
  render()
}
function toggle() {
  if (!started) {
    start()
    return
  }
  if (minute === 240) go(0)
  playing = !playing
  tick = 0
  render()
}
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)')
function draw(t) {
  ward.draw(
    run[minute],
    reduceMotion.matches ? 0 : t,
    playing && !reduceMotion.matches,
    started ? choice : null,
    minute,
  )
}
function render() {
  let f = run[minute],
    b = base[minute]
  $('#shuffle').hidden = started
  for (let [, , k] of stats) $('#' + k).innerHTML = f[k] + (k === 'occupied' ? '<em> / 12</em>' : '')
  $('.waiting').textContent = 'Waiting room' + (f.waiting > 12 ? ' +' + (f.waiting - 12) : '')
  $('#clock').textContent = time(minute)
  $('input').value = minute
  $('input').disabled = !started
  $('input').style.setProperty('--progress', minute / 2.4 + '%')
  $('input').setAttribute('aria-valuetext', time(minute))
  document.getElementById('pause').dataset.ready = String(!started)
  $('#pause').innerHTML = icon(playing ? 'pause' : 'play')
  $('#pause').title = playing ? 'Pause shift' : started ? 'Play shift' : 'Start selected shift'
  $('#pause').setAttribute('aria-label', $('#pause').title)
  document
    .querySelectorAll('[data-speed]')
    .forEach((el) => el.setAttribute('aria-pressed', +el.dataset.speed === speed))
  if (started) {
    $('#state').textContent = minute === 240 ? '11 PM' : playing ? 'Live' : 'Paused'
    $('#progress').innerHTML =
      `<table><thead><tr><th></th><th>Yours</th><th>Original</th></tr></thead><tbody>${[
        ['Seen', 'treated'],
        ['Waiting', 'waiting'],
        ['Boarding', 'boarding'],
        ['Left unseen', 'left'],
        ['Avg. wait', 'avg'],
        ['Longest now', 'longest'],
      ]
        .map(
          ([label, k], i) =>
            `<tr><td>${label}</td>${[f, b].map((a) => `<td>${i === 4 && !a.treated ? '—' : a[k] + (i >= 4 ? 'm' : '')}</td>`).join('')}</tr>`,
        )
        .join(
          '',
        )}</tbody></table><p class="note">${minute === 240 ? insight(f, b) : 'Original uses the same arrivals without your intervention. Select a patient to compare waits.'}</p>`
  }
  draw(performance.now())
  refresh()
}
function insight(f, b) {
  const d = f.treated - b.treated
  const [resource, minutes] = Object.entries(f.blocked).sort((a, b) => b[1] - a[1])[0]
  return `You assessed ${d ? Math.abs(d) + (d > 0 ? ' more' : ' fewer') + ' patients' : 'as many patients as the original shift'}. ${minutes ? `Your ${resource} were at capacity with people waiting for ${minutes} min.` : ''}`
}
function tradeoff() {
  const f = run[240],
    b = base[240]
  const pairs = f.patients
    .map((p, i) => [p, b.patients[i]])
    .filter(([p, q]) => p.seen != null && q.seen != null && p.wait !== q.wait)
  const cost = ([p, q]) =>
    (p.wait > q.wait ? 1000 : 0) + (p.acuity === 'Critical' ? 500 : 0) + Math.abs(p.wait - q.wait)
  const [p, q] = pairs.sort((a, b) => cost(b) - cost(a))[0] || []
  return (
    (p
      ? `<button data-person="${p.id}" class="case">${p.name} · ${priority(p)}<br>Waited ${p.wait} min instead of ${q.wait} min ${icon('arrow-up-right')}</button>`
      : '') +
    `<p class="detail">High priority still waiting: ${f.patients.filter((a) => a.acuity === 'Critical' && a.status === 'Waiting').length}. Time at capacity with a queue can overlap. Doctors ${f.blocked.doctors}m · Nurses ${f.blocked.nurses}m · Beds ${f.blocked.beds}m.</p>`
  )
}
function priority(p) {
  return p.acuity === 'Critical' ? 'High priority' : p.acuity
}
function show(title, body, wide = false) {
  if (!dialog.open) {
    resume = playing
    playing = false
    render()
  }
  dialog.className = wide ? 'wide' : ''
  dialog.innerHTML = `<div class="row"><h2>${title}</h2>${btn('close', 'Close', icon('x'), 'square')}</div>${body}`
  if (!dialog.open) dialog.showModal()
  else $('#close').focus()
  dialog.scrollTop = 0
  refresh()
}
dialog.onclose = () => {
  playing = resume && started && minute < 240
  resume = false
  render()
}
function roster() {
  let people = run[minute].patients
  show(
    'Patient list',
    `<p>${time(minute)} · ${people.length} patients so far. Select a name to see their timeline.</p><div class="list">${[
      ...people,
    ]
      .sort((a, b) => (b.status === 'Waiting') - (a.status === 'Waiting'))
      .map(
        (p) =>
          `<button data-person="${p.id}"><b>${p.name}</b><span>${priority(p)}</span><span>${p.status}</span>${icon('chevron-right')}</button>`,
      )
      .join('')}</div>`,
  )
}
function patient(p) {
  const fromReport = dialog.open && !!$('#link')
  const other = base[minute].patients.find((a) => a.id === p.id)
  show(
    p.name,
    `<p>Patient #${p.id} · ${priority(p)} · Arrived ${time(p.arrival)}</p>
 <table><thead><tr><th>${time(minute)}</th><th>Your ER</th>${started ? '<th>Original</th>' : ''}</tr></thead><tbody>${[
   ['Status', (a) => a.status],
   ['First seen', (a) => (a.seen == null ? '—' : time(a.seen))],
   ['Wait', (a) => a.wait + ' min'],
   ['ER bed', (a) => (a.bed == null ? '—' : a.bed + 1)],
 ]
   .map(
     ([l, fn]) =>
       `<tr><td>${l}</td><td>${fn(p)}</td>${started ? '<td>' + fn(other) + '</td>' : ''}</tr>`,
   )
   .join(
     '',
   )}</tbody></table><p>Wait stops at assessment or departure. For people still waiting, it shows time so far.</p>${fromReport ? btn('returnReport', 'Back to report', 'Back to report', 'outline') : btn('back', 'Patient list', 'Patient list', 'outline')}`,
  )
}
function compare() {
  let playingBoth = false
  show(
    'Same arrivals, two ERs',
    `<p>Select a patient in either ER to compare their wait.</p><div class="twins">${[run, base].map((s, i) => `<div><h3>${i ? 'Original shift' : choices[choice][0]}</h3><canvas></canvas><small>${s[minute].waiting} waiting · ${s[minute].treated} seen · ${s[minute].left} left unseen</small></div>`).join('')}</div><div class="controls twinbar">${btn('playBoth', 'Play comparison', icon('play'), 'square dark')}<strong></strong><input type="range" aria-label="Comparison time" min="0" max="240"><span class="end">11:00 PM</span></div>${btn('continue', 'Return to shift', 'Return to shift', 'outline')}`,
    true,
  )
  const maps = [...document.querySelectorAll('.twins canvas')].map((el) => {
    const h = hospital(el)
    bindMap(el, h)
    return h
  })
  const slider = $('.twinbar input'),
    play = $('#playBoth')
  function sync() {
    slider.value = minute
    slider.style.setProperty('--progress', minute / 2.4 + '%')
    $('.twinbar strong').textContent = time(minute)
    maps.forEach((h, i) => {
      const f = (i ? base : run)[minute]
      h.draw(f, minute * 250, playingBoth, i ? null : choice)
      document.querySelectorAll('.twins small')[i].textContent =
        `${f.waiting} waiting · ${f.treated} seen · ${f.left} left unseen`
    })
    play.innerHTML = icon(playingBoth ? 'pause' : 'play')
    play.setAttribute('aria-label', playingBoth ? 'Pause comparison' : 'Play comparison')
    refresh()
  }
  slider.oninput = () => {
    playingBoth = false
    resume = false
    go(+slider.value)
    sync()
  }
  play.onclick = () => {
    playingBoth = !playingBoth
    resume = false
    if (minute === 240) go(0)
    sync()
  }
  const interval = setInterval(() => {
    if (!dialog.open || !play.isConnected) {
      clearInterval(interval)
      return
    }
    if (playingBoth) {
      go(minute + 1)
      if (minute === 240) playingBoth = false
      sync()
    }
  }, 250 / speed)
  sync()
}
function bindMap(el, h) {
  const hit = (e) => {
    const rect = el.getBoundingClientRect()
    return h.hit(
      ((e.clientX - rect.left) * 600) / rect.width,
      ((e.clientY - rect.top) * 400) / rect.height,
    )
  }
  el.onmousemove = (e) => (el.style.cursor = hit(e) ? 'pointer' : 'default')
  el.onclick = (e) => {
    const p = hit(e)
    if (p) patient(run[minute].patients.find((a) => a.id === p.id))
  }
}
bindMap($('#ward'), ward)
function results() {
  show(
    'Shift report',
    `<p>${shifts[shift]} · ${choices[choice][0]}<br>${insight(run[240], base[240])}</p>${tradeoff()}${report(run[240], base[240])}<div class="row actions">${btn('share', 'Share challenge', icon('share-2') + 'Challenge', 'outline')}${btn('again', 'Try again', 'Try again', 'outline')}${btn('advance', 'Next shift', 'Next shift' + icon('arrow-right'), 'primary')}</div><div id="link"></div>`,
  )
}
const actions = {
  shuffle: () => {
    seed = 1 + Math.floor(Math.random() * 9999999)
    change(0)
  },
  help: () =>
    show(
      'How to play',
      `<h3>1. Take over the ER</h3><p>Get as many people assessed as possible by 11 PM. Keep an eye on long waits and anyone who leaves unseen.</p><h3>2. Fund one change</h3><p>Choose extra staff or faster transfers, then start the shift. Blue blankets mean treatment. Patients under gold blankets are waiting for an inpatient bed.</p><h3>3. Follow the patients</h3><p>Pause, scrub through time, or tap a patient to compare with the unmodified shift. The patient list includes everyone, even when all 12 chairs are full.</p><h3>4. Try another strategy</h3><p>Replay the same arrivals or switch shifts with the arrows. Each hospital has a different bottleneck.</p>${btn('continue', 'Got it', 'Got it', 'primary')}`,
    ),
  about: () =>
    show(
      'About the simulation',
      `<p>This educational game uses synthetic patients. It does not predict hospital performance or give clinical advice.</p><p>A patient needs an ER bed, a doctor for assessment and nursing capacity. Resuscitation cases are excluded. High-priority patients go first, then urgent, then stable. Within each group, the earliest arrival goes first.</p><p>Each nurse covers two active patients or four boarders. Freeing inpatient beds adds two immediate transfers and doubles later transfer opportunities. Staff graphics are illustrative.</p><p>Seen counts new assessments. Average waits include only those first seen on this shift. Patients already in beds at 7 PM are excluded. Longest now measures the current queue.</p><a href="https://github.com/acarva203/no-beds/blob/main/engine.md" target="_blank" rel="noopener">Model assumptions and tests ↗</a>`,
    ),
  audio: () => {
    sound = !sound
    $('#audio').innerHTML = icon(sound ? 'volume-2' : 'volume-x')
    $('#audio').title = 'Turn sound ' + (sound ? 'off' : 'on')
    $('#audio').setAttribute('aria-label', $('#audio').title)
    beep()
    refresh()
  },
  prev: () => change(-1),
  next: () => change(1),
  pause: toggle,
  start,
  reset: init,
  roster,
  back: roster,
  compare,
  results,
  returnReport: results,
  finish: () => {
    go(240)
    results()
  },
  close: () => dialog.close(),
  continue: () => dialog.close(),
  again: () => {
    resume = false
    dialog.close()
    init()
  },
  advance: () => {
    resume = false
    dialog.close()
    change(1)
  },
  share: async () => {
    const url = new URL(location.href)
    url.search = '?shift=' + shift + '&seed=' + seed
    const out = $('#link')
    if (location.protocol === 'file:') {
      out.innerHTML =
        '<p>Offline game · Share this file and append <b>' +
        url.search +
        '</b> to its address to replay these arrivals.</p>'
      return
    }
    out.innerHTML =
      '<p>Challenge a friend with the same arrivals.</p><input type="text" readonly aria-label="Challenge link">'
    out.lastChild.value = url.href
    out.lastChild.select()
    try {
      await navigator.clipboard.writeText(url.href)
      out.firstChild.textContent = 'Challenge link copied.'
    } catch {
      out.firstChild.textContent = 'Copy this challenge link.'
    }
  },
}
function change(d) {
  shift = (shift + d + 3) % 3
  if (location.protocol !== 'file:') history.replaceState(null, '', '?shift=' + shift + '&seed=' + seed)
  init()
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('button')
  if (!b) return
  if (e.detail > 1 && ['finish', 'compare', 'results'].includes(b.id)) return
  if (b.dataset.key) {
    choice = b.dataset.key
    document
      .querySelectorAll('.card')
      .forEach((el) => el.setAttribute('aria-pressed', el.dataset.key === choice))
    beep()
  }
  if (b.dataset.speed) {
    speed = +b.dataset.speed
    render()
  }
  if (b.dataset.person) patient(run[minute].patients.find((a) => a.id === +b.dataset.person))
  actions[b.id]?.()
})
$('input').oninput = (e) => {
  playing = false
  go(+e.target.value)
}
let anim = 0
function loop(now) {
  const dt = Math.min(100, now - last)
  last = now
  if (playing) {
    tick += dt * speed
    if (tick >= 250) {
      tick -= 250
      go(minute + 1)
      if (minute === 240) results()
    }
  }
  if (now - anim > 110 && !dialog.open && !reduceMotion.matches) {
    anim = now
    draw(now)
  }
  requestAnimationFrame(loop)
}
init()
requestAnimationFrame(loop)
