<script setup>
import { computed, ref } from 'vue'

const props = defineProps({ online: { type: Object, required: true } })
const { info, error, busy, opponentOnline, game, join, requestUndo, answerUndo } = props.online

const link = location.href
const isLocal = ['localhost', '127.0.0.1'].includes(location.hostname)
const copied = ref(false)

async function copy(event) {
  try {
    await navigator.clipboard.writeText(link)
    copied.value = true
  } catch {
    // по http без localhost буфер недоступен: выделяем, чтобы скопировать вручную
    event.target.closest('.invite').querySelector('input').select()
  }
}

const canRequestUndo = computed(() => {
  const i = info.value
  if (!i?.color || !i.full || i.undo_by) return false
  return game.state.value.history.length >= (i.color === 'w' ? 1 : 2)
})
</script>

<template>
  <section class="online">
    <p v-if="error" class="error" role="alert">{{ error }}</p>
    <p v-if="!info && !error">Подключаемся…</p>

    <template v-if="info">
      <p v-if="info.color">
        Вы играете {{ info.color === 'w' ? 'белыми' : 'чёрными' }}.
        <span v-if="info.full">Соперник {{ opponentOnline ? 'в сети' : 'не в сети' }}.</span>
      </p>
      <p v-else-if="info.full">Вы наблюдаете за чужой партией.</p>

      <div v-if="!info.color && !info.full" class="actions">
        <button type="button" class="primary" :disabled="busy" @click="join">Присоединиться</button>
      </div>

      <div v-else-if="!info.full" class="invite">
        <p>Отправьте ссылку сопернику:</p>
        <input :value="link" readonly aria-label="Ссылка-приглашение" @focus="$event.target.select()" />
        <div class="actions">
          <button type="button" class="primary" @click="copy">
            {{ copied ? 'Скопировано' : 'Копировать ссылку' }}
          </button>
        </div>
        <p v-if="isLocal" class="hint">Ссылка с localhost откроется только на этом компьютере.</p>
      </div>

      <div v-if="info.color && info.undo_by && info.undo_by !== info.color" class="undo">
        <p>Соперник просит отменить ход.</p>
        <div class="actions">
          <button type="button" class="primary" :disabled="busy" @click="answerUndo(true)">Разрешить</button>
          <button type="button" :disabled="busy" @click="answerUndo(false)">Отклонить</button>
        </div>
      </div>
      <div v-else-if="info.color && info.undo_by" class="undo">
        <p>Ждём ответа на просьбу об отмене.</p>
        <div class="actions">
          <button type="button" :disabled="busy" @click="answerUndo(false)">Отозвать</button>
        </div>
      </div>
      <div v-else-if="info.color && info.full" class="actions">
        <button type="button" :disabled="busy || !canRequestUndo" @click="requestUndo">Попросить отмену</button>
      </div>
    </template>
  </section>
</template>
