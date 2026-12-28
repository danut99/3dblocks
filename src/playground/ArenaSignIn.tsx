import { useState } from 'react'
import { cloud, signInWithGoogle } from '../cloud'

export const arenaReturnKey = 'blokvale.arena.return'
export const arenaCreateChallengePath = '/arena/friends/create'

export default function ArenaSignIn({ returnTo }: { returnTo?: string }) {
  const [status, setStatus] = useState<'idle' | 'pending' | 'error'>('idle')
  if (!cloud) return <p>Google sign-in is unavailable.</p>
  return <>
    <button className="toy-btn small lime" type="button" disabled={status === 'pending'} onClick={async () => {
      setStatus('pending')
      if (returnTo) sessionStorage.setItem(arenaReturnKey, returnTo)
      else sessionStorage.removeItem(arenaReturnKey)
      try { await signInWithGoogle('/arena') }
      catch {
        sessionStorage.removeItem(arenaReturnKey)
        setStatus('error')
      }
    }}>{status === 'pending' ? 'Opening Google…' : 'Sign in with Google'}</button>
    {status === 'error' && <p role="alert">Google sign-in is unavailable. Try again.</p>}
  </>
}
