import { campaign } from './sim.js'
import { choices, cost, keys, total, waitText } from './game.js'
import { hospital, portrait } from './art.js'
import './tutorial.css'

// Practice uses its own clock and plans, even when opened inside a friend challenge.
export function tutorial(show, art) {
  const original = campaign(1, [], 21)
  const open = original[0]
  const get = (s) => document.querySelector('.lesson ' + s)
  const on = (s, fn) => {
    get(s).onclick = fn
  }
  const next = (text, id = 'lesson-next') => `<button class="primary" id="${id}">${text} →</button>`
  function lesson(step, title, body, back) {
    show(
      title,
      `<div class="lesson">
 <div class="lesson-step">Practice · ${step} of 6 <span>Boarding Crisis</span></div>
 <div class="lesson-track" aria-hidden="true">${Array.from({ length: 6 }, (_, i) => `<i class="${i < step ? 'filled' : ''}"></i>`).join('')}</div>
 ${body}
 <div class="lesson-nav">${back ? '<button id="lesson-back">← Back</button>' : '<small>Progress in your game is safe.</small>'}<button id="continue">${step === 6 ? 'Return to shift' : 'Skip tutorial'}</button></div></div>`,
    )
    if (back) on('#lesson-back', back)
    const heading = document.querySelector('#dialog-title')
    heading.tabIndex = -1
    heading.focus({ preventScroll: true })
  }
  function inspect() {
    const people = open.patients.filter((p) => p.bed != null).sort((a, b) => a.bed - b.bed)
    lesson(
      1,
      'Where’s the holdup?',
      `
 <p>Your job is to cut waits in the emergency room (ER). <b>${open.waiting} people are waiting</b> to see a doctor. All 12 beds are taken.</p>
 <div class="lesson-map"><div class="lesson-beds">${people.map((p) => `<button data-bed="${p.bed}" aria-label="Bed ${p.bed + 1}, ${p.status === 'Boarding' ? 'gold' : 'blue'} blanket" aria-pressed="false"><canvas width="44" height="50"></canvas>${p.bed + 1}</button>`).join('')}</div></div>
 <p><b>Tap a gold blanket.</b> Find someone who’s ready to move upstairs to a hospital room.</p>
 <div class="lesson-hint" role="status">Blue means treatment is still underway.</div>
 <div class="lesson-action"></div>`,
    )
    const ward = document.createElement('canvas')
    hospital(ward).draw(open, 0, false, null)
    for (const p of people) {
      const el = get('[data-bed="' + p.bed + '"]')
      el.firstElementChild
        .getContext('2d')
        .drawImage(ward, 234 + (p.bed % 6) * 55, 66 + Math.floor(p.bed / 6) * 104, 44, 50, 0, 0, 44, 50)
      el.onclick = () => {
        get('[data-bed][aria-pressed=true]')?.setAttribute('aria-pressed', 'false')
        el.setAttribute('aria-pressed', 'true')
        const gold = p.status === 'Boarding'
        get('.lesson-hint').innerHTML = gold
          ? `<b>${p.name} is boarding.</b> That means waiting for a room upstairs while still using an ER bed. There are ${open.boarding} people like this.`
          : `<b>${p.name} is still in treatment.</b> Look for a gold blanket instead.`
        get('.lesson-action').innerHTML = gold ? next('Choose your first move') : ''
        if (gold) on('#lesson-next', () => choose())
      }
    }
  }
  function choose(selected) {
    const descriptions = {
      doctor: 'See one more person at a time.',
      nurses: 'Care for four more patients at once.',
      beds: 'Move two people upstairs and speed up transfers.',
      hold: 'Keep your credits for a later round.',
    }
    lesson(
      2,
      'Spend or save?',
      `
 <p>You get <b>7 credits for 5 rounds</b>. Each boost lasts 48 minutes. Prices change each round.</p>
 <div class="lesson-wallet"><b>Round 1 / 5</b><span>7 credits</span></div>
 <div class="lesson-options">${keys.map((k) => `<button data-lesson="${k}" aria-pressed="false">${art[k] ? `<img src="${art[k]}" alt="">` : '<i data-lucide="coins"></i>'}<span>${choices[k][0]}<small>${descriptions[k]}</small></span><b>${cost(k, 0, 21) || 'Free'}</b></button>`).join('')}</div>
 <div class="lesson-hint" role="status">Pick a move to preview its cost. You can change your mind.</div>
 ${next('Start shift')}`,
      inspect,
    )
    const start = get('#lesson-next')
    start.disabled = true
    function pick(k) {
      selected = k
      for (const b of document.querySelectorAll('[data-lesson]'))
        b.setAttribute('aria-pressed', b.dataset.lesson === k)
      const price = cost(k, 0, 21)
      get('.lesson-wallet span').textContent = `7 − ${price} = ${7 - price} left`
      get('.lesson-hint').textContent =
        `You’ll have ${7 - price} credits for the next four rounds. What do you think will happen to the line?`
      start.disabled = false
    }
    for (const k of keys) on('[data-lesson=' + k + ']', () => pick(k))
    if (selected) pick(selected)
    start.onclick = () => watch(selected)
  }
  function watch(k) {
    const run = campaign(1, [k], 21)
    lesson(
      3,
      'Watch the line',
      `
 <p><b>${choices[k][0]}</b> · Watch how many people get seen. New arrivals can keep the line long.</p>
 <div class="lesson-map"><canvas width="600" height="400" aria-label="Practice emergency room"></canvas>
 <div><b id="l-time"></b><b id="l-wait"></b><b id="l-seen"></b></div></div>
 <input class="lesson-slider" type="range" aria-label="Minutes into practice" min="0" max="48" value="0">
 <div class="lesson-controls"><button class="outline" id="l-pause">Pause</button>${next('Next decision')}</div>
 <small>Drag the clock to rewind. Next decision jumps to the end of the round.</small>`,
      () => choose(k),
    )
    const canvas = get('canvas'),
      ward = hospital(canvas),
      slider = get('input'),
      pause = get('#l-pause')
    let t = 0,
      timer
    function paint() {
      const f = run[t]
      slider.value = t
      ward.draw(f, t * 100, false, k, t)
      get('#l-time').textContent = '7:' + String(t).padStart(2, '0') + ' PM'
      get('#l-wait').textContent = f.waiting + ' waiting'
      get('#l-seen').textContent = f.treated + ' seen'
    }
    function stop() {
      clearInterval(timer)
      timer = null
      pause.textContent = t === 48 ? 'Replay' : 'Play'
    }
    function play() {
      if (t === 48) t = 0
      pause.textContent = 'Pause'
      timer = setInterval(() => {
        if (!canvas.isConnected || !canvas.closest('dialog').open) return stop()
        t++
        paint()
        if (t === 48) stop()
      }, 125)
    }
    pause.onclick = () => (timer ? stop() : play())
    slider.oninput = () => {
      t = Number(slider.value)
      stop()
      paint()
    }
    on('#lesson-next', () => {
      stop()
      compare(k, run)
    })
    paint()
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) stop()
    else play()
  }
  function compare(k, run) {
    const f = run[48],
      b = original[48]
    const reason = {
      doctor: 'The extra doctor needed a free bed to start another visit.',
      nurses: 'The nurses could care for more people, but there was nowhere to put them.',
      hold: 'You kept all seven credits. Some beds still opened as people moved upstairs.',
      beds: 'Moving two people upstairs immediately opened ER beds. Faster transfers kept beds opening.',
    }
    lesson(
      4,
      'Did your move help?',
      `
 <p>7:48 PM · ${choices[k][0]}. Compare with the <b>original ER</b> where the same people arrived and nobody spent credits.</p>
 <table><thead><tr><th>After 48 min</th><th>Original</th><th>You</th></tr></thead><tbody>${[
   ['Seen', 'treated'],
   ['Waiting', 'waiting'],
   ['Boarding', 'boarding'],
 ]
   .map(([label, key]) => `<tr><td>${label}</td><td>${b[key]}</td><td>${f[key]}</td></tr>`)
   .join('')}</tbody></table>
 <p><b>Which ER saw more people?</b></p>
 <div class="lesson-answers">${['Original', 'Same number', 'Mine'].map((label, i) => `<button data-answer="${i}">${label}</button>`).join('')}</div>
 <div class="lesson-hint" role="status">Look at the Seen row.</div><div class="lesson-action"></div>`,
      () => choose(k),
    )
    const correct = Math.sign(f.treated - b.treated) + 1
    for (let i = 0; i < 3; i++)
      on('[data-answer="' + i + '"]', () => {
        const ok = i === correct
        get('.lesson-hint').innerHTML = ok
          ? `<b>${k === 'beds' ? 'Yes, 3 more patients.' : 'Right, both saw 4.'}</b> ${reason[k]}`
          : `Your ER saw ${f.treated}. The original saw ${b.treated}. Try again.`
        get('.lesson-action').innerHTML = ok
          ? next(k === 'beds' ? 'Skip to the 11 PM report' : 'Try freeing inpatient beds')
          : ''
        if (ok) on('#lesson-next', () => (k === 'beds' ? report(run) : choose('beds')))
      })
  }
  function report(run) {
    const f = run[240],
      base = original[240]
    const p = f.patients.find(
      (p) => p.name === 'Mina Adams' && p.seen === null && base.patients[p.id - 1].seen !== null,
    )
    lesson(
      5,
      'Who’s still waiting?',
      `
 <p>For this example, we saved credits in rounds 2–5 after freeing beds in round 1.</p>
 <div class="lesson-score"><strong>+${total(base) - total(f)} pts</strong><span>${f.treated} seen vs ${base.treated} in the original ER</span></div>
 <p>Positive points mean less waiting overall after penalties. Each minute costs 4 points for high priority, 2 for urgent and 1 for stable. Leaving unseen costs extra.</p>
 <button class="lesson-person" id="l-mina"><img src="${portrait(p.id)}" alt=""><span><b>${p.name} · High priority</b><small>Tap to compare her wait →</small></span></button>
 <div class="lesson-action" aria-live="polite"></div>`,
      () => compare('beds', run),
    )
    on('#l-mina', () => {
      get('#l-mina small').innerHTML =
        `You · ${waitText(p)}<br>Original · ${waitText(base.patients[p.id - 1])}`
      get('.lesson-action').innerHTML =
        '<p>Your score went up, but Mina never saw a doctor before closing. Could changing the timing help her?</p>' +
        next('Try different timing')
      on('#lesson-next', () => timing(run, p.id))
    })
  }
  function timing(run, id) {
    lesson(
      6,
      'Can you help Mina?',
      `
 <p>Free beds <b>once</b> and save in every other round. Try a different round to get Mina seen in under 18 minutes.</p>
 <div class="lesson-answers rounds">${[1, 2, 3, 4, 5].map((i) => `<button data-round="${i}" aria-label="Round ${i}" aria-pressed="false">${i}</button>`).join('')}</div>
 <div class="lesson-person"><img src="${portrait(id)}" alt=""><span><b>Mina Adams</b><small></small></span></div>
 <div class="lesson-hint" role="status"></div>
 <div class="lesson-action"></div>`,
      () => report(run),
    )
    function change(i) {
      const plan = Array(5).fill('hold')
      plan[i - 1] = 'beds'
      const f = campaign(1, plan, 21)[240],
        p = f.patients[id - 1],
        success = p.seen !== null && p.wait < 18
      for (const b of document.querySelectorAll('[data-round]'))
        b.setAttribute('aria-pressed', Number(b.dataset.round) === i)
      get('.lesson-person small').textContent =
        waitText(p) + ' · +' + (total(original[240]) - total(f)) + ' pts'
      get('.lesson-hint').innerHTML = success
        ? `<b>You did it.</b> Mina waited ${18 - p.wait} fewer minutes than in the original ER. Your score is lower than round 1’s +2406. Timing changes who benefits.`
        : i === 1
          ? 'Round 1 left Mina waiting. Tap another round.'
          : 'Mina was still waiting at closing. Try round 2 or 5.'
      get('.lesson-action').innerHTML = success
        ? '<p><b>Ready for your shift?</b> Check what’s full, pick support, then press Start shift. Tap patients to see who your choices helped.</p><button id="l-done" class="primary">Back to my game</button>'
        : ''
      get('#continue').style.display = success ? 'none' : ''
      if (success) on('#l-done', () => document.querySelector('dialog').close())
    }
    for (let i = 1; i <= 5; i++) on('[data-round="' + i + '"]', () => change(i))
    change(1)
  }
  inspect()
}
