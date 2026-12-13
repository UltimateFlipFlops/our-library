import { useEffect, useState } from 'react'
import { supabase, supabaseConfigured } from './supabaseClient'
import AccountLibrary from './AccountLibrary'
import Library from './Library'
import Recommended from './Recommended'
import Import from './Import'

export default function App() {
  const [session, setSession] = useState(null)
  const [profile, setProfile] = useState(null)
  const [view, setView] = useState('personal')
  const [openBookId, setOpenBookId] = useState(null)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [message, setMessage] = useState('')
  const [messageType, setMessageType] = useState('error')
  const [authMode, setAuthMode] = useState('signin')
  const [authBusy, setAuthBusy] = useState(false)

  useEffect(() => {
    if (!supabase) return
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data: listener } = supabase.auth.onAuthStateChange((_event, s) =>
      setSession(s)
    )
    return () => listener.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (!session || !supabase) return
    let cancelled = false
    supabase
      .from('profiles')
      .select('role, library_key')
      .eq('id', session.user.id)
      .single()
      .then(({ data, error }) => {
        if (cancelled) return
        setProfile({
          userId: session.user.id,
          role: data?.role || '',
          libraryKey: data?.library_key || '',
          error: error?.message || '',
        })
      })
    return () => {
      cancelled = true
    }
  }, [session])

  const currentProfile =
    profile?.userId === session?.user.id ? profile : null
  const isAdmin = currentProfile?.role === 'admin'
  const libraryKey = currentProfile?.libraryKey || ''
  const profileError = currentProfile?.error || ''
  const libraryName =
    libraryKey === 'kats'
      ? "Kat's Library"
      : libraryKey === 'kass'
        ? "KK's Library"
        : 'Library'

  useEffect(() => {
    document.title = session ? libraryName : 'Library sign in'
  }, [session, libraryName])

  async function submitAuth(e) {
    e.preventDefault()
    setMessage('')
    setAuthBusy(true)
    try {
      const { data, error } =
        authMode === 'signup'
          ? await supabase.auth.signUp({
              email,
              password,
              options: {
                emailRedirectTo: `${window.location.origin}${window.location.pathname}`,
              },
            })
          : await supabase.auth.signInWithPassword({ email, password })

      if (error) throw error

      if (authMode === 'signup' && !data.session) {
        setMessage('Account created. Check your email for a confirmation link before signing in.')
        setMessageType('success')
      } else if (authMode === 'signup') {
        setMessage('Account created successfully.')
        setMessageType('success')
      }
    } catch (error) {
      setMessage(error.message || 'Unable to authenticate. Please try again.')
      setMessageType('error')
    } finally {
      setAuthBusy(false)
    }
  }

  function go(next) {
    setOpenBookId(null)
    setView(next)
  }

  if (!supabaseConfigured) {
    return (
      <div style={{ maxWidth: 520, margin: '4rem auto', padding: '0 1rem' }}>
        <h1>KK's Library</h1>
        <p>
          Configure <code>VITE_SUPABASE_URL</code> and{' '}
          <code>VITE_SUPABASE_PUBLISHABLE_KEY</code> in <code>.env.local</code>{' '}
          to connect this app to its new database.
        </p>
      </div>
    )
  }

  function openBook(id) {
    setOpenBookId(id)
    setView('library')
  }

  if (!session) {
    return (
      <div style={{ maxWidth: 360, margin: '4rem auto', padding: '0 1rem' }}>
        <h1>Library sign in</h1>
        <form onSubmit={submitAuth} style={{ display: 'grid', gap: 8 }}>
          <input
            type="email"
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            required
            disabled={authBusy}
          />
          <input
            type="password"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete={authMode === 'signup' ? 'new-password' : 'current-password'}
            minLength={authMode === 'signup' ? 6 : undefined}
            required
            disabled={authBusy}
          />
          <button type="submit" disabled={authBusy}>
            {authBusy
              ? 'Please wait...'
              : authMode === 'signup'
                ? 'Create account'
                : 'Sign in'}
          </button>
        </form>
        <button
          type="button"
          onClick={() => {
            setAuthMode(authMode === 'signup' ? 'signin' : 'signup')
            setMessage('')
          }}
          disabled={authBusy}
          style={{ marginTop: 8 }}
        >
          {authMode === 'signup'
            ? 'Already have an account? Sign in'
            : 'Create a new account'}
        </button>
        {authMode === 'signup' && (
          <p>Password must be at least 6 characters.</p>
        )}
        {message && (
          <p style={{ color: messageType === 'success' ? 'green' : 'tomato' }}>
            {message}
          </p>
        )}
      </div>
    )
  }

  return (
    <div style={{ width: '100%', maxWidth: 1600, margin: '2rem auto', padding: '0 1rem', boxSizing: 'border-box' }}>
      <h1>{libraryName}</h1>
      <div style={{ display: 'flex', gap: 8, justifyContent: 'center', marginBottom: 16 }}>
        <button onClick={() => go('personal')}>My library</button>
        <button onClick={() => go('library')}>Shared catalogue</button>
        <button onClick={() => go('recommended')}>Recommended</button>
        {isAdmin && <button onClick={() => go('import')}>Import</button>}
        <button onClick={() => supabase.auth.signOut()}>Sign out</button>
      </div>
      {profileError ? (
        <p style={{ color: 'tomato', textAlign: 'center' }}>
          Couldn't load your account profile: {profileError}
        </p>
      ) : (
        view === 'personal' &&
        (currentProfile ? (
          <AccountLibrary libraryKey={libraryKey} userId={session.user.id} />
        ) : (
          <p className="muted" style={{ textAlign: 'center' }}>
            Loading your account...
          </p>
        ))
      )}
      {view === 'library' && <Library userId={session.user.id} openBookId={openBookId} />}
      {view === 'recommended' && (
        <Recommended userId={session.user.id} onOpen={openBook} />
      )}
      {view === 'import' && isAdmin && <Import />}
    </div>
  )
}