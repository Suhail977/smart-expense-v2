import express from 'express';
import sqlite3 from 'sqlite3';
import { open } from 'sqlite';
import cors from 'cors';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { fileURLToPath } from 'url';
import path from 'path';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = 3001;
const JWT_SECRET = 'smart_expense_jwt_secret_2024';

app.use(cors({ origin: 'http://localhost:5173', credentials: true }));
app.use(express.json());

let db;
async function initDB() {
  db = await open({ filename: 'expenses.db', driver: sqlite3.Database });
  await db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS expenses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      day_number INTEGER NOT NULL DEFAULT 1,
      amount REAL NOT NULL,
      category TEXT NOT NULL,
      name TEXT NOT NULL,
      date TEXT NOT NULL,
      notes TEXT DEFAULT '',
      is_planned INTEGER DEFAULT 0,
      raw_transcript TEXT DEFAULT '',
      status TEXT DEFAULT 'completed',
      type TEXT DEFAULT 'expense',
      sender TEXT DEFAULT '',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS daily_notes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      date TEXT NOT NULL,
      note TEXT NOT NULL,
      UNIQUE(user_id, date)
    );
    CREATE TABLE IF NOT EXISTS budgets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      month TEXT NOT NULL,
      amount REAL NOT NULL,
      UNIQUE(user_id, month)
    );
  `);

  // Add new columns if they don't exist (for existing databases)
  try { await db.run("ALTER TABLE expenses ADD COLUMN type TEXT DEFAULT 'expense'"); } catch {}
  try { await db.run("ALTER TABLE expenses ADD COLUMN sender TEXT DEFAULT ''"); } catch {}

  console.log('✅ Database ready');
}

function auth(req, res, next) {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'Not authenticated' });
  try { req.user = jwt.verify(token, JWT_SECRET); next(); }
  catch { res.status(401).json({ error: 'Invalid token' }); }
}

async function getDayNumber(userId, expenseDate) {
  const first = await db.get('SELECT MIN(date) as first_date FROM expenses WHERE user_id=?', userId);
  if (!first?.first_date) return 1;
  return Math.floor((new Date(expenseDate) - new Date(first.first_date)) / 86400000) + 1;
}

// ── AUTH ──────────────────────────────────────────────────
app.post('/api/register', async (req, res) => {
  const { username, password } = req.body;
  if (!username || !password || password.length < 4)
    return res.status(400).json({ error: 'Username required, password min 4 chars' });
  try {
    const hash = bcrypt.hashSync(password, 10);
    const result = await db.run('INSERT INTO users (username, password) VALUES (?,?)', username, hash);
    const token = jwt.sign({ id: result.lastID, username }, JWT_SECRET, { expiresIn: '7d' });
    res.json({ success: true, token, username });
  } catch { res.status(409).json({ error: 'Username already taken' }); }
});

app.post('/api/login', async (req, res) => {
  const { username, password } = req.body;
  const user = await db.get('SELECT * FROM users WHERE username=?', username);
  if (!user || !bcrypt.compareSync(password, user.password))
    return res.status(401).json({ error: 'Invalid username or password' });
  const token = jwt.sign({ id: user.id, username: user.username }, JWT_SECRET, { expiresIn: '7d' });
  res.json({ success: true, token, username: user.username });
});

// ── NLP PARSER ────────────────────────────────────────────
function parseExpenseFromText(text) {
  const lower = text.toLowerCase();
  const wordNums = {zero:0,one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,
    ten:10,eleven:11,twelve:12,thirteen:13,fourteen:14,fifteen:15,sixteen:16,seventeen:17,
    eighteen:18,nineteen:19,twenty:20,thirty:30,forty:40,fifty:50,sixty:60,seventy:70,
    eighty:80,ninety:90,hundred:100,thousand:1000};

  let amount = null;
  const amtMatch = lower.match(/₹?\s*(\d+(?:\.\d+)?)\s*k?\b/);
  if (amtMatch) { amount = parseFloat(amtMatch[1]); if (lower.match(/\d+k\b/)) amount *= 1000; }
  else { for (const [w,v] of Object.entries(wordNums)) { if (lower.includes(w)) { amount=v; break; } } }

  if (!amount) return { ambiguous: true, message: "I couldn't find the amount. How much?" };

  // Detect if it's income
  const incomeKeywords = ['received','receive','got','get','earned','earn','sent me','paid me','transferred me','upi received','credited'];
  const isIncome = incomeKeywords.some(k => lower.includes(k));

  const catMap = {
    Food: ['food','lunch','dinner','breakfast','eat','restaurant','cafe','coffee','tea','snack','meal','biryani','pizza','chai','hotel','canteen','zomato','swiggy'],
    Transport: ['bus','auto','cab','uber','ola','train','metro','petrol','fuel','bike','travel','ticket','transport'],
    Shopping: ['shop','buy','bought','purchase','clothes','shirt','shoes','amazon','flipkart','mall'],
    Education: ['book','course','college','fee','tuition','class','study','pen','notebook','stationery'],
    Health: ['medicine','doctor','hospital','pharmacy','health','tablet','medical','clinic'],
    Entertainment: ['movie','film','game','netflix','spotify','music','concert','party'],
    Income: ['received','receive','got','earned','salary','payment','refund','cashback'],
  };

  let category = isIncome ? 'Income' : 'Other';
  if (!isIncome) {
    for (const [cat, keywords] of Object.entries(catMap)) {
      if (keywords.some(k => lower.includes(k))) { category = cat; break; }
    }
  }

  let name = text.replace(/₹?\s*\d+(?:\.\d+)?k?\s*/gi,'')
    .replace(/\b(i|spent|spend|paid|pay|bought|received|receive|got|for|on|the|a|an|my|rupees?|rs\.?)\b/gi,'')
    .replace(/\s+/g,' ').trim();
  if (!name || name.length < 2) name = isIncome ? 'Money received' : category + ' expense';
  name = name.charAt(0).toUpperCase() + name.slice(1);

  let date = new Date().toISOString().split('T')[0];
  if (lower.includes('yesterday')) { const d=new Date(); d.setDate(d.getDate()-1); date=d.toISOString().split('T')[0]; }

  return { amount, category, name, date, notes: `Voice: "${text}"`, status: 'completed', type: isIncome ? 'income' : 'expense' };
}

app.post('/api/expenses/parse', auth, (req, res) => {
  const { transcript } = req.body;
  if (!transcript) return res.status(400).json({ error: 'No transcript' });
  res.json(parseExpenseFromText(transcript));
});

// ── EXPENSES ──────────────────────────────────────────────
app.get('/api/expenses', auth, async (req, res) => {
  const expenses = await db.all('SELECT * FROM expenses WHERE user_id=? ORDER BY date DESC, id DESC', req.user.id);
  res.json(expenses);
});

app.get('/api/expenses/by-day', auth, async (req, res) => {
  const expenses = await db.all('SELECT * FROM expenses WHERE user_id=? ORDER BY date ASC, id ASC', req.user.id);
  const days = {};
  for (const e of expenses) {
    if (!days[e.date]) days[e.date] = { date:e.date, day_number:e.day_number, expenses:[], total_expense:0, total_income:0 };
    days[e.date].expenses.push(e);
    if (e.type === 'income') days[e.date].total_income += e.amount;
    else days[e.date].total_expense += e.amount;
  }
  res.json(Object.values(days));
});

app.post('/api/expenses', auth, async (req, res) => {
  const { name, amount, category, date, notes, is_planned, raw_transcript, status, type, sender } = req.body;
  if (!name || !amount || amount <= 0) return res.status(400).json({ error: 'Invalid input' });
  const day_number = await getDayNumber(req.user.id, date);
  await db.run(
    'INSERT INTO expenses (user_id,day_number,name,amount,category,date,notes,is_planned,raw_transcript,status,type,sender) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)',
    req.user.id, day_number, name, amount, category, date, notes||'', is_planned?1:0, raw_transcript||'', status||'completed', type||'expense', sender||''
  );
  res.json({ success: true });
});

// ── EDIT EXPENSE ──────────────────────────────────────────
app.put('/api/expenses/:id', auth, async (req, res) => {
  const { name, amount, category, date, notes, is_planned, type, sender } = req.body;
  if (!name || !amount || amount <= 0) return res.status(400).json({ error: 'Invalid input' });
  await db.run(
    'UPDATE expenses SET name=?, amount=?, category=?, date=?, notes=?, is_planned=?, type=?, sender=? WHERE id=? AND user_id=?',
    name, amount, category, date, notes||'', is_planned?1:0, type||'expense', sender||'', req.params.id, req.user.id
  );
  res.json({ success: true });
});

app.delete('/api/expenses/:id', auth, async (req, res) => {
  await db.run('DELETE FROM expenses WHERE id=? AND user_id=?', req.params.id, req.user.id);
  res.json({ success: true });
});

// ── NOTES ─────────────────────────────────────────────────
app.get('/api/notes', auth, async (req, res) => {
  const note = await db.get('SELECT * FROM daily_notes WHERE user_id=? AND date=?', req.user.id, req.query.date);
  res.json({ note: note?.note || '' });
});

app.post('/api/notes', auth, async (req, res) => {
  const { date, note } = req.body;
  await db.run('INSERT INTO daily_notes (user_id,date,note) VALUES (?,?,?) ON CONFLICT(user_id,date) DO UPDATE SET note=?', req.user.id, date, note, note);
  res.json({ success: true });
});

// ── BUDGET ────────────────────────────────────────────────
app.get('/api/budget', auth, async (req, res) => {
  const b = await db.get('SELECT * FROM budgets WHERE user_id=? AND month=?', req.user.id, req.query.month);
  res.json({ amount: b?.amount || 0 });
});

app.post('/api/budget', auth, async (req, res) => {
  const { month, amount } = req.body;
  await db.run('INSERT INTO budgets (user_id,month,amount) VALUES (?,?,?) ON CONFLICT(user_id,month) DO UPDATE SET amount=?', req.user.id, month, amount, amount);
  res.json({ success: true });
});

// ── STATS ─────────────────────────────────────────────────
app.get('/api/stats', auth, async (req, res) => {
  const expenses = await db.all('SELECT * FROM expenses WHERE user_id=?', req.user.id);
  if (!expenses.length) return res.json({ total:0, total_income:0, days:0, avg_per_day:0, highest_day:null, top_category:null });
  const totalExp = expenses.filter(e=>e.type!=='income').reduce((s,e)=>s+e.amount,0);
  const totalInc = expenses.filter(e=>e.type==='income').reduce((s,e)=>s+e.amount,0);
  const days = new Set(expenses.map(e=>e.date)).size;
  const dayTotals={}, catTotals={};
  for (const e of expenses) {
    if (e.type !== 'income') {
      dayTotals[e.date]=(dayTotals[e.date]||0)+e.amount;
      catTotals[e.category]=(catTotals[e.category]||0)+e.amount;
    }
  }
  const highestDay = Object.entries(dayTotals).sort((a,b)=>b[1]-a[1])[0];
  const topCat = Object.entries(catTotals).sort((a,b)=>b[1]-a[1])[0];
  res.json({ total:totalExp, total_income:totalInc, net: totalInc-totalExp, days,
    avg_per_day:+(totalExp/days).toFixed(2),
    highest_day: highestDay ? {date:highestDay[0],amount:highestDay[1]} : null,
    top_category: topCat ? {name:topCat[0],amount:topCat[1]} : null });
});

initDB().then(() => {
  app.listen(PORT, () => {
    console.log(`\n✅ Smart Expense Tracker v2 running!`);
    console.log(`👉 http://localhost:${PORT}\n`);
  });
});
