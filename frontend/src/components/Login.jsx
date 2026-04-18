import React, { useState } from 'react'

export default function Login({ API, onLogin }) {
  const [tab, setTab] = useState('login')
  const [form, setForm] = useState({ username: '', password: '' })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const submit = async () => {
    setError(''); setLoading(true)
    try {
      const res = await fetch(API + (tab === 'login' ? '/api/login' : '/api/register'), {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form)
      })
      const data = await res.json()
      if (data.success) onLogin(data.token, data.username)
      else setError(data.error)
    } catch { setError('Cannot connect to server. Make sure backend is running!') }
    setLoading(false)
  }

  return (
    <div style={{ minHeight: '100vh', background: 'linear-gradient(135deg,#667eea,#764ba2)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
      <div style={{ background: 'white', borderRadius: 20, padding: '40px 36px', width: '100%', maxWidth: 400, boxShadow: '0 20px 60px rgba(0,0,0,0.2)' }}>
        <div style={{ textAlign: 'center', marginBottom: 32 }}>
          <div style={{ fontSize: 48, marginBottom: 8 }}>💰</div>
          <h1 style={{ fontSize: 24, color: 'var(--primary)', fontWeight: 700 }}>Smart Expense Tracker</h1>
          <p style={{ fontSize: 13, color: 'var(--muted)', marginTop: 6 }}>Voice-powered AI expense tracking</p>
        </div>

        <div style={{ display: 'flex', background: '#f4f6fb', borderRadius: 10, padding: 4, marginBottom: 24 }}>
          {['login','register'].map(t => (
            <button key={t} onClick={() => setTab(t)} style={{ flex: 1, padding: '9px', background: tab === t ? 'white' : 'transparent', border: 'none', borderRadius: 8, color: tab === t ? 'var(--primary)' : '#888', fontWeight: 500, fontSize: 14, boxShadow: tab === t ? '0 2px 8px rgba(0,0,0,0.08)' : 'none', transition: 'all .2s' }}>
              {t === 'login' ? 'Login' : 'Register'}
            </button>
          ))}
        </div>

        <div className="form-group">
          <label>Username</label>
          <input placeholder="Your username" value={form.username} onChange={e => setForm(f => ({...f, username: e.target.value}))} />
        </div>
        <div className="form-group">
          <label>Password</label>
          <input type="password" placeholder="Min 4 characters" value={form.password}
            onChange={e => setForm(f => ({...f, password: e.target.value}))}
            onKeyDown={e => e.key === 'Enter' && submit()} />
        </div>

        {error && <div style={{ background: '#fff0f0', color: '#e53e3e', borderRadius: 8, padding: '10px 14px', fontSize: 13, marginBottom: 12 }}>{error}</div>}

        <button className="btn btn-primary btn-full" onClick={submit} disabled={loading} style={{ marginTop: 8, padding: 13, fontSize: 15 }}>
          {loading ? 'Please wait...' : (tab === 'login' ? 'Login' : 'Create Account')}
        </button>
      </div>
    </div>
  )
}
