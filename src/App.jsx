import { useEffect, useState } from 'react'
import { supabase, supabaseConfigured } from './supabaseClient'
import Library from './Library'
import Recommended from './Recommended'
import Checkouts from './Checkouts'
import Import from './Import'

export default function App() {
  const [session, setSession] = useState(null)
  const [isAdmin, setIsAdmin] = useState(false)
  const [view, setView] = useState('library')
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
    supabase
      .from('profiles')
      .select('role')
      .eq('id', session.user.id)
      .single()
      .then(({ data }) => setIsAdmin(data?.role === 'admin'))
  }, [session])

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
        <h1>KK's Library</h1>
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
      <h1>KK's Library</h1>
      <div style={{ display: 'flex', gap: 8, justifyContent: 'center', marginBottom: 16 }}>
        <button onClick={() => go('library')}>Library</button>
        <button onClick={() => go('recommended')}>Recommended</button>
        <button onClick={() => go('checkouts')}>Checkouts</button>
        {isAdmin && <button onClick={() => go('import')}>Import</button>}
        <button onClick={() => supabase.auth.signOut()}>Sign out</button>
      </div>
      {view === 'library' && (
        <Library userId={session.user.id} isAdmin={isAdmin} openBookId={openBookId} />
      )}
      {view === 'recommended' && (
        <Recommended userId={session.user.id} onOpen={openBook} />
      )}
      {view === 'checkouts' && <Checkouts userId={session.user.id} isAdmin={isAdmin} />}
      {view === 'import' && isAdmin && <Import />}
    </div>
  )
}