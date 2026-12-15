<script setup>
import { computed, ref, watch } from 'vue'
import ChessPiece from './ChessPiece.vue'

const props = defineProps({
  game: { type: Object, required: true },
  flipped: { type: Boolean, default: false },
})

const FILES = 'abcdefgh'
const PROMOTIONS = [
  { type: 'q', name: 'Ферзь' },
  { type: 'r', name: 'Ладья' },
  { type: 'b', name: 'Слон' },
  { type: 'n', name: 'Конь' },
]
const NAMES = { p: 'пешка', n: 'конь', b: 'слон', r: 'ладья', q: 'ферзь', k: 'король' }

const { state, promotion, pieceAt, legalMoves, tryMove } = props.game

const boardEl = ref(null)
const selected = ref(null)
const drag = ref(null)

// После любого хода, отмены или новой партии снимаем выделение
watch(state, () => {
  selected.value = null
  drag.value = null
})

const targets = computed(() => {
  if (!selected.value) return new Set()
  return new Set(legalMoves(selected.value).map((m) => m.to))
})

const squares = computed(() => {
  const { board, history, isCheck, turn } = state.value
  const last = history.at(-1)
  const order = props.flipped ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7]

  return order.flatMap((row, y) =>
    order.map((col, x) => {
      const name = `${FILES[col]}${8 - row}`
      const piece = board[row][col]
      return {
        name,
        piece,
        dark: (row + col) % 2 === 1,
        last: last?.from === name || last?.to === name,
        check: isCheck && piece?.type === 'k' && piece.color === turn,
        fileLabel: y === 7 ? FILES[col] : null,
        rankLabel: x === 0 ? 8 - row : null,
      }
    }),
  )
})

function label(sq) {
  if (!sq.piece) return sq.name
  const color = sq.piece.color === 'w' ? 'белые' : 'чёрные'
  return `${sq.name}: ${NAMES[sq.piece.type]}, ${color}`
}

/** Клик или нажатие по клетке. Возвращает true, если выбрана своя фигура. */
function activate(square) {
  if (promotion.value) return false
  if (selected.value && targets.value.has(square)) {
    tryMove(selected.value, square)
    return false
  }
  const own = pieceAt(square)?.color === state.value.turn && !state.value.isGameOver
  selected.value = own ? square : null
  return own
}

function onPointerDown(event, square) {
  if (event.button !== 0) return
  const wasSelected = selected.value === square
  if (!activate(square)) return

  const rect = boardEl.value.getBoundingClientRect()
  boardEl.value.setPointerCapture(event.pointerId)
  drag.value = {
    from: square,
    piece: pieceAt(square),
    startX: event.clientX,
    startY: event.clientY,
    x: event.clientX - rect.left,
    y: event.clientY - rect.top,
    size: rect.width / 8,
    moved: false,
    wasSelected,
  }
}

function onPointerMove(event) {
  const d = drag.value
  if (!d) return
  const rect = boardEl.value.getBoundingClientRect()
  d.x = event.clientX - rect.left
  d.y = event.clientY - rect.top
  d.moved ||= Math.hypot(event.clientX - d.startX, event.clientY - d.startY) > 4
}

function onPointerUp(event) {
  const d = drag.value
  if (!d) return
  drag.value = null

  if (d.moved) {
    const el = document.elementFromPoint(event.clientX, event.clientY)
    const to = el?.closest('[data-square]')?.dataset.square
    if (to && targets.value.has(to)) tryMove(d.from, to)
  } else if (d.wasSelected) {
    selected.value = null // повторный клик снимает выделение
  }
}

// Enter / пробел: у «клика» с клавиатуры event.detail равен 0
function onClick(event, square) {
  if (event.detail === 0) activate(square)
}

function choosePromotion(type) {
  const { from, to } = promotion.value
  tryMove(from, to, type)
}

function cancelPromotion() {
  promotion.value = null
  selected.value = null
}
</script>

<template>
  <div
    ref="boardEl"
    class="board"
    @pointermove="onPointerMove"
    @pointerup="onPointerUp"
    @pointercancel="drag = null"
    @keydown.esc="cancelPromotion"
  >
    <button
      v-for="sq in squares"
      :key="sq.name"
      type="button"
      class="square"
      :class="{
        dark: sq.dark,
        last: sq.last,
        check: sq.check,
        selected: selected === sq.name,
        target: targets.has(sq.name),
        occupied: sq.piece,
      }"
      :data-square="sq.name"
      :aria-label="label(sq)"
      :aria-pressed="selected === sq.name"
      @pointerdown="onPointerDown($event, sq.name)"
      @click="onClick($event, sq.name)"
    >
      <span v-if="sq.rankLabel" class="coord rank">{{ sq.rankLabel }}</span>
      <span v-if="sq.fileLabel" class="coord file">{{ sq.fileLabel }}</span>
      <ChessPiece
        v-if="sq.piece"
        :color="sq.piece.color"
        :type="sq.piece.type"
        :class="{ ghost: drag?.moved && drag.from === sq.name }"
      />
    </button>

    <div
      v-if="drag?.moved"
      class="dragged"
      :style="{
        width: `${drag.size}px`,
        height: `${drag.size}px`,
        transform: `translate(${drag.x - drag.size / 2}px, ${drag.y - drag.size / 2}px)`,
      }"
    >
      <ChessPiece :color="drag.piece.color" :type="drag.piece.type" />
    </div>

    <div v-if="promotion" class="overlay" @click.self="cancelPromotion">
      <div class="dialog" role="dialog" aria-label="Превращение пешки">
        <button
          v-for="p in PROMOTIONS"
          :key="p.type"
          type="button"
          :title="p.name"
          :aria-label="p.name"
          :data-promotion="p.type"
          @click="choosePromotion(p.type)"
        >
          <ChessPiece :color="state.turn" :type="p.type" />
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.board {
  position: relative;
  display: grid;
  grid-template-columns: repeat(8, minmax(0, 1fr));
  grid-template-rows: repeat(8, minmax(0, 1fr));
  width: min(100%, 85vh);
  aspect-ratio: 1;
  container-type: inline-size;
  user-select: none;
  touch-action: none;
  border: 4px solid #5b4330;
  border-radius: 4px;
}

.square {
  position: relative;
  padding: 0;
  border: 0;
  border-radius: 0;
  background: #f0d9b5;
  cursor: pointer;
}
.square.dark { background: #b58863; }
.square.last { background: #cdd26a; }
.square.dark.last { background: #aaa23a; }
.square.selected { background: #7fa650; }
.square.check { background: radial-gradient(circle, #ff3b30 25%, #e8897f 75%); }
.square:focus-visible { outline: 3px solid #1a73e8; outline-offset: -3px; z-index: 1; }

/* Точка — тихий ход, кольцо — взятие */
.square.target::after {
  content: '';
  position: absolute;
  inset: 35%;
  border-radius: 50%;
  background: rgba(20, 60, 20, 0.4);
  pointer-events: none;
}
.square.target.occupied::after {
  inset: 3%;
  background: none;
  border: 0.8cqw solid rgba(20, 60, 20, 0.45);
}

.coord {
  position: absolute;
  font-size: 2.2cqw;
  font-weight: 700;
  color: #4a3424;
  pointer-events: none;
}
.rank { top: 2px; left: 3px; }
.file { right: 3px; bottom: 1px; }

.ghost { opacity: 0.3; }

.dragged {
  position: absolute;
  top: 0;
  left: 0;
  z-index: 2;
  pointer-events: none;
}

.overlay {
  position: absolute;
  inset: 0;
  z-index: 3;
  display: grid;
  place-items: center;
  background: rgba(0, 0, 0, 0.45);
}
.dialog {
  display: flex;
  gap: 8px;
  padding: 12px;
  border-radius: 10px;
  background: #fff;
}
.dialog button {
  width: 16cqw;
  height: 16cqw;
  padding: 4px;
  background: #eee;
  cursor: pointer;
}
.dialog button:hover { background: #cdd26a; }
</style>
