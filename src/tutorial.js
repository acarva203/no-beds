import { patientTimeline, time } from './timeline.js'
import { practice } from './practice.js'
import { choices, cost, keys, waitText } from './game.js'
import { hospital, portrait } from './art.js'
import './tutorial.css'

// Practice uses its own clock and plans, even when opened inside a friend challenge.
export function tutorial(show, art, { label, note }) {
  const { original, first, mina, timing, flow } = practice()
  const name = mina.name.split(' ')[0]
  const open = original[0]
  const get = (s) => document.querySelector('.lesson ' + s)
  const on = (s, fn) => {
    get(s).onclick = fn
  }
  const next = (text, id = 'lesson-next') => `<button class="primary" id="${id}">${text}</button>`
  function lesson(step, title, body, back) {
    show(
      title,
      `<div class="lesson">
 <div class="lesson-step">Practice · ${step} of 6 <span>Boarding Crisis</span></div>
 <div class="lesson-track" aria-hidden="true">${Array.from({ length: 6 }, (_, i) => `<i class="${i < step ? 'filled' : ''}"></i>`).join('')}</div>
 ${body}
 <div class="lesson-nav">${back ? '<button id="lesson-back">← Back</button>' : '<small>Progress in your game is safe.</small>'}<button id="continue">Skip tutorial</button></div></div>`,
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
    const run = first(k)
    lesson(
      3,
      'Replay the shift',
      `
 <p><b>${choices[k][0]}</b> · Watch the waiting room, then rewind the shift timeline to see what changed.</p>
 <div class="lesson-map"><canvas width="600" height="400" aria-label="Practice emergency room"></canvas>
 <div><b id="l-time"></b><b id="l-wait"></b><b id="l-seen"></b></div></div>
 <label class="track-heading" for="practice-time">Shift timeline</label><input class="lesson-slider" id="practice-time" data-timeline="shift" type="range" aria-describedby="practice-seek" min="0" max="48" value="0">
 <div class="lesson-controls"><button class="outline" id="l-pause">Pause</button>${next('Next decision')}</div>
 <small id="practice-seek">Drag the timeline or use the arrow keys to replay a minute. Next decision skips to 7:48 PM.</small>`,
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
      get('#l-time').textContent = time(t)
      slider.setAttribute('aria-valuetext', time(t))
      slider.style.setProperty('--progress', (t / 48) * 100 + '%')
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
      compare(k)
    })
    paint()
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) stop()
    else play()
  }
  function compare(k) {
    const f = first(k)[48],
      b = original[48],
      beds = first('beds')[48]
    const correct = Math.sign(f.treated - b.treated) + 1
    const unchanged = flow('hold'),
      boosted = flow('beds')
    const reason = {
      doctor: 'An extra doctor still needed an open bed.',
      nurses: 'More nursing coverage couldn’t open a bed.',
      hold: 'You saved all seven credits.',
      beds: 'Moving people upstairs made room for more visits.',
    }
    lesson(
      4,
      'Did your move help?',
      `
    <p>7:48 PM · <b>${choices[k][0]}</b>. The original ER had the same arrivals and spent no credits.</p>
    <table><thead><tr><th>After 48 min</th><th>Original</th><th>You</th></tr></thead><tbody>${[
      ['Seen', 'treated'],
      ['Waiting', 'waiting'],
      ['Boarding', 'boarding'],
    ]
      .map(([label, key]) => `<tr><td>${label}</td><td>${b[key]}</td><td>${f[key]}</td></tr>`)
      .join('')}</tbody></table>
    <p><b>Which ER saw more people?</b></p>
    <div class="lesson-answers">${['Original', 'Same number', 'Mine'].map((label, i) => `<button data-answer="${i}" aria-pressed="false">${label}</button>`).join('')}</div>
    <div class="lesson-hint" role="status">Look at the Seen row.</div><div class="lesson-action"></div>`,
      () => choose(k),
    )
    for (let i = 0; i < 3; i++)
      on('[data-answer="' + i + '"]', () => {
        const ok = i === correct
        for (const el of get('.lesson-answers').children)
          el.setAttribute('aria-pressed', Number(el.dataset.answer) === i)
        get('.lesson-hint').innerHTML = ok
          ? `<b>${correct === 1 ? 'Right, both saw ' + b.treated + '.' : 'Yes, ' + (f.treated - b.treated) + ' more patients.'}</b> ${reason[k]}`
          : `Your ER saw ${f.treated}. The original saw ${b.treated}. Try again.`
        get('.lesson-action').innerHTML = ok
          ? `<div class="lesson-flow"><b>What opened a bed?</b>
      <div>Original · ${unchanged.discharged} discharges, ${unchanged.transferred} transfers</div>
      <div>Free beds · ${boosted.discharged} discharges, ${boosted.transferred} transfers</div></div>
      <p>${k === 'beds' ? 'The original ER still had all ' + unchanged.boarding + ' people waiting for transfers.' : 'All ' + unchanged.boarding + ' people waiting for transfers stayed in your ER. Freeing beds instead would have let the team see ' + beds.treated + ' people.'}</p>
      ${next(k === 'beds' ? 'See the 11 PM report' : 'Follow the free beds plan')}`
          : ''
        if (ok) on('#lesson-next', () => report(k))
      })
  }
  function report(k) {
    const one = timing(1)
    lesson(
      5,
      'Who’s still waiting?',
      `
    <p>${k === 'beds' ? 'We kept your first move.' : 'Now follow the other plan.'} Free beds in round 1, then save credits in rounds 2–5.</p>
    <div class="lesson-score"><strong>+${one.score} pts</strong><span>${one.seen} seen vs ${original[240].treated} in the original ER</span></div>
    <p>A positive score means lower weighted waiting penalties overall. Each minute costs 4 points for high priority, 2 for urgent and 1 for stable.</p>
    <details><summary>How do unseen patients affect the score?</summary><p>Anyone unseen at closing adds 30 extra minutes at their priority rate. People who leave unseen still count as waiting until closing and add another 90 penalty points.</p></details>
    <button class="lesson-person" id="l-mina" aria-label="Open patient timeline for ${mina.name}" aria-controls="practice-events" aria-expanded="false"><img src="${portrait(mina.id)}" alt=""><span><b>${mina.name} · High priority</b><small>Open patient timeline</small></span></button>
    <div id="practice-events" class="lesson-action" aria-live="polite"></div>`,
      () => compare(k),
    )
    on('#l-mina', () => {
      if (get('#l-mina').getAttribute('aria-expanded') === 'true') {
        get('#l-mina').setAttribute('aria-expanded', 'false')
        get('#l-mina').setAttribute('aria-label', 'Open patient timeline for ' + mina.name)
        get('#l-mina small').textContent = 'Open patient timeline'
        get('.lesson-action').replaceChildren()
        return
      }
      get('#l-mina').setAttribute('aria-expanded', 'true')
      get('#l-mina').setAttribute('aria-label', 'Close patient timeline for ' + mina.name)
      get('#l-mina small').innerHTML =
        `Free beds · ${waitText(one.patient)}<br>Original · ${waitText(mina)}`
      get('.lesson-action').innerHTML =
        patientTimeline(first('beds'), original, mina, 240, 'Original', 'Free beds') +
        `<p>The score went up, but ${name} was still waiting at closing. During a shift, tap a person on the map or open <b>Patient timelines</b>.</p>` +
        next('Try different timing')
      get('.history').scrollIntoView({ block: 'nearest' })
      on('#lesson-next', () => experiment(k))
    })
  }
  function experiment(k) {
    const one = timing(1)
    lesson(
      6,
      `Can you help ${name}?`,
      `
    <p>Free beds <b>once</b> and save in every other round. Try to get ${name} seen in under ${mina.wait} minutes.</p>
    <div class="lesson-answers rounds">${[1, 2, 3, 4, 5].map((i) => `<button data-round="${i}" aria-label="Round ${i}" aria-pressed="false">${i}</button>`).join('')}</div>
    <div class="lesson-person"><img src="${portrait(mina.id)}" alt=""><span><b>${mina.name}</b><small></small></span></div>
    <div class="lesson-action"></div>
    <div class="lesson-hint" role="status"></div>
    <div class="lesson-finish"></div>`,
      () => report(k),
    )
    function change(i) {
      const alt = timing(i)
      for (const b of get('.rounds').children)
        b.setAttribute('aria-pressed', Number(b.dataset.round) === i)
      get('.lesson-person small').textContent = waitText(alt.patient) + ' · +' + alt.score + ' pts'
      get('.lesson-finish').innerHTML = ''
      get('#continue').style.display = ''
      get('.lesson-action').innerHTML = ''
      const hint = get('.lesson-hint')
      if (!alt.success) {
        hint.textContent =
          i === 1
            ? `Round 1 left ${name} waiting. Tap another round.`
            : `${name} was still waiting at closing. Try moving the boost earlier or later.`
        return
      }
      const higher = one.score > alt.score ? 1 : i
      const questions = [
        ['wait', `Which plan got ${name} seen sooner?`, i],
        ['points', 'Which plan scored higher?', higher],
      ]
      get('.lesson-action').innerHTML =
        `<div class="lesson-flow">Round 1 · Unseen · +${one.score} pts<br>Round ${i} · Seen in ${alt.patient.wait}m · +${alt.score} pts</div>` +
        questions
          .map(
            ([key, text]) =>
              `<fieldset class="lesson-question"><legend>${text}</legend><div class="lesson-answers">${[1, i].map((r) => `<button data-${key}="${r}" aria-pressed="false">Round ${r}</button>`).join('')}</div></fieldset>`,
          )
          .join('')
      hint.textContent = 'Check both the wait and the score before you finish.'
      const answers = {}
      for (const [key, , right] of questions)
        for (const r of [1, i])
          on('[data-' + key + '="' + r + '"]', () => {
            answers[key] = r
            for (const n of [1, i])
              get('[data-' + key + '="' + n + '"]').setAttribute('aria-pressed', n === r)
            const complete = questions.every(([field, , answer]) => answers[field] === answer)
            get('.lesson-finish').innerHTML = ''
            get('#continue').style.display = ''
            if (!complete) {
              hint.textContent =
                r !== right
                  ? key === 'wait'
                    ? 'Unseen means there was no assessment by closing. Check the wait again.'
                    : 'Compare the two point totals. The larger number wins on score.'
                  : 'Right. Check the other question too.'
              return
            }
            hint.innerHTML = `<b>You got it.</b> Round ${i} helped ${name} get seen ${mina.wait - alt.patient.wait} minutes sooner than in the original ER. Round ${higher} scored higher across the whole ER.`
            get('.lesson-finish').innerHTML =
              `${note ? '<small>' + note + '</small>' : ''}<button id="l-done" class="primary">${label}</button>`
            get('#continue').style.display = 'none'
            on('#l-done', () => document.querySelector('dialog').close())
            get('#l-done').scrollIntoView({ block: 'nearest', behavior: 'instant' })
          })
    }
    for (let i = 1; i <= 5; i++) on('[data-round="' + i + '"]', () => change(i))
    change(1)
  }
  inspect()
}
