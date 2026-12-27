import { useState } from 'react'
import { cloud } from '../cloud'
import { signInForLessons } from './useLessonProgress'

export default function LessonSignIn({ primary = false }: { primary?: boolean }) {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')

  const signIn = async () => {
    setPending(true)
    setError('')
    try {
      await signInForLessons()
    } catch {
      setPending(false)
      setError('Google sign-in is unavailable. Try again.')
    }
  }

  return (
    <div>
      {cloud
        ? <button type="button" className={`toy-btn${primary ? ' lime' : ''}`} onClick={() => void signIn()} disabled={pending}>
          {pending ? 'Opening Google…' : 'Continue with Google'}
        </button>
        : <p className="card-body">Account sign-in is unavailable here.</p>}
      {error && <p className="card-body" role="status">{error}</p>}
    </div>
  )
}
