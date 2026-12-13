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

  async function signIn(e) {
    e.preventDefault()
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    setMessage(error ? error.message : '')
  }

  function go(next) {
    setOpenBookId(null)
    setView(next)
  }

  if (!supabaseConfigured) {
    return (
      <div style={{ maxWidth: 520, margin: '4rem auto', padding: '0 1rem' }}>
        <h1>Our Library</h1>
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
        <h1>Our Library</h1>
        <form onSubmit={signIn} style={{ display: 'grid', gap: 8 }}>
          <input
            type="email"
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <input
            type="password"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <button type="submit">Sign in</button>
        </form>
        {message && <p style={{ color: 'tomato' }}>{message}</p>}
      </div>
    )
  }

  return (
    <div style={{ width: '100%', maxWidth: 1600, margin: '2rem auto', padding: '0 1rem', boxSizing: 'border-box' }}>
      <h1>Our Library</h1>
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