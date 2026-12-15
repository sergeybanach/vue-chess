import { computed, reactive, watch } from 'vue'

// Два независимых набора цветов:
//   piece — сами фигуры (по умолчанию белые и чёрные),
//   heat  — подсветка карты боя, цифры и рамки (по умолчанию синий и красный)
export const DEFAULT_COLORS = {
  piece: { w: '#ffffff', b: '#111111' },
  heat: { w: '#2563d9', b: '#dc3b2a' },
}
const STORAGE_KEY = 'vue-chess:colors-v2'

/** Чёрный или белый — что лучше читается на этом фоне. */
function contrast(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
  return 0.299 * r + 0.587 * g + 0.114 * b > 150 ? '#111111' : '#ffffff'
}

function saved() {
  const colors = structuredClone(DEFAULT_COLORS)
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY))
    for (const group of ['piece', 'heat']) {
      for (const side of ['w', 'b']) {
        if (/^#[0-9a-f]{6}$/i.test(stored?.[group]?.[side])) colors[group][side] = stored[group][side]
      }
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
  }, { deep: true })

  const cssVars = computed(() => ({
    '--piece-w': colors.piece.w,
    '--piece-b': colors.piece.b,
    '--piece-w-detail': contrast(colors.piece.w),
    '--piece-b-detail': contrast(colors.piece.b),
    '--heat-w': colors.heat.w,
    '--heat-b': colors.heat.b,
    '--heat-w-detail': contrast(colors.heat.w),
    '--heat-b-detail': contrast(colors.heat.b),
  }))

  const resetPieces = () => Object.assign(colors.piece, DEFAULT_COLORS.piece)
  const resetHeat = () => Object.assign(colors.heat, DEFAULT_COLORS.heat)

  return { colors, cssVars, resetPieces, resetHeat }
}
