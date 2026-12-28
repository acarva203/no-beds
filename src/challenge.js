import qr from 'qrcode-generator'
import { names, high, total, darePatient, query } from './game.js'
const signed = (n) => (n > 0 ? '+' : '') + n
export function challenge(game, plan, f, b, practice = false, focus) {
  const link = new URL(
    location.protocol === 'file:' ? 'https://no-beds-acarva203.vercel.app/' : location.href,
  )
  link.search = query({ ...game, practice, focus }, plan)
  link.hash = ''
  const score = signed(total(b) - total(f)),
    title = names[game.shift]
  const p = f.patients[focus - 1] || darePatient(f, b)
  let dare = 'Can you cut waits with seven credits?'
  if (p) {
    const first = p.name.split(' ')[0]
    dare =
      p.seen === null
        ? `${first} went unseen. Can you get them assessed?`
        : `I got ${first} seen in ${p.wait} min. Can you beat that?`
  }
  const text = `${practice ? 'Practice replay · ' : ''}I got ${f.treated} people seen in five moves on No Beds (${title}, ${score} pts). ${dare}`
  return {
    practice,
    url: link.href,
    title,
    text,
    dare,
    score,
    seen: f.treated,
    left: f.left,
    waiting: high(f),
    seed: game.seed,
  }
}
export function poster(data, ward) {
  const canvas = document.createElement('canvas')
  canvas.width = 1080
  canvas.height = 1350
  const c = canvas.getContext('2d')
  const fill = (v, x, y, w, h) => {
    c.fillStyle = v
    c.fillRect(x, y, w, h)
  }
  const type = (v, x, y, size, color = '#fff', weight = 800, width = 946) => {
    c.fillStyle = color
    c.font = weight + ' ' + size + 'px "DM Sans Variable", sans-serif'
    c.fillText(v, x, y, width)
  }
  const mint = '#83ebca',
    navy = '#14263d',
    white = '#f5f9ff',
    coral = '#ff635a'
  fill(navy, 0, 0, 1080, 1350)
  fill(coral, 65, 68, 64, 25)
  fill(coral, 85, 49, 25, 64)
  type('No Beds', 149, 105, 59)
  type((data.practice ? 'PRACTICE / ' : 'SHIFT  /  ') + data.seed, 740, 96, 31, mint, 700, 270)
  type(data.title, 62, 222, 98)
  c.imageSmoothingEnabled = false
  c.drawImage(ward, 0, 15, 600, 320, 0, 272, 1080, 576)
  type(data.score + ' pts', 62, 978, 112, mint, 900, 680)
  type('5 decisions  ·  7 credits', 66, 1038, 40, white, 550, 673)
  type(data.seen + ' seen   /   ' + data.left + ' left unseen', 66, 1107, 40, white, 650, 670)
  type(data.waiting + ' high priority still waiting', 66, 1161, 39, white, 550, 675)
  type(data.dare, 66, 1280, 43, '#ffcf80', 800)
  const code = qr(0, 'M')
  code.addData(data.url)
  code.make()
  const n = code.getModuleCount(),
    px = Math.floor(270 / (n + 8)),
    size = (n + 8) * px,
    x = 885 - Math.floor(size / 2)
  fill('#fff', x, 880, size, size)
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++)
      if (code.isDark(i, j)) fill(navy, x + (4 + j) * px, 880 + (4 + i) * px, px, px)
  c.textAlign = 'center'
  type('SCAN TO PLAY', 885, 880 + size + 38, 27, mint)
  return canvas.toDataURL('image/png')
}
export function sharePanel(data, ward, output) {
  const png = poster(data, ward)
  output.innerHTML = `<div class="share-wrap"><a download="No-Beds-${data.seed}.png" href="${png}"><img alt="Download your No Beds challenge card" src="${png}"></a><div><p>${data.text}</p><input readonly type="text" aria-label="Challenge link"><div class="share-tools"><button id="copyDare">Copy invite</button><button id="copyUrl">Copy link</button><a download="No-Beds-${data.seed}.png" href="${png}">Save PNG</a></div><small role="status"></small></div></div>`
  const el = (q) => output.querySelector(q),
    status = el('small')
  el('input').value = data.url
  const copy = async (full) => {
    const text = full ? data.text + ' ' + data.url : data.url
    try {
      await navigator.clipboard.writeText(text)
      status.textContent = full ? 'Invite copied.' : 'Link copied.'
    } catch {
      el('input').value = text
      el('input').select()
      status.textContent = 'Copy the selected text.'
    }
  }
  el('#copyDare').onclick = () => copy(true)
  el('#copyUrl').onclick = () => copy(false)
  output.scrollIntoView({ block: 'nearest' })
  if (typeof navigator.share === 'function') {
    const payload = { title: 'No Beds · ' + data.title, text: data.text, url: data.url }
    const send = async () => {
      try {
        if (navigator.canShare && window.File) {
          const bytes = Uint8Array.from(atob(png.split(',')[1]), (ch) => ch.charCodeAt(0))
          const file = new File([bytes], 'No-Beds.png', { type: 'image/png' })
          if (navigator.canShare({ ...payload, files: [file] })) payload.files = [file]
        }
        await navigator.share(payload)
        status.textContent = 'Share sheet closed.'
      } catch (error) {
        status.textContent =
          error.name === 'AbortError' ? 'Sharing canceled.' : 'Use Copy invite or Save PNG.'
      }
    }
    send()
  } else status.textContent = 'Copy your invite or save the card.'
}
