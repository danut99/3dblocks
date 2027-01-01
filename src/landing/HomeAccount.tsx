import { useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { FolderOpen, LogOut, UserRound } from 'lucide-react'
import { cloud, signInWithGoogle } from '../cloud'
import { navigate } from '../router'

export default function HomeAccount() {
  const [session, setSession] = useState<Session | null>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const subscription = cloud?.auth.onAuthStateChange((_event, next) => setSession(next)).data.subscription
    return () => subscription?.unsubscribe()
  }, [])

  const client = cloud
  if (!client || session === undefined) return null
  const signedIn = !!session && !session.user.is_anonymous

  const changeSignIn = async () => {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      if (signedIn) {
        const { error } = await client.auth.signOut({ scope: 'local' })
        if (error) throw error
      } else {
        await signInWithGoogle()
      }
    } catch {
      setError(signedIn ? 'Could not sign out. Try again.' : 'Google sign-in is unavailable. Try again.')
    } finally { setBusy(false) }
  }

  return signedIn ? (
    <>
      <button type="button" className="toy-btn" popoverTarget="home-account" aria-label="Account">
        <UserRound size={17} /> Account
      </button>
      <div id="home-account" className="intro-menu" popover="auto" aria-label="Account">
        <button type="button" onClick={() => navigate('/atelier')}><FolderOpen size={17} /> My Projects</button>
        <button type="button" disabled={busy} onClick={() => void changeSignIn()}><LogOut size={17} /> Sign out</button>
        {error && <p className="home-account-message" role="alert">{error}</p>}
      </div>
    </>
  ) : (
    <>
      <button type="button" className="toy-btn home-google-sign-in" disabled={busy} aria-label="Sign in with Google" onClick={() => void changeSignIn()}>
        <img src="/google-mark.webp" alt="" width={18} height={18} /> Sign in
      </button>
      {error && <p className="home-account-message home-account-error" role="alert">{error}</p>}
    </>
  )
}
