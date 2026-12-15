import { onUnmounted, ref, shallowRef } from 'vue'
import { rpc, supabase } from '../lib/supabase'
import { playerToken } from '../lib/player'
import { useChessGame } from './useChessGame'

const MESSAGES = {
  game_not_found: 'Партия не найдена. Проверьте ссылку.',
  stale: 'Позиция уже изменилась, доска обновлена.',
}

// Состояние партии живёт в базе. Канал Realtime только сообщает «что-то
// изменилось», после чего клиент перечитывает партию. Раз в 10 секунд она
// перечитывается и без сигнала — на случай обрыва связи.
export function useOnlineGame(id) {
  const token = playerToken()
  const info = shallowRef(null) // ответ базы: color, full, undo_by, moves, version...
  const error = ref('')
  const busy = ref(false)
  const opponentOnline = ref(false)

  const game = useChessGame({
    canMove: () => {
      const i = info.value
      return !!i && i.full && !busy.value && i.color === game.state.value.turn
    },
    onMove: (move) => action('make_move', { p_move: move }),
  })

  function apply(row) {
    // ответы могут приходить не по порядку: старые пропускаем
    if (info.value && row.version <= info.value.version) return
    const colorChanged = info.value?.color !== row.color
    info.value = row
    if (game.moves().join() !== row.moves.join()) showPosition(row.moves)
    if (colorChanged) announce()
  }

  function showPosition(moves) {
    if (!game.load(moves)) error.value = 'В партии есть недопустимый ход. Начните новую.'
  }

  function fail(e) {
    error.value = MESSAGES[e.message] ?? `Нет связи с сервером (${e.message})`
  }

  async function refresh() {
    try {
      apply(await rpc('get_game', { p_id: id, p_token: token }))
    } catch (e) {
      fail(e)
    }
  }

  async function action(name, args = {}) {
    busy.value = true
    error.value = ''
    const version = name === 'join_game' ? {} : { p_version: info.value.version }
    try {
      apply(await rpc(name, { p_id: id, p_token: token, ...args, ...version }))
      notify()
    } catch (e) {
      // ход уже показан на доске, но сервер его не принял: возвращаем как было
      if (info.value) showPosition(info.value.moves)
      fail(e)
      await refresh()
    } finally {
      busy.value = false
    }
  }

  // --- Realtime ---
  let subscribed = false
  const channel = supabase.channel(`game:${id}`)

  function announce() {
    if (subscribed) channel.track({ color: info.value?.color ?? null })
  }

  function notify() {
    if (subscribed) channel.send({ type: 'broadcast', event: 'changed', payload: {} })
  }

  channel
    .on('broadcast', { event: 'changed' }, refresh)
    .on('presence', { event: 'sync' }, () => {
      const others = Object.values(channel.presenceState()).flat()
      const mine = info.value?.color
      opponentOnline.value = others.some((p) => p.color && p.color !== mine)
      if (info.value && !info.value.full) refresh()
    })
    .subscribe((status) => {
      subscribed = status === 'SUBSCRIBED'
      if (subscribed) {
        announce()
        refresh()
      }
    })

  const timer = setInterval(refresh, 10_000)
  const onVisible = () => document.visibilityState === 'visible' && refresh()
  document.addEventListener('visibilitychange', onVisible)
  refresh()

  onUnmounted(() => {
    clearInterval(timer)
    document.removeEventListener('visibilitychange', onVisible)
    supabase.removeChannel(channel)
  })

  return {
    game,
    info,
    error,
    busy,
    opponentOnline,
    join: () => action('join_game'),
    requestUndo: () => action('request_undo'),
    answerUndo: (accept) => action('answer_undo', { p_accept: accept }),
  }
}
