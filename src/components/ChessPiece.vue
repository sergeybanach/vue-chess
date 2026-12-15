<script>
// SVG-фигуры Cburnett из пакета cm-chessboard (лицензия CC BY-SA 3.0).
// Обе стороны рисуются «сплошным» набором фигур, а его цвета заменяются
// на переменные: --piece (цвет стороны) и --piece-detail (внутренние линии).
import sprite from 'cm-chessboard/assets/pieces/standard.svg?raw'

const REPLACE = { '#000000': 'var(--piece)', '#ffffff': 'var(--piece-detail)' }
const doc = new DOMParser().parseFromString(sprite, 'image/svg+xml')

function recolor(type) {
  const group = doc.getElementById(`b${type}`).cloneNode(true)
  for (const el of [group, ...group.querySelectorAll('*')]) {
    el.removeAttribute('id')
    for (const attr of ['fill', 'stroke']) {
      const value = REPLACE[el.getAttribute(attr)?.toLowerCase()]
      if (!value) continue
      el.removeAttribute(attr)
      el.setAttribute('style', `${el.getAttribute('style') ?? ''};${attr}:${value}`)
    }
  }
  return new XMLSerializer().serializeToString(group)
}

const SHAPES = Object.fromEntries([...'pnbrqk'].map((type) => [type, recolor(type)]))
</script>

<script setup>
defineProps({
  color: { type: String, required: true }, // 'w' | 'b'
  type: { type: String, required: true }, // 'p' | 'n' | 'b' | 'r' | 'q' | 'k'
})
</script>

<template>
  <svg
    class="piece"
    viewBox="0 0 40 40"
    aria-hidden="true"
    :style="{ '--piece': `var(--piece-${color})`, '--piece-detail': `var(--piece-${color}-detail)` }"
    v-html="SHAPES[type]"
  />
</template>

<style scoped>
.piece {
  display: block;
  width: 100%;
  height: 100%;
  pointer-events: none;
  fill: var(--piece);
  /* кайма отделяет фигуру от пятна карты того же цвета */
  filter: drop-shadow(0 0 1px var(--piece-detail)) drop-shadow(0 0 1px var(--piece-detail));
}
</style>
