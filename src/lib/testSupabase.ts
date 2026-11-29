import { supabase } from './supabase'

export async function testConnection() {
  const { data, error } = await supabase
    .from('mandis')
    .select('*')

  if (error) {
    console.error('Supabase Error:', error.message)
    return
  }

  console.log('Connected successfully!')
  console.log(data)
}