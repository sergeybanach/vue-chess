<script setup>
import { computed, ref, watch } from 'vue'
import ChessPiece from './ChessPiece.vue'
import { heatOf } from '../composables/controlMap'

const props = defineProps({
  game: { type: Object, required: true },
  flipped: { type: Boolean, default: false },
  mapMode: { type: String, default: 'both' }, // 'both' | 'w' | 'b' | 'off'
  mapStrength: { type: Number, default: 1 }, // множитель насыщенности карты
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
const hovered = ref(null)

// После любого хода, отмены или новой партии снимаем выделение
watch(state, () => {
  selected.value = null
  drag.value = null
})

const targets = computed(() => {
  if (!selected.value) return new Set()
  return new Set(legalMoves(selected.value).map((m) => m.to))
})

const mapOn = computed(() => props.mapMode !== 'off')

// Кто бьёт поле под курсором (или в фокусе): поле фигуры -> её цвет
const hitters = computed(() => {
  const result = new Map()
  if (!mapOn.value || !hovered.value || drag.value?.moved) return result
  const control = state.value.control[hovered.value]
  for (const color of ['w', 'b']) {
    if (props.mapMode !== 'both' && props.mapMode !== color) continue
    for (const from of control[color]) result.set(from, color)
  }
  return result
})

const squares = computed(() => {
  const { board, control, history, isCheck, turn } = state.value
  const last = history.at(-1)
  const order = props.flipped ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7]

  return order.flatMap((row, y) =>
    order.map((col, x) => {
      const name = `${FILES[col]}${8 - row}`
      const piece = board[row][col]
      return {
        name,
        piece,
        heat: mapOn.value ? heatOf(control[name], props.mapMode) : null,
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
  let text = sq.name
  if (sq.piece) {
    const color = sq.piece.color === 'w' ? 'белые' : 'чёрные'
    text += `: ${NAMES[sq.piece.type]}, ${color}`
  }
  if (sq.heat) text += `. Бьют: белые ${sq.heat.w}, чёрные ${sq.heat.b}`
  return text
}

/** Клик или нажатие по клетке. Возвращает true, если выбрана своя фигура. */
function activate(square) {
  if (promotion.value) return false
  if (selected.value && targets.value.has(square)) {
    tryMove(selected.value, square)
    return false
  }
  const own =
    pieceAt(square)?.color === state.value.turn && !state.value.isGameOver && props.game.canMove()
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
    :class="{ map: mapOn }"
    :style="{ '--map-strength': mapStrength }"
    @pointerleave="hovered = null"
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
        'hit-w': hitters.get(sq.name) === 'w',
        'hit-b': hitters.get(sq.name) === 'b',
      }"
      :data-square="sq.name"
      :aria-label="label(sq)"
      :aria-pressed="selected === sq.name"
      @pointerdown="onPointerDown($event, sq.name)"
      @click="onClick($event, sq.name)"
      @pointerenter="hovered = sq.name"
      @focus="hovered = sq.name"
      @blur="hovered = null"
    >
      <span
        v-if="sq.heat"
        class="heat"
        :style="{
          '--black-share': `${Math.round(sq.heat.blackShare * 100)}%`,
          '--alpha': sq.heat.alpha,
        }"
      />
      <span v-if="sq.rankLabel" class="coord rank">{{ sq.rankLabel }}</span>
      <span v-if="sq.fileLabel" class="coord file">{{ sq.fileLabel }}</span>
      <ChessPiece
        v-if="sq.piece"
        :color="sq.piece.color"
        :type="sq.piece.type"
        :class="{ ghost: drag?.moved && drag.from === sq.name }"
      />
      <!-- число белых всегда со стороны белых, чёрных — со стороны чёрных -->
      <template v-if="sq.heat">
        <span v-if="sq.heat.w" class="count white" :class="[flipped ? 'top' : 'bottom', { equal: sq.heat.equal }]">
          {{ sq.heat.w }}
        </span>
        <span v-if="sq.heat.b" class="count black" :class="[flipped ? 'bottom' : 'top', { equal: sq.heat.equal }]">
          {{ sq.heat.b }}
        </span>
      </template>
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
  z-index: 3;
  pointer-events: none;
}
.rank { top: 2px; left: 3px; }
.file { left: 3px; bottom: 1px; }

.ghost { opacity: 0.3; }

/* --- карта боя --- */
.board {
  /* цвета сторон: меняйте здесь (и образцы в легенде, style.css) */
  --heat-white: #2563d9;
  --heat-black: #dc3b2a;
}

/* мягкое пятно поверх клетки: по углам остаётся виден цвет самой доски */
.heat {
  --color: color-mix(in srgb, var(--heat-black) var(--black-share), var(--heat-white));
  position: absolute;
  inset: 0;
  background: radial-gradient(circle, var(--color) 45%, transparent 90%);
  opacity: calc(var(--alpha) * var(--map-strength));
  pointer-events: none;
}
.square .piece { position: relative; z-index: 2; }

/* при включённой карте ход, выбор, шах и нападающие показываются рамками */
.map .square::before {
  content: '';
  position: absolute;
  inset: 0;
  z-index: 1;
  pointer-events: none;
}
.map .square.last::before { box-shadow: inset 0 0 0 0.6cqw #7a8c00; }
.map .square.selected::before { box-shadow: inset 0 0 0 1cqw #1e8c2f; }
.map .square.check::before { box-shadow: inset 0 0 0 1cqw #ff00a0; }
.map .square.hit-w::before { box-shadow: inset 0 0 0 0.5cqw #fff, inset 0 0 0 1.4cqw #0a3d91; }
.map .square.hit-b::before { box-shadow: inset 0 0 0 0.5cqw #fff, inset 0 0 0 1.4cqw #8c1304; }
.square.target::after { z-index: 3; }

.count {
  position: absolute;
  right: 2px;
  z-index: 3;
  min-width: 2.9cqw;
  padding: 0 0.4cqw;
  border-radius: 0.7cqw;
  font-size: 2.3cqw;
  line-height: 2.9cqw;
  font-weight: 700;
  pointer-events: none;
}
.count.top { top: 2px; }
.count.bottom { bottom: 2px; }
.count.white { background: #fff; color: #111; box-shadow: 0 0 0 1px #555; }
.count.black { background: #111; color: #fff; box-shadow: 0 0 0 1px #ddd; }
.count.equal { box-shadow: 0 0 0 2px #ffc400; } /* боёв поровну */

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
