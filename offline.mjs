// Package the production build for offline play without a local server.
import { readFileSync, writeFileSync } from 'node:fs'
function read(p) {
  return readFileSync('dist/' + p, 'utf8')
}
const data = (path, type) =>
  'data:' + type + ';base64,' + readFileSync('dist/' + path).toString('base64')
const cross = data('cross.svg', 'image/svg+xml')
let html = read('index.html')
  .replaceAll(/(?:\.\/|\/)cross\.svg/g, cross)
  .replace(
    /<link rel="stylesheet"[^>]*href="\/?([^"]+)">/,
    (_, path) =>
      '<style>' +
      read(path).replace(
        /url\(\/?(assets\/[\w.-]+\.woff2)\)/g,
        (_, asset) => 'url(' + data(asset, 'font/woff2') + ')',
      ) +
      '</style>',
  )
  .replace(
    /<script type="module"[^>]*src="\/?([^"]+)"><\/script>/,
    (_, path) => '<script type="module">' + read(path).replaceAll('./cross.svg', cross) + '</script>',
  )
writeFileSync('dist/No-Beds.html', html)
