/// <reference types="vite/client" />
import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
export const cloud = url && key ? createClient(url, key, { auth: { flowType: 'pkce' } }) : null

export async function getPlaytestUser() {
  const client = cloud
  if (!client) return null

  const signIn = async () => {
    const { data: { session }, error } = await client.auth.getSession()
    if (error) return null
    if (session) return session.user
    const { data } = await client.auth.signInAnonymously()
    return data.session?.user ?? null
  }

  // Serialize the check and sign-in across tabs sharing the same browser session.
  return navigator.locks ? navigator.locks.request('blokvale.playtest.sign-in', signIn) : signIn()
}

export async function signInWithGoogle(redirect: '/' | '/atelier' | '/challenges' | '/meadow' | '/arena' = '/') {
  if (!cloud) return
  const { error } = await cloud.auth.signInWithOAuth({
    provider: 'google', options: { redirectTo: `${location.origin}${redirect}` },
  })
  if (error) throw error
}
