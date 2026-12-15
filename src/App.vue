<script setup>
import { computed, ref } from 'vue'
import ChessBoard from './components/ChessBoard.vue'
import { useChessGame } from './composables/useChessGame'

const game = useChessGame()
const { state, status, undo, reset } = game
const flipped = ref(false)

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
    <ChessBoard :game="game" :flipped="flipped" />

    <aside class="panel">
      <h1>Шахматы</h1>
      <p class="status" role="status">{{ status }}</p>

      <div class="actions">
        <button type="button" @click="reset">Новая партия</button>
        <button type="button" :disabled="!state.history.length" @click="undo">Отменить ход</button>
        <button type="button" @click="flipped = !flipped">Перевернуть</button>
      </div>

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
