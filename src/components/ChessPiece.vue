<script setup>
// SVG-фигуры Cburnett из пакета cm-chessboard (лицензия CC BY-SA 3.0)
import sprite from 'cm-chessboard/assets/pieces/standard.svg?url'

defineProps({
  color: { type: String, required: true }, // 'w' | 'b'
  type: { type: String, required: true }, // 'p' | 'n' | 'b' | 'r' | 'q' | 'k'
})
</script>

<template>
  <svg class="piece" viewBox="0 0 40 40" aria-hidden="true">
    <use :href="`${sprite}#${color}${type}`" />
  </svg>
</template>

<style scoped>
.piece {
  display: block;
  width: 100%;
  height: 100%;
  pointer-events: none;
}
</style>
