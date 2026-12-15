import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_KEY

// Без настроек приложение работает как раньше, только за одним компьютером
export const supabase = url && key ? createClient(url, key, { auth: { persistSession: false } }) : null

export async function rpc(name, args) {
  const { data, error } = await supabase.rpc(name, args)
  if (error) throw new Error(error.message)
  return data
}
