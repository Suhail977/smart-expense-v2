import React, { useState, useEffect } from 'react'

const CAT_COLORS = { Food:'#1D9E75', Transport:'#378ADD', Shopping:'#D4537E', Education:'#7F77DD', Health:'#D85A30', Entertainment:'#BA7517', Other:'#888780' }
const today = () => new Date().toISOString().split('T')[0]

export default function AddExpense({ onSave, showToast, editItem }) {
  const [form, setForm] = useState({ name:'', amount:'', category:'Food', date:today(), notes:'', is_planned:false, type:'expense' })

  useEffect(() => {
    if (editItem && editItem.type !== 'income') {
      setForm({ ...editItem, amount: editItem.amount.toString() })
    }
  }, [editItem])

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }))

  const submit = async () => {
    if (!form.name || !form.amount || form.amount <= 0) { showToast('Enter valid name and amount', 'error'); return }
    await onSave({ ...form, amount: parseFloat(form.amount) })
    setForm({ name:'', amount:'', category:'Food', date:today(), notes:'', is_planned:false, type:'expense' })
  }

  return (
    <div className="card">
      <div className="card-title">{editItem ? '✏️ Edit Expense' : '➕ Add New Expense'}</div>
      <div className="form-grid">
        <div className="form-group"><label>Description</label><input placeholder="e.g. Lunch, Bus pass, Books" value={form.name} onChange={e=>set('name',e.target.value)} /></div>
        <div className="form-group"><label>Amount (₹)</label><input type="number" placeholder="e.g. 150" value={form.amount} onChange={e=>set('amount',e.target.value)} /></div>
        <div className="form-group">
          <label>Category</label>
          <select value={form.category} onChange={e=>set('category',e.target.value)}>
            {Object.keys(CAT_COLORS).map(c => <option key={c}>{c}</option>)}
          </select>
        </div>
        <div className="form-group"><label>Date</label><input type="date" value={form.date} onChange={e=>set('date',e.target.value)} /></div>
      </div>
      <div className="form-group"><label>Notes (optional)</label><textarea placeholder="What did you spend on? Any savings? Plans?" value={form.notes} onChange={e=>set('notes',e.target.value)} /></div>
      <div style={{ display:'flex', alignItems:'center', gap:10, padding:'10px 0' }}>
        <div style={{ position:'relative', width:42, height:24 }}>
          <input type="checkbox" id="planned" checked={form.is_planned} onChange={e=>set('is_planned',e.target.checked)} style={{ opacity:0, width:0, height:0 }} />
          <label htmlFor="planned" style={{ position:'absolute', inset:0, background:form.is_planned?'#f59e0b':'#ccc', borderRadius:12, cursor:'pointer', transition:'.3s' }}>
            <span style={{ position:'absolute', width:18, height:18, background:'white', borderRadius:'50%', top:3, left:form.is_planned?21:3, transition:'.3s' }}/>
          </label>
        </div>
        <span style={{ fontSize:14, color:'var(--muted)' }}>Mark as <strong>Pre-Planned</strong> (rent, EMI, subscriptions)</span>
      </div>
      <button className="btn btn-primary btn-full" onClick={submit} style={{ marginTop:8, padding:13, fontSize:15 }}>
        {editItem ? '✏️ Update Expense' : '+ Add Expense'}
      </button>
    </div>
  )
}
