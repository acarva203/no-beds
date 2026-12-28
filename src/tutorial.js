import { campaign } from './sim.js'
import { choices, cost, keys, total, waitText } from './game.js'
import { hospital, portrait } from './art.js'
import './tutorial.css'

// Keep the example independent of the live shift, including challenges and best scores.
export function tutorial(show, art) {
  const original = campaign(1, [], 21)
  const open = original[0]
  const lesson = (step, title, body) => {
    show(
      title,
      `<div class="lesson"><div class="lesson-step">Tutorial · ${step} / 3 <span>Boarding Crisis</span></div>${body}</div>`,
    )
    const heading = document.querySelector('#dialog-title')
    heading.tabIndex = -1
    heading.focus({ preventScroll: true })
  }
  function choose() {
    lesson(
      1,
      'Find the bottleneck',
      `
 <p>Run the ER from 7 to 11 PM. You have <b>7 credits for 5 decisions</b>. Your goal is to cut waits, especially for high-priority patients.</p>
 <div class="lesson-map"><canvas width="336" height="169" aria-label="All twelve beds occupied, seven patients boarding"></canvas>
 <div><b>${open.waiting} waiting</b><b>${open.occupied}/12 beds full</b><b>${open.boarding} boarding</b></div></div>
 <p>Gold blankets mean <b>boarding</b>. These patients are waiting for a bed upstairs. They still occupy an ER bed.</p>
 <h3>What would you try for 48 minutes?</h3>
 <div class="lesson-options">${keys.map((k) => `<button data-lesson="${k}">${art[k] ? `<img src="${art[k]}" alt="">` : '<i data-lucide="coins"></i>'}<span>${choices[k][0]}<small>${choices[k][1]}</small></span><b>${cost(k, 0, 21) || 'Free'}</b></button>`).join('')}</div>
 <small>Prices are in credits. Practice won’t change your shift.</small>`,
    )
    const ward = document.createElement('canvas')
    hospital(ward).draw(open, 0, false, null)
    document
      .querySelector('.lesson-map canvas')
      .getContext('2d')
      .drawImage(ward, 225, 55, 336, 169, 0, 0, 336, 169)
    for (const b of document.querySelectorAll('[data-lesson]'))
      b.onclick = () => result(b.dataset.lesson)
  }
  function result(k) {
    const run = campaign(1, [k], 21),
      f = run[48],
      b = original[48]
    const reason = {
      doctor:
        'A doctor can start another assessment only when a bed and nursing coverage are available. Here, the beds were full.',
      nurses:
        'Nurses can cover more patients, but those patients still need a bed. Here, the beds were full.',
      hold: 'Saving keeps all seven credits for later. The queue still moves as beds open through normal transfers.',
      beds: 'Two patients moved upstairs right away. Faster transfers kept opening beds, so the team could assess more people.',
    }[k]
    lesson(
      2,
      'Check the waiting room',
      `
 <p>7:48 PM · <b>${choices[k][0]}</b> · ${7 - cost(k, 0, 21)} credits left</p>
 <table><thead><tr><th>After 48 min</th><th>Original</th><th>You</th></tr></thead><tbody>${[
   ['Seen', 'treated'],
   ['Waiting', 'waiting'],
   ['Boarding', 'boarding'],
 ]
   .map(([label, key]) => `<tr><td>${label}</td><td>${b[key]}</td><td>${f[key]}</td></tr>`)
   .join('')}</tbody></table>
 <p>The original ER gets the same arrivals with no extra support. <b>${f.treated === b.treated ? 'Both teams saw the same number of patients.' : `Your team saw ${f.treated - b.treated} more patients.`}</b></p>
 <p>${reason}</p>
 ${k === 'beds' ? '<button id="lesson-end" class="primary">See the 11 PM report →</button>' : '<button id="lesson-beds" class="primary">Try freeing inpatient beds →</button>'}
 <button class="outline" id="lesson-back">Choose again</button>`,
    )
    document.querySelector('#lesson-back').onclick = choose
    if (k === 'beds') document.querySelector('#lesson-end').onclick = () => report(run[240])
    else document.querySelector('#lesson-beds').onclick = () => result('beds')
  }
  function report(f) {
    const base = original[240]
    const p = f.patients.find(
      (p) => p.name === 'Mina Adams' && p.seen === null && base.patients[p.id - 1].seen !== null,
    )
    lesson(
      3,
      'Look beyond the score',
      `
 <p>You freed beds in round one, then saved credits for the last four rounds. Each boost lasts one round.</p>
 <div class="lesson-score"><strong>+${total(base) - total(f)} pts</strong><span>${f.treated} seen vs ${base.treated} in the original ER</span></div>
 <p>Positive points mean less total waiting cost. High-priority waits cost more. Patients who leave unseen also cost points.</p>
 <div class="lesson-person"><img src="${portrait(p.id)}" alt=""><div><b>${p.name} · High priority</b><small>You · ${waitText(p)}</small><small>Original · ${waitText(base.patients[p.id - 1])}</small></div></div>
 <p>More people got care, but Mina was still waiting at closing. Tap a patient to compare their timeline in both ERs.</p>
 <p><b>Your turn.</b> Look for the constraint each round. With empty beds, you may need a doctor to assess patients or nurses to cover care. Pick support, then start the shift. Use Next decision to skip ahead.</p>
 <button class="primary" id="continue">Return to my shift</button><button class="outline" id="lesson-back">Replay tutorial</button>`,
    )
    document.querySelector('#lesson-back').onclick = choose
  }
  choose()
}
