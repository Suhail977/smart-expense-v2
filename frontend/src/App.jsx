import React, { useState, useEffect, useCallback } from 'react'
import Login from './components/Login.jsx'
import Dashboard from './components/Dashboard.jsx'
import AddExpense from './components/AddExpense.jsx'
import DayView from './components/DayView.jsx'
import Charts from './components/Charts.jsx'
import Notes from './components/Notes.jsx'
import Stats from './components/Stats.jsx'
import VoiceWidget from './components/VoiceWidget.jsx'
import Income from './components/Income.jsx'

const API = 'http://localhost:3001'

export default function App() {
  const [token, setToken] = useState(localStorage.getItem('token') || '')
  const [username, setUsername] = useState(localStorage.getItem('username') || '')
  const [tab, setTab] = useState('dashboard')
  const [expenses, setExpenses] = useState([])
  const [toast, setToast] = useState(null)
  const [editItem, setEditItem] = useState(null)

  const showToast = useCallback((msg, type = 'success') => {
    setToast({ msg, type })
    setTimeout(() => setToast(null), 2800)
  }, [])

  const apiFetch = useCallback(async (path, opts = {}) => {
    const res = await fetch(API + path, {
      ...opts,
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token, ...opts.headers }
    })
    return res.json()
  }, [token])

  const loadExpenses = useCallback(async () => {
    if (!token) return
    const data = await apiFetch('/api/expenses')
    if (Array.isArray(data)) setExpenses(data)
  }, [token, apiFetch])

  useEffect(() => { loadExpenses() }, [loadExpenses])

  const handleLogin = (tok, uname) => {
    localStorage.setItem('token', tok)
    localStorage.setItem('username', uname)
    setToken(tok); setUsername(uname)
  }

  const handleLogout = () => {
    localStorage.clear()
    setToken(''); setUsername(''); setExpenses([])
  }

  const handleVoiceExpense = async (transcript) => {
    const parsed = await apiFetch('/api/expenses/parse', { method: 'POST', body: JSON.stringify({ transcript }) })
    if (parsed.ambiguous) { showToast('🤔 ' + parsed.message, 'error'); return null }
    return parsed
  }

  const saveExpense = async (expense) => {
    if (expense.id) {
      await apiFetch('/api/expenses/' + expense.id, { method: 'PUT', body: JSON.stringify(expense) })
      showToast('✅ Updated!')
    } else {
      await apiFetch('/api/expenses', { method: 'POST', body: JSON.stringify(expense) })
      showToast('✅ Added!')
    }
    setEditItem(null)
    loadExpenses()
  }

  const deleteExpense = async (id) => {
    await apiFetch('/api/expenses/' + id, { method: 'DELETE' })
    loadExpenses()
    showToast('Deleted')
  }

  const handleEdit = (item) => {
    setEditItem(item)
    setTab(item.type === 'income' ? 'income' : 'add')
  }

  if (!token) return <Login API={API} onLogin={handleLogin} />

  const tabs = [
    { id: 'dashboard', label: '📊 Dashboard' },
    { id: 'add', label: '➕ Expense' },
    { id: 'income', label: '📥 Income' },
    { id: 'dayview', label: '📅 Day View' },
    { id: 'charts', label: '📈 Charts' },
    { id: 'notes', label: '📝 Notes' },
    { id: 'stats', label: '🏆 Stats' },
  ]

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)' }}>
      <header style={{ background: 'var(--primary)', color: 'white', padding: '14px 24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', position: 'sticky', top: 0, zIndex: 100, boxShadow: '0 2px 12px rgba(79,70,229,0.3)' }}>
        <h1 style={{ fontSize: 20, fontWeight: 700 }}>💰 Smart Expense Tracker</h1>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, fontSize: 13 }}>
          <div style={{ width: 34, height: 34, borderRadius: '50%', background: 'rgba(255,255,255,0.25)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: 15 }}>
            {username[0]?.toUpperCase()}
          </div>
          <span>{username}</span>
          <button onClick={handleLogout} style={{ background: 'rgba(255,255,255,0.15)', border: '1px solid rgba(255,255,255,0.3)', color: 'white', padding: '5px 12px', borderRadius: 6, fontSize: 12 }}>Logout</button>
        </div>
      </header>

      <nav style={{ background: 'white', display: 'flex', borderBottom: '2px solid #eee', padding: '0 24px', boxShadow: '0 1px 4px rgba(0,0,0,0.05)', overflowX: 'auto' }}>
        {tabs.map(t => (
          <button key={t.id} onClick={() => { setTab(t.id); setEditItem(null); }} style={{ padding: '13px 16px', background: 'none', border: 'none', borderBottom: tab === t.id ? '2px solid var(--primary)' : '2px solid transparent', marginBottom: -2, color: tab === t.id ? 'var(--primary)' : '#888', fontWeight: 500, fontSize: 14, whiteSpace: 'nowrap', transition: 'all .2s' }}>
            {t.label}
          </button>
        ))}
      </nav>

      <VoiceWidget onVoiceExpense={handleVoiceExpense} onSave={saveExpense} showToast={showToast} />

      <main style={{ maxWidth: 1100, margin: '24px auto', padding: '0 20px' }}>
        {tab === 'dashboard' && <Dashboard expenses={expenses} apiFetch={apiFetch} showToast={showToast} />}
        {tab === 'add' && <AddExpense onSave={saveExpense} showToast={showToast} editItem={editItem} />}
        {tab === 'income' && <Income onSave={saveExpense} showToast={showToast} editItem={editItem} />}
        {tab === 'dayview' && <DayView apiFetch={apiFetch} onDelete={deleteExpense} onEdit={handleEdit} />}
        {tab === 'charts' && <Charts expenses={expenses} />}
        {tab === 'notes' && <Notes apiFetch={apiFetch} showToast={showToast} />}
        {tab === 'stats' && <Stats apiFetch={apiFetch} expenses={expenses} />}
      </main>

      {toast && <div className={`toast toast-${toast.type}`}>{toast.msg}</div>}
    </div>
  )
}
