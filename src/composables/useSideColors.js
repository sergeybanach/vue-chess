import { computed, reactive, watch } from 'vue'

// Цвета сторон: ими красятся и фигуры, и карта боя
export const DEFAULT_COLORS = { w: '#2563d9', b: '#dc3b2a' }
const STORAGE_KEY = 'vue-chess:colors'

/** Чёрный или белый — что лучше читается на этом фоне. */
function contrast(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
  return 0.299 * r + 0.587 * g + 0.114 * b > 150 ? '#111111' : '#ffffff'
}

function saved() {
  const colors = { ...DEFAULT_COLORS }
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY))
    for (const side of ['w', 'b']) {
      if (/^#[0-9a-f]{6}$/i.test(stored?.[side])) colors[side] = stored[side]
    }
  } catch {
    // нет сохранённых настроек или хранилище недоступно
  }
  return colors
}

export function useSideColors() {
  const colors = reactive(saved())

  watch(colors, () => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(colors))
    } catch {
      // без хранилища выбор живёт до перезагрузки
    }
  })

  const cssVars = computed(() => ({
    '--side-w': colors.w,
    '--side-b': colors.b,
    '--side-w-detail': contrast(colors.w),
    '--side-b-detail': contrast(colors.b),
  }))

  return { colors, cssVars, reset: () => Object.assign(colors, DEFAULT_COLORS) }
}
