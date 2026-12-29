import { useState } from 'react'
import { cloud, signInWithGoogle } from '../cloud'

export const arenaReturnKey = 'blokvale.arena.return'
export const arenaCreateChallengePath = '/arena/friends/create'

export default function ArenaSignIn({ returnTo, label = 'Sign in with Google', beforeSignIn }: {
  returnTo?: string; label?: string; beforeSignIn?: () => void
}) {
  const [status, setStatus] = useState<'idle' | 'pending' | 'error'>('idle')
  if (!cloud) return <p>Google sign-in is unavailable.</p>
  return <>
    <button className="toy-btn small lime" type="button" disabled={status === 'pending'} onClick={async () => {
      setStatus('pending')
      try {
        beforeSignIn?.()
        if (returnTo) sessionStorage.setItem(arenaReturnKey, returnTo)
        else sessionStorage.removeItem(arenaReturnKey)
        await signInWithGoogle('/arena')
      }
      catch {
        try { sessionStorage.removeItem(arenaReturnKey) } catch { /* Storage is unavailable. */ }
        setStatus('error')
      }
    }}>{status === 'pending' ? 'Opening Google…' : label}</button>
    {status === 'error' && <p role="alert">Google sign-in is unavailable. Try again.</p>}
  </>
}
