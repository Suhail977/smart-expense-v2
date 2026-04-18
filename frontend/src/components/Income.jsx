import React, { useState, useEffect } from 'react'

const today = () => new Date().toISOString().split('T')[0]

export default function Income({ onSave, showToast, editItem }) {
  const [form, setForm] = useState({
    name: '', amount: '', category: 'Income', date: today(),
    notes: '', sender: '', type: 'income'
  })

  useEffect(() => {
    if (editItem && editItem.type === 'income') {
      setForm({ ...editItem, amount: editItem.amount.toString() })
    }
  }, [editItem])

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }))

  const submit = async () => {
    if (!form.name || !form.amount || form.amount <= 0) {
      showToast('Enter valid description and amount', 'error'); return
    }
    await onSave({ ...form, amount: parseFloat(form.amount), type: 'income' })
    setForm({ name: '', amount: '', category: 'Income', date: today(), notes: '', sender: '', type: 'income' })
    showToast('📥 Income recorded!')
  }

  return (
    <div>
      <div className="card">
        <div className="card-title">{editItem ? '✏️ Edit Income' : '📥 Record Money Received'}</div>

        {/* Info box */}
        <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: 10, padding: '12px 16px', marginBottom: 18, fontSize: 13, color: '#166534', lineHeight: 1.6 }}>
          Use this to record money you <strong>received</strong> — UPI payments from friends, salary, refunds, cashback, or any money sent to you.
        </div>

        <div className="form-grid">
          <div className="form-group">
            <label>Description</label>
            <input placeholder="e.g. Rahul paid back, Salary, Refund from Amazon" value={form.name} onChange={e => set('name', e.target.value)} />
          </div>
          <div className="form-group">
            <label>Amount Received (₹)</label>
            <input type="number" placeholder="e.g. 500" value={form.amount} onChange={e => set('amount', e.target.value)} />
          </div>
          <div className="form-group">
            <label>Received From (optional)</label>
            <input placeholder="e.g. Rahul, Google Pay, Amazon" value={form.sender} onChange={e => set('sender', e.target.value)} />
          </div>
          <div className="form-group">
            <label>Date</label>
            <input type="date" value={form.date} onChange={e => set('date', e.target.value)} />
          </div>
        </div>

        <div className="form-group">
          <label>Category</label>
          <select value={form.category} onChange={e => set('category', e.target.value)}>
            <option value="Income">💰 General Income</option>
            <option value="UPI Received">📱 UPI Received</option>
            <option value="Salary">💼 Salary</option>
            <option value="Refund">🔄 Refund</option>
            <option value="Cashback">🎁 Cashback</option>
            <option value="Freelance">💻 Freelance</option>
            <option value="Gift">🎀 Gift</option>
            <option value="Other Income">📦 Other</option>
          </select>
        </div>

        <div className="form-group">
          <label>Notes (optional)</label>
          <textarea placeholder="e.g. Rahul paid back ₹500 for last week's dinner via Google Pay" value={form.notes} onChange={e => set('notes', e.target.value)} />
        </div>

        <button className="btn btn-success btn-full" onClick={submit} style={{ padding: 13, fontSize: 15, marginTop: 8 }}>
          {editItem ? '✏️ Update Income' : '📥 Save Income'}
        </button>
      </div>

      {/* UPI tip card */}
      <div className="card" style={{ background: '#fafafa', border: '1px dashed #d1d5db' }}>
        <div className="card-title">💡 UPI Transaction Tips</div>
        <div style={{ fontSize: 13, color: '#6b7280', lineHeight: 1.8 }}>
          <div>📱 <strong>Google Pay received</strong> → Select "UPI Received"</div>
          <div>📱 <strong>PhonePe received</strong> → Select "UPI Received"</div>
          <div>💼 <strong>Monthly salary credited</strong> → Select "Salary"</div>
          <div>🔄 <strong>Amazon/Flipkart refund</strong> → Select "Refund"</div>
          <div>🎁 <strong>Cashback from app</strong> → Select "Cashback"</div>
          <div style={{ marginTop: 10, padding: '8px 12px', background: '#fffbea', borderRadius: 8, color: '#92400e' }}>
            💡 Tip: Use the 🎤 voice button and say <em>"I received 500 from Rahul"</em> to auto-add income!
          </div>
        </div>
      </div>
    </div>
  )
}
