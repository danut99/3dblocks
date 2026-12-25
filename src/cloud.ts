/// <reference types="vite/client" />
import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
export const cloud = url && key ? createClient(url, key, { auth: { flowType: 'pkce' } }) : null

export async function signInWithGoogle() {
  if (!cloud) return
  const { error } = await cloud.auth.signInWithOAuth({
    provider: 'google', options: { redirectTo: `${location.origin}/atelier` },
  })
  if (error) throw error
}
