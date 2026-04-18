import React, { useState, useEffect } from 'react'
import { Pie, Line, Bar } from 'react-chartjs-2'
import { Chart as ChartJS, ArcElement, Tooltip, Legend, LineElement, PointElement, LinearScale, CategoryScale, BarElement } from 'chart.js'
ChartJS.register(ArcElement, Tooltip, Legend, LineElement, PointElement, LinearScale, CategoryScale, BarElement)

const CAT_COLORS = { Food:'#1D9E75', Transport:'#378ADD', Shopping:'#D4537E', Education:'#7F77DD', Health:'#D85A30', Entertainment:'#BA7517', Other:'#888780', Income:'#22c55e', 'UPI Received':'#16a34a', Salary:'#0ea5e9', Refund:'#8b5cf6', Cashback:'#f59e0b', Freelance:'#ec4899', Gift:'#ef4444', 'Other Income':'#64748b' }
const today = () => new Date().toISOString().split('T')[0]
const fmt = (n) => '₹' + Number(n).toLocaleString('en-IN')

// ── DASHBOARD ─────────────────────────────────────────────
export function Dashboard({ expenses, apiFetch, showToast }) {
  const [budget, setBudget] = useState(0)
  const [budgetInput, setBudgetInput] = useState('')
  const now = new Date()
  const onlyExpenses = expenses.filter(e => e.type !== 'income')
  const onlyIncome = expenses.filter(e => e.type === 'income')
  const total = onlyExpenses.reduce((s,e) => s+e.amount, 0)
  const totalIncome = onlyIncome.reduce((s,e) => s+e.amount, 0)
  const monthly = onlyExpenses.filter(e => e.date.startsWith(now.toISOString().slice(0,7))).reduce((s,e) => s+e.amount, 0)
  const days = new Set(expenses.map(e=>e.date)).size
  const net = totalIncome - total

  useEffect(() => {
    apiFetch('/api/budget?month='+now.toISOString().slice(0,7)).then(d => { setBudget(d.amount); setBudgetInput(d.amount||'') })
  }, [])

  const saveBudget = async () => {
    await apiFetch('/api/budget', { method:'POST', body: JSON.stringify({ month: now.toISOString().slice(0,7), amount: parseFloat(budgetInput) }) })
    setBudget(parseFloat(budgetInput)); showToast('🎯 Budget set!')
  }

  const catTotals = {}
  onlyExpenses.forEach(e => { catTotals[e.category] = (catTotals[e.category]||0)+e.amount })
  const cats = Object.keys(catTotals)
  const pct = budget > 0 ? Math.min(100, Math.round(monthly/budget*100)) : 0

  return (
    <div>
      {/* Metrics */}
      <div style={{ display:'grid', gridTemplateColumns:'repeat(4,1fr)', gap:14, marginBottom:20 }}>
        {[
          ['Total Spent', fmt(total), '#ef4444'],
          ['Total Received', fmt(totalIncome), '#22c55e'],
          ['Net Balance', fmt(net), net>=0?'#22c55e':'#ef4444'],
          ['Avg/Day', fmt(days?Math.round(total/days):0), '#f59e0b']
        ].map(([l,v,c]) => (
          <div key={l} style={{ background:'white', borderRadius:12, padding:18, textAlign:'center', boxShadow:'var(--shadow)' }}>
            <div style={{ fontSize:12, color:'var(--muted)', marginBottom:6 }}>{l}</div>
            <div style={{ fontSize:22, fontWeight:700, color:c }}>{v}</div>
          </div>
        ))}
      </div>

      {/* Budget */}
      <div className="card">
        <div className="card-title">🎯 Monthly Budget</div>
        <div style={{ display:'flex', gap:10, marginBottom:12 }}>
          <input type="number" placeholder="Set monthly budget (₹)" value={budgetInput} onChange={e=>setBudgetInput(e.target.value)} />
          <button className="btn btn-primary" onClick={saveBudget}>Set</button>
        </div>
        <div style={{ display:'flex', justifyContent:'space-between', fontSize:13, color:'var(--muted)', marginBottom:6 }}>
          <span>Spent: <strong style={{color:'#ef4444'}}>{fmt(monthly)}</strong></span>
          <span>Budget: <strong>{fmt(budget)}</strong></span>
          {budget>0 && <span style={{color: pct>=100?'#ef4444':'#22c55e', fontWeight:600}}>{pct>=100 ? fmt(monthly-budget)+' over!' : fmt(budget-monthly)+' left'}</span>}
        </div>
        <div style={{ background:'#f0f0f0', borderRadius:8, height:10 }}>
          <div style={{ height:10, borderRadius:8, background: pct>=100?'#ef4444':'var(--primary)', width:pct+'%', transition:'width .5s' }}/>
        </div>
      </div>

      {/* Chart */}
      {cats.length > 0 && (
        <div className="card">
          <div className="card-title">📊 Spending by Category</div>
          <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:20, alignItems:'center' }}>
            <div style={{ position:'relative', height:220 }}>
              <Pie data={{ labels:cats, datasets:[{ data:cats.map(c=>catTotals[c]), backgroundColor:cats.map(c=>CAT_COLORS[c]||'#888'), borderWidth:0 }] }}
                options={{ responsive:true, maintainAspectRatio:false, plugins:{ legend:{display:false} } }} />
            </div>
            <div style={{ display:'flex', flexDirection:'column', gap:10 }}>
              {cats.map(c => (
                <div key={c} style={{ display:'flex', alignItems:'center', gap:10 }}>
                  <div style={{ width:12, height:12, borderRadius:3, background:CAT_COLORS[c]||'#888', flexShrink:0 }}/>
                  <div><div style={{ fontSize:13, fontWeight:500 }}>{c}</div><div style={{ fontSize:12, color:'var(--muted)' }}>{fmt(catTotals[c])} · {Math.round(catTotals[c]/total*100)}%</div></div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

// ── DAY VIEW ──────────────────────────────────────────────
export function DayView({ apiFetch, onDelete, onEdit }) {
  const [days, setDays] = useState([])
  useEffect(() => { apiFetch('/api/expenses/by-day').then(d => setDays([...d].reverse())) }, [])

  if (!days.length) return <div style={{ textAlign:'center', padding:60, color:'var(--muted)' }}>No transactions yet!</div>

  return (
    <div>
      {days.map(d => (
        <div key={d.date} style={{ background:'white', borderRadius:14, marginBottom:16, overflow:'hidden', boxShadow:'var(--shadow)' }}>
          <div style={{ background:'var(--primary)', color:'white', padding:'12px 18px', display:'flex', justifyContent:'space-between', alignItems:'center' }}>
            <div>
              <div style={{ fontWeight:700, fontSize:15 }}>Day {d.day_number}</div>
              <div style={{ fontSize:12, opacity:.8 }}>{new Date(d.date+'T00:00:00').toLocaleDateString('en-IN',{weekday:'long',day:'numeric',month:'long',year:'numeric'})}</div>
            </div>
            <div style={{ textAlign:'right' }}>
              <div style={{ fontSize:14, fontWeight:700 }}>📤 {fmt(d.total_expense||0)}</div>
              {d.total_income>0 && <div style={{ fontSize:13, color:'#86efac' }}>📥 {fmt(d.total_income)}</div>}
            </div>
          </div>
          <div style={{ padding:'0 18px' }}>
            {d.expenses.map(e => (
              <div key={e.id} style={{ display:'flex', alignItems:'center', justifyContent:'space-between', padding:'11px 0', borderBottom:'1px solid #f5f5f5', background: e.type==='income'?'#f0fdf4':'transparent' }}>
                <div style={{ display:'flex', alignItems:'center', gap:10 }}>
                  <div style={{ width:9, height:9, borderRadius:'50%', background: e.type==='income'?'#22c55e':(CAT_COLORS[e.category]||'#888'), flexShrink:0 }}/>
                  <div>
                    <div style={{ fontWeight:500, fontSize:14 }}>
                      {e.name}
                      {e.type==='income' && <span style={{ background:'#dcfce7', color:'#166534', fontSize:11, padding:'2px 8px', borderRadius:10, fontWeight:600, marginLeft:6 }}>📥 Income</span>}
                      {e.type!=='income' && e.is_planned && <span className="badge badge-planned" style={{marginLeft:6}}>Planned</span>}
                      {e.raw_transcript && <span className="badge badge-voice" style={{marginLeft:4}}>🎤</span>}
                    </div>
                    <div style={{ fontSize:12, color:'var(--muted)', marginTop:2 }}>
                      {e.category}{e.sender ? ` · From: ${e.sender}` : ''}
                    </div>
                    {e.notes && <div style={{ fontSize:12, color:'#888', marginTop:3, fontStyle:'italic' }}>📝 {e.notes}</div>}
                  </div>
                </div>
                <div style={{ display:'flex', alignItems:'center', gap:6 }}>
                  <span style={{ fontWeight:700, color: e.type==='income'?'#22c55e':'#ef4444', fontSize:14 }}>
                    {e.type==='income'?'+':'-'}{fmt(e.amount)}
                  </span>
                  <button onClick={() => onEdit(e)} style={{ background:'#eef2ff', border:'none', color:'var(--primary)', fontSize:12, padding:'4px 8px', borderRadius:6, cursor:'pointer' }}>✏️</button>
                  <button onClick={() => onDelete(e.id)} style={{ background:'none', border:'none', color:'#ddd', fontSize:15, padding:'3px 6px', borderRadius:4, cursor:'pointer' }}>✕</button>
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}

// ── CHARTS ────────────────────────────────────────────────
export function Charts({ expenses }) {
  const [pieDate, setPieDate] = useState(today())
  const [lineMonth, setLineMonth] = useState(today().slice(0,7))

  const dayExp = expenses.filter(e => e.date === pieDate)
  const catTotals = {}
  dayExp.filter(e=>e.type!=='income').forEach(e => { catTotals[e.category] = (catTotals[e.category]||0)+e.amount })
  const cats = Object.keys(catTotals)
  const pieTotal = Object.values(catTotals).reduce((s,v)=>s+v,0)

  const monthExp = expenses.filter(e => e.date.startsWith(lineMonth) && e.type!=='income')
  const monthInc = expenses.filter(e => e.date.startsWith(lineMonth) && e.type==='income')
  const [yr,mo] = lineMonth.split('-').map(Number)
  const daysInMonth = new Date(yr,mo,0).getDate()
  const byDay = {}, byDayInc = {}
  monthExp.forEach(e => { byDay[e.date]=(byDay[e.date]||0)+e.amount })
  monthInc.forEach(e => { byDayInc[e.date]=(byDayInc[e.date]||0)+e.amount })
  const lineLabels = Array.from({length:daysInMonth},(_,i)=>i+1)
  const lineVals = lineLabels.map(d => parseFloat((byDay[`${lineMonth}-${String(d).padStart(2,'0')}`]||0).toFixed(2)))
  const lineIncVals = lineLabels.map(d => parseFloat((byDayInc[`${lineMonth}-${String(d).padStart(2,'0')}`]||0).toFixed(2)))
  const lineTotal = lineVals.reduce((s,v)=>s+v,0)
  const lineMax = Math.max(...lineVals,0)

  return (
    <div>
      <div className="card">
        <div className="card-title">🥧 Daily Expense Pie Chart</div>
        <div style={{ display:'flex', alignItems:'center', gap:12, marginBottom:16 }}>
          <input type="date" value={pieDate} onChange={e=>setPieDate(e.target.value)} style={{ width:180 }} />
          <span style={{ fontSize:13, color:'var(--muted)' }}>{dayExp.length?`Day ${dayExp[0]?.day_number} · ${dayExp.length} transactions`:'No transactions this day'}</span>
        </div>
        {cats.length > 0 ? (
          <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:20, alignItems:'center' }}>
            <div style={{ position:'relative', height:240 }}>
              <Pie data={{ labels:cats, datasets:[{ data:cats.map(c=>catTotals[c]), backgroundColor:cats.map(c=>CAT_COLORS[c]||'#888'), borderWidth:2, borderColor:'#fff' }] }}
                options={{ responsive:true, maintainAspectRatio:false, plugins:{ legend:{display:false} } }} />
            </div>
            <div>
              {cats.map(c=>(
                <div key={c} style={{ display:'flex', alignItems:'center', gap:10, marginBottom:10 }}>
                  <div style={{ width:12, height:12, borderRadius:3, background:CAT_COLORS[c], flexShrink:0 }}/>
                  <div><div style={{ fontSize:13, fontWeight:500 }}>{c}</div><div style={{ fontSize:12, color:'var(--muted)' }}>{fmt(catTotals[c])} · {Math.round(catTotals[c]/pieTotal*100)}%</div></div>
                </div>
              ))}
              <div style={{ marginTop:16, paddingTop:16, borderTop:'1px solid #f0f0f0' }}>
                <div style={{ fontSize:13, color:'var(--muted)' }}>Day total spent</div>
                <div style={{ fontSize:24, fontWeight:700, color:'#ef4444' }}>{fmt(pieTotal)}</div>
              </div>
            </div>
          </div>
        ) : <div style={{ textAlign:'center', padding:40, color:'var(--muted)' }}>No expenses on this day</div>}
      </div>

      <div className="card">
        <div className="card-title">📈 Monthly Line Chart (Expense vs Income)</div>
        <div style={{ display:'flex', alignItems:'center', gap:12, marginBottom:16 }}>
          <input type="month" value={lineMonth} onChange={e=>setLineMonth(e.target.value)} style={{ width:180 }} />
          <span style={{ fontSize:13, color:'var(--muted)' }}>Total spent: {fmt(lineTotal)}</span>
        </div>
        <div style={{ position:'relative', height:280 }}>
          <Line data={{
            labels: lineLabels,
            datasets: [
              { label:'Expenses', data:lineVals, borderColor:'#ef4444', backgroundColor:'rgba(239,68,68,0.06)', borderWidth:2.5, pointRadius:lineVals.map(v=>v>0?4:2), tension:0.4, fill:true },
              { label:'Income', data:lineIncVals, borderColor:'#22c55e', backgroundColor:'rgba(34,197,94,0.06)', borderWidth:2.5, pointRadius:lineIncVals.map(v=>v>0?4:2), tension:0.4, fill:true }
            ]
          }} options={{ responsive:true, maintainAspectRatio:false, plugins:{ legend:{display:true}, tooltip:{ callbacks:{ label:ctx=>` ${fmt(ctx.raw)}` } } }, scales:{ x:{title:{display:true,text:'Day of Month'}}, y:{beginAtZero:true, ticks:{callback:v=>'₹'+v}} } }} />
        </div>
        <div style={{ display:'grid', gridTemplateColumns:'repeat(3,1fr)', gap:12, marginTop:16 }}>
          {[['Month Spent',fmt(lineTotal),'#ef4444'],['Highest Day',fmt(lineMax),'#f59e0b'],['Daily Avg',fmt(lineVals.filter(v=>v>0).length?Math.round(lineTotal/lineVals.filter(v=>v>0).length):0),'#4f46e5']].map(([l,v,c])=>(
            <div key={l} style={{ background:'#f8f9ff', borderRadius:10, padding:14, textAlign:'center' }}>
              <div style={{ fontSize:12, color:'var(--muted)', marginBottom:4 }}>{l}</div>
              <div style={{ fontSize:18, fontWeight:700, color:c }}>{v}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

// ── NOTES ─────────────────────────────────────────────────
export function Notes({ apiFetch, showToast }) {
  const [date, setDate] = useState(today())
  const [note, setNote] = useState('')
  useEffect(() => { apiFetch('/api/notes?date='+date).then(d=>setNote(d.note||'')) }, [date])
  const save = async () => { await apiFetch('/api/notes',{method:'POST',body:JSON.stringify({date,note})}); showToast('📝 Note saved!') }
  return (
    <div className="card">
      <div className="card-title">📝 Daily Notes & Planning</div>
      <div style={{ display:'flex', gap:12, marginBottom:16 }}>
        <input type="date" value={date} onChange={e=>setDate(e.target.value)} style={{ flex:1 }} />
      </div>
      <div className="form-group"><label>Your notes, plans, diary for this day</label>
        <textarea value={note} onChange={e=>setNote(e.target.value)} style={{ minHeight:160 }} placeholder="Today I received... Tomorrow I plan to spend... I want to save ₹..." />
      </div>
      <button className="btn btn-primary btn-full" onClick={save}>💾 Save Note</button>
    </div>
  )
}

// ── STATS ─────────────────────────────────────────────────
export function Stats({ apiFetch, expenses }) {
  const [stats, setStats] = useState(null)
  useEffect(() => { apiFetch('/api/stats').then(setStats) }, [expenses])
  if (!stats) return <div style={{ textAlign:'center', padding:40, color:'var(--muted)' }}>Loading...</div>

  const byDay={}
  expenses.filter(e=>e.type!=='income').forEach(e=>{byDay[e.date]=(byDay[e.date]||0)+e.amount})
  const sortedDates=Object.keys(byDay).sort()
  const trendLabels=sortedDates.map(d=>'Day '+expenses.find(e=>e.date===d)?.day_number)
  const trendVals=sortedDates.map(d=>byDay[d])

  return (
    <div>
      <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:16, marginBottom:20 }}>
        {[
          ['Total Spent', fmt(stats.total), '#ef4444', 'All time'],
          ['Total Received', fmt(stats.total_income||0), '#22c55e', 'All time'],
          ['Net Balance', fmt(stats.net||0), (stats.net||0)>=0?'#22c55e':'#ef4444', (stats.net||0)>=0?'You are in profit!':'You spent more than received'],
          ['Days Tracked', stats.days, '#4f46e5', 'Active days'],
          ['Avg Per Day', fmt(stats.avg_per_day), '#f59e0b', 'Daily spending'],
          ['Top Category', stats.top_category?.name||'—', '#1D9E75', stats.top_category?fmt(stats.top_category.amount)+' total':''],
        ].map(([l,v,c,sub])=>(
          <div key={l} style={{ background:'#f8f9ff', borderRadius:12, padding:16, borderLeft:'4px solid '+c }}>
            <div style={{ fontSize:12, color:'var(--muted)', marginBottom:4 }}>{l}</div>
            <div style={{ fontSize:20, fontWeight:700, color:c }}>{v}</div>
            {sub && <div style={{ fontSize:12, color:'#aaa', marginTop:4 }}>{sub}</div>}
          </div>
        ))}
      </div>
      {trendLabels.length > 0 && (
        <div className="card">
          <div className="card-title">📅 Spending Trend</div>
          <div style={{ position:'relative', height:260 }}>
            <Bar data={{ labels:trendLabels, datasets:[{ label:'Spent', data:trendVals, backgroundColor:'#818cf8', borderRadius:6, borderSkipped:false }] }}
              options={{ responsive:true, maintainAspectRatio:false, plugins:{ legend:{display:false}, tooltip:{callbacks:{label:ctx=>` ${fmt(ctx.raw)}`}} }, scales:{ y:{ beginAtZero:true, ticks:{ callback:v=>'₹'+v } } } }} />
          </div>
        </div>
      )}
    </div>
  )
}
