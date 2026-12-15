<script setup>
import { computed, ref, watch } from 'vue'
import ChessBoard from './components/ChessBoard.vue'
import CreateGame from './components/CreateGame.vue'
import OnlinePanel from './components/OnlinePanel.vue'
import { useChessGame } from './composables/useChessGame'
import { useOnlineGame } from './composables/useOnlineGame'
import { useSideColors } from './composables/useSideColors'
import { supabase } from './lib/supabase'

// ?game=<id> — партия по сети, без него — игра за одним компьютером
const gameId = new URLSearchParams(location.search).get('game')
const online = gameId && supabase ? useOnlineGame(gameId) : null
const game = online ? online.game : useChessGame({ storageKey: 'vue-chess:pgn' })
const { state, status, undo, reset } = game

const { colors, cssVars, resetPieces, resetHeat } = useSideColors()

const flipped = ref(false)
// за чёрных доска повёрнута к игроку чёрными, кнопка переворачивает обратно
const boardFlipped = computed(() => flipped.value !== (online?.info.value?.color === 'b'))
const mapAllowed = computed(() => !online || online.info.value?.map_allowed === true)
const mapMode = ref('both')

const STRENGTH_KEY = 'vue-chess:map-strength'
function savedStrength() {
  try {
    return Number(localStorage.getItem(STRENGTH_KEY)) || 100
  } catch {
    return 100
  }
}
const mapStrength = ref(savedStrength()) // в процентах
watch(mapStrength, (value) => {
  try {
    localStorage.setItem(STRENGTH_KEY, value)
  } catch {
    // без хранилища настройка живёт до перезагрузки
  }
})
const MAP_MODES = [
  { value: 'both', name: 'Обе стороны' },
  { value: 'w', name: 'Белые' },
  { value: 'b', name: 'Чёрные' },
  { value: 'off', name: 'Выкл' },
]

const moveRows = computed(() => {
  const rows = []
  state.value.history.forEach((move, i) => {
    if (i % 2 === 0) rows.push({ n: i / 2 + 1, white: move.san, black: '' })
    else rows.at(-1).black = move.san
  })
  return rows
})
</script>

<template>
  <main class="layout" :style="cssVars">
    <ChessBoard
      :game="game"
      :flipped="boardFlipped"
      :map-mode="mapAllowed ? mapMode : 'off'"
      :map-strength="mapStrength / 100"
    />

    <aside class="panel">
      <h1>Шахматы</h1>
      <p class="status" role="status">
        <i v-if="!state.isGameOver" class="swatch turn" :class="state.turn === 'w' ? 'piece-w' : 'piece-b'" />
        {{ status }}
      </p>

      <p v-if="gameId && !supabase" class="error">
        Игра по сети не настроена в этой сборке, см. README.
      </p>
      <OnlinePanel v-if="online" :online="online" />

      <div class="actions">
        <template v-if="!online">
          <button type="button" @click="reset">Новая партия</button>
          <button type="button" :disabled="!state.history.length" @click="undo">Отменить ход</button>
        </template>
        <button type="button" @click="flipped = !flipped">Перевернуть</button>
      </div>

      <CreateGame v-if="!online && supabase" />
      <a v-if="online" class="leave" href="?">Выйти из партии</a>

      <fieldset v-if="mapAllowed" class="map-settings">
        <legend>Карта боя</legend>
        <div class="actions">
          <button
            v-for="m in MAP_MODES"
            :key="m.value"
            type="button"
            :aria-pressed="mapMode === m.value"
            @click="mapMode = m.value"
          >
            {{ m.name }}
          </button>
        </div>

        <label v-if="mapMode !== 'off'" class="strength">
          Насыщенность
          <input v-model.number="mapStrength" type="range" min="30" max="130" step="5" />
        </label>

        <ul v-if="mapMode !== 'off'" class="legend">
          <template v-if="mapMode === 'both'">
            <li><i class="swatch white" />бьют только белые</li>
            <li><i class="swatch black" />бьют только чёрные</li>
            <li><i class="swatch mixed" />бьют обе стороны: оттенок по перевесу</li>
            <li><i class="swatch equal" />жёлтая обводка цифр: поровну</li>
          </template>
          <li v-else><i class="swatch" :class="mapMode === 'w' ? 'white' : 'black'" />поле под боем</li>
          <li>Чем плотнее цвет, тем больше боёв.</li>
          <li>Цифры: сколько фигур бьёт поле, цвет плашки — цвет стороны.</li>
          <li>Наведите на поле, чтобы увидеть, кто его бьёт.</li>
        </ul>
      </fieldset>
      <p v-else-if="online?.info.value" class="hint">Карта боя в этой партии выключена.</p>

      <fieldset class="colors">
        <legend>Цвета</legend>
        <div class="color-row">
          <span>Фигуры</span>
          <label>белые <input v-model="colors.piece.w" type="color" /></label>
          <label>чёрные <input v-model="colors.piece.b" type="color" /></label>
          <button type="button" @click="resetPieces">Сбросить</button>
        </div>
        <div class="color-row">
          <span>Подсветка</span>
          <label>белых <input v-model="colors.heat.w" type="color" /></label>
          <label>чёрных <input v-model="colors.heat.b" type="color" /></label>
          <button type="button" @click="resetHeat">Сбросить</button>
        </div>
      </fieldset>

      <ol class="moves">
        <li v-for="row in moveRows" :key="row.n">
          <span class="num">{{ row.n }}.</span>
          <span>{{ row.white }}</span>
          <span>{{ row.black }}</span>
        </li>
      </ol>

      <label class="fen">
        FEN
        <input :value="state.fen" readonly @focus="$event.target.select()" />
      </label>
    </aside>
  </main>
</template>
