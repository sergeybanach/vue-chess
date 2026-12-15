<script setup>
import { ref } from 'vue'
import { rpc } from '../lib/supabase'
import { playerToken } from '../lib/player'

const color = ref('w')
const mapAllowed = ref(true)
const busy = ref(false)
const error = ref('')

async function create() {
  busy.value = true
  error.value = ''
  try {
    const row = await rpc('create_game', {
      p_token: playerToken(),
      p_color: color.value,
      p_map_allowed: mapAllowed.value,
    })
    location.assign(`?game=${row.id}`)
  } catch (e) {
    error.value = `Не удалось создать партию (${e.message})`
    busy.value = false
  }
}
</script>

<template>
  <fieldset class="create">
    <legend>Игра по сети</legend>
    <label>
      Мой цвет
      <select v-model="color">
        <option value="w">белые</option>
        <option value="b">чёрные</option>
      </select>
    </label>
    <label><input v-model="mapAllowed" type="checkbox" /> разрешить карту боя</label>
    <div class="actions">
      <button type="button" class="primary" :disabled="busy" @click="create">Пригласить по ссылке</button>
    </div>
    <p v-if="error" class="error" role="alert">{{ error }}</p>
  </fieldset>
</template>
