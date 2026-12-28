import { time, patientTimeline } from './timeline.js'
import '@fontsource/jersey-10/latin-400.css'
import { tutorial } from './tutorial.js'
import { darePatient } from './game.js'
import '@fontsource-variable/dm-sans'
import '@fontsource-variable/manrope'
import '@fontsource/ibm-plex-mono/500.css'
import './style.css'
import {
  createIcons,
  Coins,
  Activity,
  ChartNoAxesColumn,
  Volume2,
  VolumeX,
  CircleHelp,
  ChevronLeft,
  ChevronRight,
  Play,
  Pause,
  RotateCcw,
  SkipForward,
  X,
  ArrowRight,
  Share2,
  Columns2,
  Info,
  ArrowUpRight,
} from 'lucide'
import { hospital, sprite } from './art'
import { campaign, rounds } from './sim'
import { report } from './report'
const icons = {
  Coins,
  Activity,
  ChartNoAxesColumn,
  Volume2,
  VolumeX,
  CircleHelp,
  ChevronLeft,
  ChevronRight,
  Play,
  Pause,
  RotateCcw,
  SkipForward,
  X,
  ArrowRight,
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

import {
  names,
  choices,
  keys,
  ranges,
  cost,
  balance,
  today,
  parse,
  query,
  total,
  high,
  stories,
  waitText,
} from './game'
import './v2.css'
import './v3.css'
import './ward.css'
import { challenge, sharePanel } from './challenge'
import { impact, guard, whatIf, alternatives, lab } from './impact'
import reference from './reference.json'
import { outcome } from './sim'
import { portrait } from './art'
let tracked = null,
  target = null,
  undoPlan = null,
  assisted = false
let game = parse(location.search),
  plan = [],
  choice = null,
  minute = 0,
  speed = 1,
  playing = false,
  base,
  run,
  sound = false,
  audio,
  last = 0,
  tick = 0,
  resume = false,
  events,
  rivalRun,
  review = false
let checkpoints = []
let recentPatient = null
let lastReplay = null
const limit = () => plan.length * 48
const deciding = () => minute === limit() && minute < 240
const current = () => Math.max(0, Math.ceil(minute / 48) - 1)
const signed = (n) => (n > 0 ? '+' + n : String(n))
const activeRun = () => (review && rivalRun ? rivalRun : base)
const opponent = () => (review && rivalRun ? 'Friend' : 'Original')
const dialog = $('dialog')
const stats = [
  ['Waiting', 'waiting'],
  ['Beds in use', 'occupied'],
  ['Boarding', 'boarding'],
  ['Patients seen', 'treated'],
]
$('#app').innerHTML = `
<header><div class="brand"><img src="./cross.svg" alt="">No Beds</div><span class="tag">ER simulator</span><nav><button id="classic">Shifts</button><button id="daily">Daily<span> challenge</span></button><button id="sandbox">Sandbox</button><button id="lab">Strategy lab</button></nav><div class="spacer"></div>
${btn('help', 'How to play', icon('circle-help') + '<span>How to play</span>')}${btn('audio', 'Turn sound on', icon('volume-x'), 'square')}</header>
<main><section class="game">
<div class="metrics">${stats.map(([label, k]) => `<div class="metric"><div><small>${label}</small><b id="${k}"></b></div></div>`).join('')}</div>
<div class="stage"><div class="map"><canvas id="ward" aria-label="Your ER. Select a patient or open Patient timelines."></canvas>
<div class="zone reception">Reception</div><div class="zone waiting">Waiting room</div><div class="zone treatment">Treatment</div><div class="zone station">Nurses’ station</div>
</div></div>
<div class="ticker">${icon('activity')}<span id="update"></span><button id="quickRoster" data-action="patient-timelines" aria-haspopup="dialog">Patient timelines ${icon('chevron-right')}</button></div>
<section class="shift-track" data-timeline="shift" aria-label="Shift timeline"><div class="track-heading"><label for="time">Shift timeline</label><button id="jumpChoices">Choose support ↓</button><span id="seek-help"></span><button id="lastReplay" hidden></button><button id="toDecision" hidden></button></div>
<div class="controls"><button id="nextChoice"></button>${btn('pause', 'Play shift', icon('play'), 'square dark')}
<div class="scrubber"><button id="minuteBack" aria-label="Back one minute" title="Back one minute">−1 min</button><button id="clock" aria-haspopup="dialog" title="Choose an exact time">7:00 PM</button><button id="minuteForward" aria-label="Forward one minute" title="Forward one minute">+1 min</button></div><div class="time-scale"><span id="scrub-preview" aria-hidden="true"></span><input id="time" type="range" aria-describedby="seek-help" min="0" max="240" value="0"><div id="ticks"></div></div><div class="speeds">${[1, 2, 4].map((v) => `<button data-speed="${v}">${v}×</button>`).join('')}</div></div>
</section></section><aside></aside></main>
<footer><div><span class="dot"></span>Treatment <span class="dot gold"></span>Boarding</div><div class="spacer"></div>${btn('shuffle', 'New arrivals', icon('rotate-ccw') + 'New arrivals')}${btn('about', 'About the simulation', icon('info') + 'About the simulation')}</footer>`
const ward = hospital($('#ward'))
const art = Object.fromEntries(keys.slice(0, 3).map((k) => [k, sprite(k)]))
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
  recentPatient = null
  lastReplay = null
  plan = []
  checkpoints = []
  tracked = null
  undoPlan = null
  assisted = false
  choice = null
  minute = 0
  playing = false
  tick = 0
  resume = false
  review = false
  rivalRun = null
  events = rounds(game.shift, game.seed, game.config)
  base = campaign(game.shift, [], game.seed, game.config)
  run = base
  target = game.rival
    ? total(base[240]) - total(outcome(game.shift, game.rival, game.seed, game.config))
    : null
  if (location.protocol !== 'file:') history.replaceState(null, '', query(game, game.rival))
  window.scrollTo(0, 0)
  panel()
  render()
}
function route(next) {
  if (dialog.open) dialog.close()
  game = next
  init()
}
const bestKey = () => (game.config.legacy ? 'no-beds-v3-legacy:' : 'no-beds-v3:') + query(game)
function best(score) {
  try {
    const key = bestKey(),
      old = localStorage.getItem(key)
    if (score != null && (old == null || score > Number(old))) localStorage.setItem(key, score)
    const n = localStorage.getItem(key)
    return n === null ? null : Number(n)
  } catch {
    return null
  }
}
function panel() {
  const { shift, mode, rival, seed } = game,
    i = plan.length,
    done = minute === 240,
    stage = events[i],
    funds = balance(plan, seed)
  const isPick = deciding()
  document.querySelectorAll('nav button').forEach((n) => n.setAttribute('aria-pressed', n.id === mode))
  $('#shuffle').hidden = !!i || mode === 'daily' || !!rival
  const identifier = assisted
    ? 'Practice replay'
    : rival
      ? game.practice
        ? 'Practice challenge'
        : 'Friend challenge'
      : mode === 'daily'
        ? 'Daily · ' + String(seed).slice(4, 6) + '/' + String(seed).slice(-2)
        : mode === 'sandbox'
          ? 'Sandbox'
          : 'Shift ' + (shift + 1) + ' of 3'
  const nav = i
    ? btn('reset', 'Restart shift', icon('rotate-ccw') + ' Restart')
    : mode === 'classic' && !rival
      ? btn('prev', 'Previous shift', icon('chevron-left'), 'square') +
        btn('next', 'Next shift', icon('chevron-right'), 'square')
      : btn('exit', 'Standard shifts', 'Exit ' + icon('x'))
  const step = isPick ? i : current()
  const frame = run[minute]
  document.body.classList.toggle('opening', !i)
  document.body.classList.toggle('choosing', isPick)
  $('aside').innerHTML =
    `<div class="row"><span class="eyebrow">${identifier}</span><div class="arrows row">${nav}</div></div>
 <h1>${i && isPick ? stage.title : names[shift]}</h1>
 <div class="steps" aria-label="Round ${step + 1} of 5">${events.map((e, j) => `<span class="${j < step || done ? 'past' : j === step ? 'now' : ''}"></span>`).join('')}</div>
 ${
   isPick
     ? `<p class="brief">${stage.description}</p>
 <div class="resources"><span>${stage.doctors} doctor${stage.doctors === 1 ? '' : 's'}</span><span>${stage.nurses} nurses</span><span>Transfer every ${stage.cadence}m</span></div>
 <div class="compact-status"><span>${frame.waiting} waiting</span><span>${high(frame)} high priority</span><span>${frame.boarding} boarding</span><span>${frame.occupied}/12 beds</span></div>
 <div class="row pick"><h2>Decision ${i + 1} <em>of 5</em></h2><span class="wallet">${icon('coins')}${funds} credit${funds === 1 ? '' : 's'}</span></div>
 ${!i ? btn('tutorial', 'Play tutorial', 'Play the tutorial') : ''}
 <small class="prompt" aria-live="polite">${funds ? 'Choose support for the next 48 minutes.' : 'No credits left. Continue with existing staff.'}</small>
 <div class="cards">${keys
   .map((k) => {
     const [title, desc] = choices[k],
       price = cost(k, i, seed)
     return `<button class="card ${k === 'hold' ? 'hold' : ''}" aria-pressed="${choice === k}" data-key="${k}" ${price > funds ? 'disabled' : ''}>
 ${art[k] ? `<img alt="" src="${art[k]}">` : icon('coins')}
 <div><b>${!funds && k === 'hold' ? 'Keep staffing' : title}</b>${k === 'hold' ? '' : '<small>' + desc + '</small>'}</div><span class="price">${price ? icon('coins') + price : 'Free'}</span></button>`
   })
   .join('')}</div>
 <button class="primary" id="start" ${choice ? '' : 'disabled'}>${icon('play')}${i ? 'Continue shift' : 'Start shift'}</button>`
     : `<div class="row pick"><h2>${done ? 'Shift complete' : 'Round ' + (step + 1) + ' of 5'}</h2><span id="state"></span></div>
 <div id="progress"></div>
 ${btn('compare', 'Compare shifts', icon('columns-2') + 'Compare shifts', 'outline')}
 ${done ? btn('results', 'View results', 'View results' + icon('arrow-right'), 'primary') : btn('finish', 'Jump to checkpoint', icon('skip-forward') + (i === 5 ? 'Skip to results' : minute < limit() - 48 ? 'Return to decision' : 'Next decision'), 'primary')}`
 }
 `
  if (isPick && choice) $('.prompt').textContent = choices[choice][1]
  refresh()
}
function pick(k) {
  if (!deciding() || !keys.includes(k) || cost(k, plan.length, game.seed) > balance(plan, game.seed))
    return
  choice = k
  document.querySelectorAll('.card').forEach((n) => n.setAttribute('aria-pressed', n.dataset.key === k))
  $('#start').disabled = false
  $('.prompt').textContent = choices[k][1]
  if (innerWidth <= 400 && $('#start').getBoundingClientRect().bottom > innerHeight)
    $('aside').scrollIntoView({ block: 'nearest' })
  beep()
}
function start() {
  if (!deciding() || !choice || cost(choice, plan.length, game.seed) > balance(plan, game.seed)) return
  checkpoints[plan.length] = run[limit() + 48]
  plan.push(choice)
  choice = null
  run = campaign(game.shift, plan, game.seed, game.config)
  playing = true
  tick = 0
  beep(650)
  go(minute + 1, true)
  window.scrollTo(0, 0)
}
function go(m, force = false) {
  const before = minute
  minute = Math.max(0, Math.min(m, limit()))
  if (minute === limit()) {
    playing = false
    if (minute === 240) {
      if (!assisted) best(total(base[240]) - total(run[240]))
      if (game.rival && !rivalRun) rivalRun = campaign(game.shift, game.rival, game.seed, game.config)
    }
  }
  if (
    force ||
    before === limit() ||
    minute === limit() ||
    Math.ceil(before / 48) !== Math.ceil(minute / 48)
  )
    panel()
  render()
}
function reach() {
  go(limit())
  beep(820)
  if (minute === 240) results()
  else if (innerWidth > 720 && innerWidth < 981) $('aside').scrollIntoView({ block: 'nearest' })
}
function toggle() {
  if (minute === limit()) {
    if (minute === 240) go(0)
    else return
  }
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
    minute ? plan[current()] : null,
    minute,
  )
}
function render() {
  const f = run[minute],
    b = base[minute],
    slider = $('#time')
  for (let [, k] of stats) $('#' + k).innerHTML = f[k] + (k === 'occupied' ? '<em> / 12</em>' : '')
  $('.waiting').textContent = 'Waiting room' + (f.waiting > 12 ? ' +' + (f.waiting - 12) : '')
  $('#clock').textContent = time(minute)
  const count = high(f)
  const paused = deciding()
  const prior = checkpoints[current()]
  const delta = prior ? total(prior, minute) - total(f, minute) : 0
  const update =
    minute === 0
      ? game.rival
        ? (game.practice ? 'Practice target: ' : 'Beat ') +
          signed(target) +
          ' pts on the same five rounds.'
        : game.mode === 'daily' && best() != null
          ? 'Daily best: ' + signed(best()) + ' points. Can you beat it?'
          : 'High-priority waits cost 4×.'
      : paused
        ? plan.at(-1) === 'hold'
          ? 'Credits saved'
          : 'Last decision · ' + signed(delta) + ' pts vs saving'
        : count
          ? count +
            ' high priority waiting · Longest ' +
            Math.max(
              ...f.patients
                .filter((p) => p.status === 'Waiting' && p.acuity === 'Critical')
                .map((p) => p.wait),
            ) +
            ' min'
          : f.waiting
            ? 'Longest wait now: ' + f.longest + ' min · ' + f.left + ' left unseen'
            : 'No one waiting'
  $('#update').textContent = update
    .replace(/(\d+) min/g, '$1\u00a0min')
    .replace('cost 4×', 'cost\u00a04×')
  $('.ticker').classList.toggle('attention', !!count && !paused)
  slider.max = limit() || 240
  const ticks = $('#ticks')
  if (ticks.dataset.limit !== String(limit())) {
    $('#clock').disabled = !plan.length
    ticks.dataset.limit = limit()
    ticks.innerHTML = [0, 1, 2, 3, 4]
      .map((n) => {
        const m = (Number(slider.max) * n) / 4
        return `<button data-seek="${m}" aria-label="Replay at ${time(m)}" ${!plan.length ? 'disabled' : ''}>${time(m).split(' ')[0]}</button>`
      })
      .join('')
  }
  const reviewing = !playing && minute < limit()
  const canReplay = !reviewing && lastReplay != null && lastReplay < limit() && lastReplay !== minute
  $('#lastReplay').hidden = !canReplay
  if (canReplay) $('#lastReplay').textContent = 'Revisit ' + time(lastReplay)
  $('#scrub-preview').textContent = time(minute)
  $('.time-scale').style.setProperty('--cursor', (minute * 100) / (limit() || 240) + '%')
  $('#seek-help').hidden = reviewing || canReplay
  $('#seek-help').textContent = !plan.length
    ? 'Opens after your first decision'
    : 'Tap or drag to replay'
  $('#toDecision').hidden = !reviewing
  $('#toDecision').textContent =
    limit() === 240 ? 'Jump to 11 PM report' : 'Jump to ' + time(limit()).split(' ')[0] + ' decision'
  $('#minuteBack').disabled = minute === 0
  $('#minuteForward').disabled = minute === limit()
  $('#clock').setAttribute('aria-label', time(minute) + ', choose an exact time')
  slider.value = minute
  slider.disabled = !plan.length
  slider.style.setProperty('--progress', (minute * 100) / (limit() || 240) + '%')
  slider.setAttribute('aria-valuetext', time(minute))
  if (deciding())
    $('#nextChoice').textContent = 'Decision ' + (plan.length + 1) + ' of 5 · Choose support ↓'
  $('#pause').disabled = deciding()
  $('#pause').innerHTML = icon(playing ? 'pause' : 'play')
  $('#pause').title = deciding() ? 'Choose an intervention' : playing ? 'Pause shift' : 'Play shift'
  $('#pause').setAttribute('aria-label', $('#pause').title)
  document
    .querySelectorAll('[data-speed]')
    .forEach((el) => el.setAttribute('aria-pressed', +el.dataset.speed === speed))
  if (!deciding()) {
    const action = plan[current()],
      d = total(b, minute) - total(f, minute)
    $('#state').textContent = minute === 240 ? '11 PM' : playing ? 'Live' : 'Paused'
    $('#progress').innerHTML =
      `<div class="activechoice">${art[action] ? '<img alt="" src="' + art[action] + '">' : icon('coins')}<div><b>${choices[action][0]}</b><small>${events[current()].title} · ${time((current() + 1) * 48)}</small></div></div>
 <div class="row runningpoints"><span>Score if closed now</span><strong>${signed(d)}</strong></div>
 <table><thead><tr><th></th><th>Yours</th><th>Original</th></tr></thead><tbody>${[
   ['Seen', 'treated'],
   ['Waiting', 'waiting'],
   ['High priority waiting', 'high'],
   ['Left unseen', 'left'],
   ['Avg. wait', 'avg'],
 ]
   .map(
     ([label, k]) =>
       `<tr><td>${label}</td>${[f, b].map((a) => `<td>${k === 'high' ? high(a) : k === 'avg' ? (a.treated ? a.avg + 'm' : '—') : a[k]}</td>`).join('')}</tr>`,
   )
   .join('')}</tbody></table>
 <p class="note">${minute === 240 ? insight(f, b) : f.reasons.length ? 'At capacity now: ' + f.reasons.join(' · ') + '.' : 'No current shortage.'} ${minute < 240 ? 'Tap a patient to open their timeline.' : ''}</p>`
  }
  draw(performance.now())
  refresh()
}
function insight(f, b) {
  const d = f.treated - b.treated
  return d === 0
    ? 'Both ERs assessed the same number of patients.'
    : `Your team assessed ${Math.abs(d)} ${d > 0 ? 'more' : 'fewer'} ${Math.abs(d) === 1 ? 'patient' : 'patients'}.`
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
  dialog.innerHTML = `<div class="row"><h2 id="dialog-title">${title}</h2>${btn('close', 'Close', icon('x'), 'square')}</div>${body}`
  dialog.setAttribute('aria-labelledby', 'dialog-title')
  if (!dialog.open) dialog.showModal()
  else $('#close').focus()
  dialog.scrollTop = 0
  refresh()
}
dialog.onclose = () => {
  playing = resume && minute < limit()
  resume = false
  review = false
  render()
  // Native focus restoration can finish after the close event, especially
  // when a replay replaced the control that first opened the dialog.
  requestAnimationFrame(() => {
    if (
      dialog.open ||
      (document.activeElement !== document.body && !dialog.contains(document.activeElement))
    )
      return
    const target = deciding()
      ? $('.card[aria-pressed=true]') || $('.card:not(:disabled)')
      : $('#results') || $('#time')
    target?.focus()
  })
}
function roster(fromComparison = false, filter = '', selected = null) {
  const list = [...run[minute].patients].sort(
    (a, b) =>
      (b.id === recentPatient) - (a.id === recentPatient) ||
      (b.status === 'Waiting') - (a.status === 'Waiting') ||
      (b.acuity === 'Critical') - (a.acuity === 'Critical') ||
      b.wait - a.wait,
  )
  show(
    'Patient timelines',
    `<p>${time(minute)} · ${list.length} patients so far. Choose a patient to compare events.</p>
    ${fromComparison ? btn('toComparison', 'Back to comparison', 'Back to comparison', 'outline') : ''}
    <input id="patient-search" type="search" aria-label="Find a patient" placeholder="Find a patient by name" autocomplete="off">
    <p id="no-match" role="status" hidden>No matching patients at ${time(minute)}.</p>
    <div class="list">${list.map((p) => `<button data-person="${p.id}" aria-label="Open timeline for ${p.name}, ${priority(p)}, ${p.status}"><b>${p.name}${p.id === recentPatient ? '<small>Last viewed</small>' : ''}</b><span>${priority(p)}</span><span>${p.status === 'Waiting' ? p.wait + 'm wait' : p.status}</span>${icon('chevron-right')}</button>`).join('')}</div>`,
  )
  const search = $('#patient-search')
  const buttons = [...dialog.querySelectorAll('.list button')]
  search.oninput = () => {
    const name = search.value.trim().toLowerCase()
    for (const button of buttons)
      button.hidden = !button.querySelector('b').firstChild.textContent.toLowerCase().includes(name)
    $('#no-match').hidden = buttons.some((button) => !button.hidden)
  }
  search.value = filter
  search.oninput()
  if (selected) dialog.querySelector('[data-person="' + selected + '"]')?.focus()
}
function patient(p) {
  recentPatient = p.id
  const fromComparison = dialog.open && !!dialog.querySelector('#playBoth,#toComparison')
  const fromList = dialog.open && !!$('#patient-search')
  const filter = fromList ? $('#patient-search').value : ''
  const fromReport = dialog.open && !!$('#link')
  const other = activeRun()[minute].patients[p.id - 1]
  const block = {}
  for (let m = Math.max(p.arrival, 0); m < minute && run[m].patients[p.id - 1].status === 'Waiting'; m++)
    for (const reason of run[m].reasons) block[reason] = (block[reason] || 0) + 1
  show(
    p.name,
    `<div class="patient-details"><p>Patient #${p.id} · ${priority(p)}</p>
 ${patientTimeline(run, activeRun(), p, minute, opponent())}
 <small class="comparison-key">${review && rivalRun ? 'Friend shows the same arrivals with your friend’s decisions.' : 'Original has the same arrivals without extra staff or faster transfers.'}</small>
 <table><thead><tr><th>${time(minute)}</th><th>Your ER</th><th>${opponent()}</th></tr></thead><tbody>${[
   ['Status', (a) => a.status],
   ['First seen', (a) => (a.seen == null ? '—' : time(a.seen))],
   ['Wait', (a) => a.wait + ' min'],
   ['ER bed', (a) => (a.bed == null ? '—' : a.bed + 1)],
 ]
   .map(([l, fn]) => `<tr><td>${l}</td><td>${fn(p)}</td><td>${fn(other)}</td></tr>`)
   .join('')}</tbody></table>
 ${
   Object.keys(block).length
     ? `<p><b>In your ER</b> · ${Object.entries(block)
         .map(
           ([k, v]) =>
             ({
               beds: 'All beds were full',
               doctors: 'All doctors were busy',
               nurses: 'Nursing coverage was at capacity',
             })[k] +
             ' for ' +
             v +
             ' min',
         )
         .join(
           '. ',
         )} while ${p.name.split(' ')[0]} waited.${Object.keys(block).length > 1 ? ' These times can overlap.' : ''}</p>`
     : ''
 }
 ${minute === 240 ? whatIf(game, plan, run[240], p) : ''}
 <p>Wait ends at assessment or departure. Ongoing waits show time so far.</p></div>
 ${fromReport ? btn('returnReport', 'Back to report', 'Back to report', 'outline') : ''}
 ${fromComparison ? btn('toComparison', 'Back to comparison', 'Back to comparison', 'outline') : ''}
 ${!fromReport ? btn('back', 'Patient timelines', 'Patient timelines', 'outline') : ''}`,
  )
  if (!fromReport) $('#back').onclick = () => roster(fromComparison, filter, fromList ? p.id : null)
}
function compare() {
  let playingBoth = false
  const other = activeRun()
  show(
    'Same arrivals, two ERs',
    `<div class="comparison-tools"><p>${review && rivalRun ? 'Friend shows your friend’s decisions for the same arrivals.' : 'Original uses the same arrivals with no extra support.'} Select a patient on either map or from the list.</p>${btn('compareRoster', 'Patient timelines', 'Patient timelines', 'outline')}</div><div class="twins">${[run, other].map((s, i) => `<div><h3>${i ? opponent() : 'Your shift'}</h3><canvas></canvas><small>${s[minute].waiting} waiting · ${s[minute].treated} seen · ${s[minute].left} left unseen</small></div>`).join('')}</div><label class="track-heading" for="comparison-time">Comparison timeline</label><div class="controls twinbar" data-timeline="comparison">${btn('playBoth', 'Play comparison', icon('play'), 'square dark')}<strong></strong><input type="range" id="comparison-time" min="0" max="240"><span class="end">11:00 PM</span></div>${btn('continue', 'Return to shift', 'Return to shift', 'outline')}`,
    true,
  )
  const maps = [...document.querySelectorAll('.twins canvas')].map((el) => {
    const h = hospital(el)
    bindMap(el, h)
    return h
  })
  const slider = $('.twinbar input'),
    play = $('#playBoth')
  slider.max = limit()
  $('.twinbar .end').textContent = time(limit())
  function sync() {
    slider.value = minute
    slider.style.setProperty('--progress', (minute / limit()) * 100 + '%')
    slider.setAttribute('aria-valuetext', time(minute))
    $('.twinbar strong').textContent = time(minute)
    maps.forEach((h, i) => {
      const f = (i ? other : run)[minute]
      h.draw(
        f,
        minute * 250,
        playingBoth,
        i ? (review ? game.rival[current()] : null) : plan[current()],
        minute,
      )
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
    if (minute === limit()) go(0)
    sync()
  }
  const interval = setInterval(() => {
    if (!dialog.open || !play.isConnected) {
      clearInterval(interval)
      return
    }
    if (playingBoth) {
      go(minute + 1)
      if (minute === limit()) playingBoth = false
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
  const f = run[240],
    b = activeRun()[240],
    score = total(base[240]) - total(f),
    friend = rivalRun ? total(base[240]) - total(rivalRun[240]) : null
  const friendPatient =
    rivalRun && (rivalRun[240].patients[game.focus - 1] || darePatient(rivalRun[240], base[240]))
  tracked ??= friendPatient || darePatient(f, base[240])
  const focus = tracked && f.patients[tracked.id - 1]
  const warned = new Set()
  const notice = guard(f, b, opponent(), warned)
  const showFocus = focus && (friendPatient || review || !warned.has(focus.id))
  const cases = stories(f, b)
  const extraCases = cases.filter(
    ([p]) => !warned.has(p.id) && !(showFocus && p.id === focus.id && Boolean(friendPatient) === review),
  )
  const effects = plan.map((k, i) => {
    if (k === 'hold') return 'No extra support'
    const alternate = [...plan]
    alternate[i] = 'hold'
    const alt = campaign(game.shift, alternate, game.seed, game.config)[240]
    return signed(total(alt) - total(f)) + ' pts vs saving'
  })
  const mixed = (ref) => impact(f, ref).warning
  const warnings = [mixed(base[240]) && 'original', rivalRun && mixed(rivalRun[240]) && 'friend'].filter(
    Boolean,
  )
  const points = assisted
    ? 'Practice replay'
    : rivalRun && score === friend
      ? 'Tie game'
      : warnings.length
        ? 'Trade-offs vs ' + warnings.join(' & ')
        : friend != null
          ? score > friend
            ? 'You won'
            : score === friend
              ? 'Tie game'
              : 'Friend won'
          : score > 0
            ? 'Ahead of baseline'
            : score === 0
              ? 'Level with baseline'
              : 'Below baseline'
  show(
    'Shift report',
    `
 <div class="scoreboard"><div><small>${names[game.shift]} · ${points}</small><strong>${signed(score)} pts</strong></div><div><small>${friend == null ? 'Personal best' : game.practice ? 'Friend · assisted' : 'Friend'}</small><b>${friend == null && best() == null && assisted ? '—' : signed(friend ?? best() ?? score)} pts</b></div></div>
 ${notice}
 ${rivalRun && mixed(review ? base[240] : rivalRun[240]) ? '<button id="otherWarning" class="other-warning">Review trade-offs vs ' + (review ? 'original' : 'friend') + ' →</button>' : ''}
 ${showFocus ? `<button class="tracked" data-source="${friendPatient ? 'friend' : 'original'}" data-person="${focus.id}"><img width="32" height="40" src="${portrait(focus.id)}" alt=""><span><b>${friendPatient ? 'Friend’s challenge' : 'Follow'} · ${focus.name}</b><small>You · ${waitText(focus)}<br>${friendPatient ? 'Friend' : 'Original'} · ${waitText(friendPatient || base[240].patients[focus.id - 1])}</small></span>${icon('arrow-up-right')}</button>` : ''}
 ${rivalRun ? '<small class="duel">' + (score === friend ? 'Tie game' : signed(score - friend) + ' points vs friend') + ' · Scores use the original ER as zero.</small>' : ''}
 ${assisted ? '<small class="practice">Assisted replay · Personal best unchanged. Shared as practice.</small>' : ''}
 ${undoPlan ? btn('undo', 'Restore previous decisions', 'Undo last change', 'outline') : ''}
 <div class="row actions">${btn('share', 'Share challenge', icon('share-2') + 'Challenge', 'outline')}${btn('again', 'Try again', 'Try again', 'outline')}${btn('advance', 'Next shift', 'Next shift' + icon('arrow-right'), 'primary')}</div><div id="link"></div>
 ${rivalRun ? `<button class="outline" id="switchCompare">Compare with ${review ? 'original shift' : 'friend'}</button>` : ''}
 <div class="report-grid"><div class="report-side"><h3>Patient impact</h3><p>${insight(f, b)} ${cases.length ? 'Select a name for the patient timeline.' : 'Both ERs had the same assessment times.'}</p>
 ${extraCases.map(([p, q]) => `<button data-person="${p.id}" class="case ${p.seen != null && (q.seen == null || p.wait < q.wait) ? 'helped' : 'delayed'}"><img width="37" height="46" src="${portrait(p.id)}" alt=""><div><b>${p.name} · ${priority(p)}</b><small>${waitText(p)} vs ${waitText(q).toLowerCase()}</small></div>${icon('arrow-up-right')}</button>`).join('')}
 ${report(f, b).replace('Baseline', opponent())}
 <small class="footnote">Average waits include pre-shift time for those assessed during the shift. They exclude anyone still waiting or gone unseen.</small></div><div class="report-side">
 <h3>Replay a decision</h3><p>Each score compares your choice with saving instead. Other decisions stay fixed. Retrying a round starts a practice replay.</p>
 <div class="decisions">${plan.map((k, i) => `<button data-retry="${i}"><span>${time(i * 48)} · ${events[i].title}<small>${effects[i]}</small><small>You: ${choices[k][0]}${game.rival ? ' · Friend: ' + choices[game.rival[i]][0] : ''}</small></span>${icon('rotate-ccw')}</button>`).join('')}</div>
 ${btn('reviewMaps', 'Watch both shifts', icon('columns-2') + 'Watch both shifts', 'outline')}
 ${btn('strategy', 'Test alternatives', icon('chart-no-axes-column') + 'Test other strategies', 'outline')}</div></div>
 <p class="detail">Score relative to the original ER. Each minute of waiting during the shift costs 4 points for high priority, 2 for urgent or 1 for stable. Unseen patients add 30 weighted minutes at close. People who leave unseen count as waiting until 11 PM for scoring and add 90 points. Their timelines show when they actually left.</p>
 <small class="footnote">Fictional patients · Educational model · Scores do not establish clinical safety.</small>`,
  )
  dialog.classList.add('report')
}
function strategy() {
  const f = run[240],
    b = base[240]
  const patientCell = (frame) => {
    if (!tracked) return ''
    const p = frame.patients[tracked.id - 1]
    return (
      '<b class="wait-cell">' +
      (p.seen === null ? (p.status === 'Left' ? 'Left' : 'Unseen') : p.wait + 'm') +
      '</b>'
    )
  }
  const alts = alternatives(game, plan).sort((a, b) => total(a.frame) - total(b.frame))
  show(
    'Test other strategies',
    `<p>Change just one decision. Same patients, same later choices. Every option fits the original budget. Points are relative to the original ER.</p>${tracked ? ' Follow ' + tracked.name + '’s time to assessment.' : ''}<div class="swaplist ${tracked ? 'tracking' : ''}">
 <div><b>Round · Change</b><b>Points</b><b>High*</b><b>Left</b>${tracked ? '<b>' + tracked.name.split(' ')[0] + '</b>' : ''}</div>
 <div><b>Your plan</b><b>${signed(total(b) - total(f))}</b><b>${high(f)}</b><b>${f.left}</b>${patientCell(f)}</div>
 ${alts.map(({ i, k, frame }) => `<button data-swap="${i}-${k}"><span>${i + 1} · ${choices[k][0]}</span><b>${signed(total(b) - total(frame))}</b><b>${high(frame)}</b><b>${frame.left}</b>${patientCell(frame)}</button>`).join('')}</div><p>*High priority still waiting at close. Left counts all departures before assessment. Tap an option to replay its report.</p>${btn('returnReport', 'Back to report', 'Back to report', 'outline')}`,
  )
}
function replacePlan(next) {
  lastReplay = null
  const old = { plan, assisted }
  plan = next
  undoPlan = old
  assisted = true
  checkpoints = plan.map(
    (_, i) => campaign(game.shift, plan.slice(0, i), game.seed, game.config)[(i + 1) * 48],
  )
  run = campaign(game.shift, plan, game.seed, game.config)
  panel()
  render()
  results()
}
function researchLab(i) {
  show('Strategy lab', lab(i))
}
function sandbox() {
  const stage = events[0]
  show(
    'Sandbox',
    `<p>Change conditions at handoff and replay the same arrival sequence when staffing or transfer times change. Changing the arrival gap creates a different patient stream.</p>
 ${Object.entries(ranges)
   .map(
     ([k, [min, max, label]]) =>
       `<label class="setting">${label}<output>${stage[k] ?? 7}</output><input type="range" id="set-${k}" min="${min}" max="${max}" value="${stage[k] ?? 7}"></label>`,
   )
   .join('')}
 <label class="fixed"><input type="checkbox" id="fixed" ${game.config.fixed ? 'checked' : ''}> Hold staffing events fixed</label>
 <p class="fixed-note">Use the same relief doctor (+1) and nursing shortage (−1) each time. Otherwise, starting staff can change these events.</p>
 ${btn('apply', 'Apply settings', 'Apply settings', 'primary')}
 <details class="reference"><summary>Try a data-informed preset</summary>
 <p>How many people were seen in under 15 minutes? The denominator matters. We tuned a single Flu Season preset to one statistic from the 2022 US emergency department survey.</p>
 <table><thead><tr><th>Group counted</th><th>US survey</th><th>Game</th></tr></thead><tbody><tr><td>Known waits / assessed</td><td>${reference.target.toFixed(1)}%</td><td>${reference.holdout.toFixed(1)}%</td></tr><tr><td>All eligible visits</td><td>40.6%</td><td>${(reference.all ?? 40.45).toFixed(1)}%</td></tr></tbody></table>
 <p>On 1,024 separate simulations, ${reference.fast.toLocaleString('en-US')} of ${reference.seen.toLocaleString('en-US')} assessed arrivals met that time. Counting the ${reference.waiting.toLocaleString('en-US')} still waiting and ${reference.left.toLocaleString('en-US')} who left reduces the share. We included arrivals in the first three hours and observed them through 11 PM.</p>
 <p>The survey includes blank and inapplicable times in its overall rate. The groups differ. Matching one statistic does not validate these staffing decisions.</p>
 <p><a href="https://www.cdc.gov/nchs/data/nhamcs/web_tables/2022-nhamcs-ed-web-tables.pdf" target="_blank" rel="noopener">CDC Table 3 ↗</a> · <a href="https://github.com/acarva203/no-beds/blob/main/RESEARCH.md" target="_blank" rel="noopener">Method ↗</a></p>
 ${btn('reference', 'Play reference shift', 'Play reference shift', 'outline')}</details>`,
  )
  for (const el of document.querySelectorAll('.setting input')) {
    el.oninput = () => {
      el.previousElementSibling.textContent = el.value
      el.style.setProperty('--progress', ((el.value - el.min) / (el.max - el.min)) * 100 + '%')
    }
    el.oninput()
  }
}
let pending
function confirmChange(fn) {
  if (!plan.length || minute === 240) {
    fn()
    return
  }
  pending = fn
  show(
    'Leave this shift?',
    `<p>Your current decisions will be lost.</p><div class="row actions">${btn('continue', 'Keep playing', 'Keep playing', 'outline')}${btn('leave', 'Leave shift', 'Leave shift', 'primary')}</div>`,
  )
}
function change(d) {
  route({
    ...game,
    config: Object.fromEntries(Object.entries(game.config).filter(([k]) => k !== 'legacy')),
    shift: (game.shift + d + 3) % 3,
    rival: null,
    practice: false,
    mode: game.mode === 'sandbox' ? 'sandbox' : 'classic',
  })
}
function openPractice() {
  const fresh = !plan.length && !choice && !game.rival && game.mode === 'classic'
  const shift = names[game.shift]
  const label = fresh ? 'Start ' + shift : 'Return to ' + shift
  const note = fresh ? 'Your shift starts with 7 credits. Choose support before the clock runs.' : ''
  tutorial(show, art, { label, note })
}
const actions = {
  clock: () => {
    const buttons = Array.from(
      { length: limit() + 1 },
      (_, m) =>
        `<button data-minute="${m}" tabindex="${m === minute ? 0 : -1}" aria-current="${m === minute ? 'time' : 'false'}">${time(m).split(' ')[0]}</button>`,
    )
    show(
      'Choose a time',
      `<p>Shift timeline · 7 PM to ${time(limit())}</p><small class="key-help">Use the arrow keys to move and Enter to select.</small><div class="minute-grid">${buttons.join('')}</div>`,
    )
    // One tab stop for up to four hours of five-column minute buttons.
    const grid = $('.minute-grid')
    grid.onkeydown = (event) => {
      const m = Number(event.target.dataset.minute)
      const target = {
        ArrowLeft: m - 1,
        ArrowRight: m + 1,
        ArrowUp: m - 5,
        ArrowDown: m + 5,
        Home: 0,
        End: limit(),
      }[event.key]
      if (typeof target !== 'number') return
      event.preventDefault()
      const next = grid.children[Math.max(0, Math.min(limit(), target))]
      grid.querySelector('[tabindex="0"]').tabIndex = -1
      next.tabIndex = 0
      next.focus()
    }
    const current = $('.minute-grid [aria-current=time]')
    current.focus({ preventScroll: true })
    current.scrollIntoView({ block: 'center' })
  },
  nextChoice: () => actions.jumpChoices(),
  jumpChoices: () => {
    $('aside').scrollIntoView({ block: 'start' })
    $('.card')?.focus({ preventScroll: true })
  },
  lab: () => researchLab(game.shift),
  strategy,
  undo: () => {
    if (undoPlan) {
      const prev = undoPlan
      replacePlan(prev.plan)
      assisted = prev.assisted
      undoPlan = null
      panel()
      render()
      results()
    }
  },
  reference: () =>
    route({
      ...game,
      seed: 1756,
      shift: reference.shift,
      config: reference.config,
      mode: 'sandbox',
      rival: null,
    }),
  classic: () => confirmChange(() => route(parse('?shift=' + game.shift + '&seed=42'))),
  exit: () => route(parse('')),
  daily: () => confirmChange(() => route(parse('?daily=' + today()))),
  sandbox: () => confirmChange(sandbox),
  apply: () =>
    route({
      ...game,
      config: {
        ...Object.fromEntries(Object.keys(ranges).map((k) => [k, +$('#set-' + k).value])),
        ...($('#fixed').checked ? { fixed: true } : {}),
      },
      mode: 'sandbox',
      rival: null,
    }),
  leave: () => {
    const fn = pending
    pending = null
    fn()
  },
  shuffle: () => route({ ...game, seed: Math.floor(Math.random() * 999999) + 1, rival: null }),
  tutorial: openPractice,
  learn: openPractice,
  help: () =>
    show(
      'How to play',
      `${btn('learn', 'Play tutorial', 'Play a practice round', 'outline')}<h3>1. Run the ER until 11 PM</h3><p>Make five decisions, each lasting 48 minutes. Aim to reduce waiting time, especially for high-priority patients. Your opponent is the same ER with no extra support.</p><h3>2. Spend seven credits</h3><p>One service costs a single credit each round. Others cost two. Save credits to handle later disruptions. Extra staff leave at the next decision.</p><h3>3. Read the room</h3><p>Gold blankets mark patients awaiting transfer. Red markers flag high-priority people waiting. Open Patient timelines or tap someone in the ER to see when they arrived and received care. Drag the Shift timeline to replay a minute or use the arrow keys.</p><h3>4. Challenge a friend</h3><p>Each minute waiting costs 4, 2 or 1 point by priority. Unseen patients add 30 weighted minutes at close. Anyone who leaves unseen counts as waiting until 11 PM for scoring and adds 90 points. You earn the difference from the original shift. The daily scenario changes at midnight UTC. Replaying a decision or using a scored suggestion marks the result as practice. Only full runs save a personal best on this device. Challenges use the honor system.</p>${btn('continue', 'Got it', 'Got it', 'primary')}`,
    ),
  about: () =>
    show(
      'About the simulation',
      `<p>Educational game with fictional patients and illustrative staffing. It has no clinical validation. No real patient data is used.</p><p>Each assessment needs a bed, nursing capacity and a doctor. Priority comes first, then arrival time. Resuscitation cases and deterioration are excluded. Nurses can cover two active patients or four boarders. Existing care continues when staffing falls.</p><p>Average waits include pre-shift time, only for people first seen during this shift. Points count waiting within the shift. A transfer boost opens up to two inpatient places immediately and doubles the transfer rate for one round.</p><a href="https://github.com/acarva203/no-beds/blob/main/engine.md" target="_blank" rel="noopener">Model and tests ↗</a>`,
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
  reset: () => confirmChange(() => route(game)),
  quickRoster: () => roster(),
  compareRoster: () => roster(true),
  toComparison: () => {
    compare()
    $('#compareRoster').focus()
  },
  compare,
  results,
  returnReport: results,
  reviewMaps: compare,
  otherWarning: () => actions.switchCompare(),
  switchCompare: () => {
    review = !review
    results()
  },
  lastReplay: () => {
    seek(lastReplay)
    $('#time').focus({ preventScroll: true })
  },
  minuteBack: () => seek(minute - 1),
  minuteForward: () => seek(minute + 1),
  toDecision: () => {
    reach()
    if (!deciding()) return
    if (innerWidth <= 720) $('#nextChoice').focus()
    else ($('.card[aria-pressed=true]') || $('.card:not(:disabled)'))?.focus()
  },
  finish: reach,
  close: () => dialog.close(),
  continue: () => dialog.close(),
  again: () => route(game),
  advance: () => change(1),
  share: () =>
    sharePanel(
      challenge(game, plan, run[240], base[240], assisted, tracked?.id),
      $('#ward'),
      $('#link'),
    ),
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('button')
  if (!b || b.disabled) return
  if (e.detail > 1 && ['finish', 'compare', 'results', 'start'].includes(b.id)) return
  if (b.dataset.minute !== undefined) {
    resume = false
    dialog.close()
    seek(Number(b.dataset.minute))
    return
  }
  if (b.dataset.seek !== undefined) seek(Number(b.dataset.seek))
  if (b.dataset.key) pick(b.dataset.key)
  if (b.dataset.lab != null) researchLab(+b.dataset.lab)
  if (b.dataset.swap) {
    const [i, k] = b.dataset.swap.split('-')
    const alt = plan.slice()
    alt[+i] = k
    if (minute === 240 && keys.includes(k) && balance(alt, game.seed) >= 0) replacePlan(alt)
  }
  if (b.dataset.speed) {
    speed = +b.dataset.speed
    render()
  }
  const previousReview = review
  if (b.dataset.source) review = b.dataset.source === 'friend'
  if (b.dataset.person) patient(run[minute].patients.find((a) => a.id === +b.dataset.person))
  review = previousReview
  if (b.dataset.retry != null) {
    lastReplay = null
    undoPlan = null
    assisted = true
    checkpoints = checkpoints.slice(0, +b.dataset.retry)
    plan = plan.slice(0, +b.dataset.retry)
    choice = null
    playing = resume = review = false
    rivalRun = null
    run = campaign(game.shift, plan, game.seed, game.config)
    dialog.close()
    go(limit(), true)
  }
  actions[b.id]?.()
})
function revealReplay() {
  if (innerWidth <= 720 && minute < limit() && $('.ticker').getBoundingClientRect().top < 0)
    $('.game').scrollIntoView({ block: 'end', behavior: 'instant' })
}
function seek(target, reveal = true) {
  if (target < limit()) lastReplay = target
  playing = false
  go(target)
  if (reveal) revealReplay()
}
$('#time').oninput = (e) => seek(+e.target.value, false)
$('#time').onchange = revealReplay
let anim = 0
function loop(now) {
  const dt = Math.min(100, now - last)
  last = now
  if (playing) {
    tick += dt * speed
    if (tick >= 250) {
      tick -= 250
      if (minute + 1 >= limit()) reach()
      else go(minute + 1)
    }
  }
  if (now - anim > 110 && !dialog.open && !reduceMotion.matches) {
    anim = now
    draw(now)
  }
  requestAnimationFrame(loop)
}
const openTutorial = new URLSearchParams(location.search).has('tutorial')
init()
if (openTutorial) {
  dialog.addEventListener('close', () => $('.card:not(:disabled)')?.focus(), { once: true })
  actions.tutorial()
}
requestAnimationFrame(loop)
