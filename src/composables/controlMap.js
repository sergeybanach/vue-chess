// «Карта боя»: кто бьёт каждое поле. Для занятого поля фигуры того же цвета —
// это защитники, другого — нападающие.
const FILES = 'abcdefgh'
export const SQUARES = [...FILES].flatMap((f) => [1, 2, 3, 4, 5, 6, 7, 8].map((r) => f + r))

// Чем больше боёв, тем плотнее цвет (5 и больше выглядят одинаково)
const ALPHA = [0, 0.28, 0.42, 0.54, 0.64, 0.72]

export function buildControlMap(chess) {
  return Object.fromEntries(
    SQUARES.map((sq) => [sq, { w: chess.attackers(sq, 'w'), b: chess.attackers(sq, 'b') }]),
  )
}

/**
 * Как раскрасить поле.
 * @param mode 'both' | 'w' | 'b'
 * @returns null, если поле никто не бьёт, иначе
 *   { w, b, equal, blackShare, alpha }: blackShare — доля боёв чёрных (0..1),
 *   по ней смешиваются цвета сторон
 */
export function heatOf({ w, b }, mode) {
  const white = mode === 'b' ? 0 : w.length
  const black = mode === 'w' ? 0 : b.length
  const total = white + black
  if (total === 0) return null

  return {
    w: white,
    b: black,
    equal: white === black,
    blackShare: black / total,
    alpha: ALPHA[Math.min(total, ALPHA.length - 1)],
  }
}
