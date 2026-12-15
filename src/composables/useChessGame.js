import { computed, ref, shallowRef } from 'vue'
import { Chess } from 'chess.js'
import { buildControlMap } from './controlMap'

// Все правила (шах, мат, пат, рокировка, взятие на проходе, превращение)
// проверяет chess.js. Здесь только реактивная обёртка над ним.
export function useChessGame({ storageKey, canMove = () => true, onMove } = {}) {
  const chess = new Chess()

  try {
    const saved = storageKey && localStorage.getItem(storageKey)
    if (saved) chess.loadPgn(saved)
  } catch {
    chess.reset()
  }

  function snapshot() {
    return {
      board: chess.board(),
      control: buildControlMap(chess),
      turn: chess.turn(),
      history: chess.history({ verbose: true }),
      fen: chess.fen(),
      isCheck: chess.isCheck(),
      isCheckmate: chess.isCheckmate(),
      isStalemate: chess.isStalemate(),
      isInsufficient: chess.isInsufficientMaterial(),
      isThreefold: chess.isThreefoldRepetition(),
      isFiftyMoves: chess.isDrawByFiftyMoves(),
      isGameOver: chess.isGameOver(),
    }
  }

  const state = shallowRef(snapshot())
  const promotion = ref(null) // { from, to }, пока игрок выбирает фигуру

  function sync() {
    state.value = snapshot()
    if (!storageKey) return
    try {
      localStorage.setItem(storageKey, chess.pgn())
    } catch {
      // хранилище недоступно: партия просто не переживёт перезагрузку
    }
  }

  function pieceAt(square) {
    return chess.get(square)
  }

  function legalMoves(square) {
    if (state.value.isGameOver || !canMove()) return []
    return chess.moves({ square, verbose: true })
  }

  /** Делает ход, только если он разрешён правилами. */
  function tryMove(from, to, promoteTo) {
    const candidates = legalMoves(from).filter((m) => m.to === to)
    if (candidates.length === 0) return false

    if (candidates[0].promotion && !promoteTo) {
      promotion.value = { from, to }
      return true
    }

    chess.move({ from, to, promotion: promoteTo })
    promotion.value = null
    sync()
    onMove?.(from + to + (promoteTo ?? ''))
    return true
  }

  /** Ходы партии в виде 'e2e4', 'a7a8q'. */
  function moves() {
    return chess.history({ verbose: true }).map((m) => m.from + m.to + (m.promotion ?? ''))
  }

  /** Расставить позицию по списку ходов. false, если среди них есть недопустимый. */
  function load(list) {
    promotion.value = null
    chess.reset()
    let ok = true
    for (const move of list) {
      try {
        chess.move({ from: move.slice(0, 2), to: move.slice(2, 4), promotion: move[4] })
      } catch {
        ok = false
        break
      }
    }
    sync()
    return ok
  }

  function undo() {
    promotion.value = null
    chess.undo()
    sync()
  }

  function reset() {
    promotion.value = null
    chess.reset()
    sync()
  }

  const status = computed(() => {
    const s = state.value
    const side = s.turn === 'w' ? 'белых' : 'чёрных'
    if (s.isCheckmate) {
      return `Мат. Победили ${s.turn === 'w' ? 'чёрные' : 'белые'}.`
    }
    if (s.isStalemate) return 'Пат. Ничья.'
    if (s.isInsufficient) return 'Ничья: недостаточно материала.'
    if (s.isThreefold) return 'Ничья: троекратное повторение позиции.'
    if (s.isFiftyMoves) return 'Ничья: правило 50 ходов.'
    return s.isCheck ? `Шах! Ход ${side}.` : `Ход ${side}.`
  })

  return { state, status, promotion, canMove, pieceAt, legalMoves, tryMove, moves, load, undo, reset }
}
