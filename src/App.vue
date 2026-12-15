<script setup>
import { computed, ref } from 'vue'
import ChessBoard from './components/ChessBoard.vue'
import CreateGame from './components/CreateGame.vue'
import OnlinePanel from './components/OnlinePanel.vue'
import { useChessGame } from './composables/useChessGame'
import { useOnlineGame } from './composables/useOnlineGame'
import { supabase } from './lib/supabase'

// ?game=<id> — партия по сети, без него — игра за одним компьютером
const gameId = new URLSearchParams(location.search).get('game')
const online = gameId && supabase ? useOnlineGame(gameId) : null
const game = online ? online.game : useChessGame({ storageKey: 'vue-chess:pgn' })
const { state, status, undo, reset } = game

const flipped = ref(false)
// за чёрных доска повёрнута к игроку чёрными, кнопка переворачивает обратно
const boardFlipped = computed(() => flipped.value !== (online?.info.value?.color === 'b'))
const mapAllowed = computed(() => !online || online.info.value?.map_allowed === true)
const mapMode = ref('both')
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
  <main class="layout">
    <ChessBoard :game="game" :flipped="boardFlipped" :map-mode="mapAllowed ? mapMode : 'off'" />

    <aside class="panel">
      <h1>Шахматы</h1>
      <p class="status" role="status">{{ status }}</p>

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

        <ul v-if="mapMode !== 'off'" class="legend">
          <template v-if="mapMode === 'both'">
            <li><i class="swatch white" />белые бьют поле чаще</li>
            <li><i class="swatch black" />чёрные бьют поле чаще</li>
            <li><i class="swatch equal" />поровну</li>
          </template>
          <li v-else><i class="swatch" :class="mapMode === 'w' ? 'white' : 'black'" />поле под боем</li>
          <li>Чем плотнее цвет, тем больше боёв.</li>
          <li>Цифры: сколько фигур бьёт поле (белая плашка — белые, чёрная — чёрные).</li>
          <li>Наведите на поле, чтобы увидеть, кто его бьёт.</li>
        </ul>
      </fieldset>
      <p v-else-if="online?.info.value" class="hint">Карта боя в этой партии выключена.</p>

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
