// Секрет этого браузера: по нему база понимает, за кем какой цвет.
// crypto.randomUUID есть только на https и localhost, поэтому собираем UUID сами.
function uuid() {
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  bytes[6] = (bytes[6] & 0x0f) | 0x40
  bytes[8] = (bytes[8] & 0x3f) | 0x80
  const hex = [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('')
  return hex.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5')
}

let cached

export function playerToken() {
  if (cached) return cached
  try {
    cached = localStorage.getItem('vue-chess:player')
    if (!cached) {
      cached = uuid()
      localStorage.setItem('vue-chess:player', cached)
    }
  } catch {
    cached ||= uuid() // без хранилища место в партии не переживёт перезагрузку
  }
  return cached
}
