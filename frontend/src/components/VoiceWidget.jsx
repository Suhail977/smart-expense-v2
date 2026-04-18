import React, { useState, useRef, useEffect } from 'react'

export default function VoiceWidget({ onVoiceExpense, onSave, showToast }) {
  const [listening, setListening] = useState(false)
  const [transcript, setTranscript] = useState('')
  const [parsed, setParsed] = useState(null)
  const [open, setOpen] = useState(false)
  const [supported, setSupported] = useState(true)
  const recogRef = useRef(null)

  useEffect(() => {
    if (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window)) {
      setSupported(false)
    }
  }, [])

  const startListening = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition
    const recog = new SpeechRecognition()
    recog.lang = 'en-IN'
    recog.continuous = false
    recog.interimResults = true

    recog.onstart = () => { setListening(true); setTranscript(''); setParsed(null) }
    recog.onresult = (e) => {
      const t = Array.from(e.results).map(r => r[0].transcript).join('')
      setTranscript(t)
    }
    recog.onend = async () => {
      setListening(false)
      if (transcript || recogRef.current?._lastTranscript) {
        const t = recogRef.current?._lastTranscript || transcript
        const result = await onVoiceExpense(t)
        if (result) setParsed(result)
      }
    }
    recog.onerror = () => { setListening(false); showToast('Microphone error. Check permissions.', 'error') }

    recogRef.current = recog
    recogRef.current._lastTranscript = ''
    recog.onresult = (e) => {
      const t = Array.from(e.results).map(r => r[0].transcript).join('')
      setTranscript(t)
      recogRef.current._lastTranscript = t
    }
    recog.start()
    setOpen(true)
  }

  const stopListening = () => { recogRef.current?.stop() }

  const confirmSave = async () => {
    if (!parsed) return
    await onSave({ ...parsed, date: parsed.date || new Date().toISOString().split('T')[0] })
    setParsed(null); setTranscript(''); setOpen(false)
  }

  const CAT_COLORS = { Food:'#1D9E75', Transport:'#378ADD', Shopping:'#D4537E', Education:'#7F77DD', Health:'#D85A30', Entertainment:'#BA7517', Other:'#888780' }

  return (
    <>
      {/* Floating voice button */}
      <div style={{ position: 'fixed', bottom: 28, right: 28, zIndex: 200 }}>
        {/* Ripple rings when listening */}
        {listening && (
          <>
            <div style={{ position: 'absolute', inset: -8, borderRadius: '50%', border: '2px solid #ef4444', animation: 'ripple 1.2s ease-out infinite' }} />
            <div style={{ position: 'absolute', inset: -16, borderRadius: '50%', border: '2px solid #ef4444', animation: 'ripple 1.2s ease-out infinite .4s' }} />
          </>
        )}
        <button
          onClick={listening ? stopListening : startListening}
          style={{ width: 60, height: 60, borderRadius: '50%', background: listening ? '#ef4444' : 'var(--primary)', border: 'none', color: 'white', fontSize: 24, display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 4px 20px rgba(79,70,229,0.4)', animation: listening ? 'pulse 1s ease-in-out infinite' : 'none', transition: 'background .3s' }}
          title={supported ? (listening ? 'Stop listening' : 'Speak to add expense') : 'Voice not supported in this browser'}
        >
          {listening ? '⏹' : '🎤'}
        </button>
      </div>

      {/* Voice panel */}
      {open && (
        <div style={{ position: 'fixed', bottom: 100, right: 28, zIndex: 200, background: 'white', borderRadius: 16, padding: 20, width: 320, boxShadow: '0 8px 32px rgba(0,0,0,0.15)', border: '1px solid #e5e7eb' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
            <span style={{ fontWeight: 600, fontSize: 14, color: 'var(--primary)' }}>🎤 Voice Input</span>
            <button onClick={() => { setOpen(false); setParsed(null); setTranscript('') }} style={{ background: 'none', border: 'none', fontSize: 18, color: '#aaa' }}>✕</button>
          </div>

          {listening && (
            <div style={{ background: '#fff0f0', borderRadius: 10, padding: 12, marginBottom: 12, textAlign: 'center' }}>
              <div style={{ fontSize: 12, color: '#ef4444', fontWeight: 600, marginBottom: 6 }}>🔴 Listening...</div>
              <div style={{ fontSize: 13, color: '#555', minHeight: 20 }}>{transcript || 'Say something like "I spent 80 rupees on lunch"'}</div>
            </div>
          )}

          {!listening && transcript && !parsed && (
            <div style={{ background: '#f8f9ff', borderRadius: 10, padding: 12, marginBottom: 12 }}>
              <div style={{ fontSize: 12, color: '#888', marginBottom: 4 }}>You said:</div>
              <div style={{ fontSize: 13, color: '#333' }}>"{transcript}"</div>
              <div style={{ fontSize: 12, color: '#888', marginTop: 6 }}>Processing...</div>
            </div>
          )}

          {parsed && (
            <div>
              <div style={{ background: '#f0fdf4', borderRadius: 10, padding: 14, marginBottom: 12, border: '1px solid #bbf7d0' }}>
                <div style={{ fontSize: 12, color: '#16a34a', fontWeight: 600, marginBottom: 8 }}>✅ Understood!</div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                  <span style={{ fontSize: 13, color: '#555' }}>{parsed.name}</span>
                  <span style={{ fontSize: 15, fontWeight: 700, color: '#ef4444' }}>₹{parsed.amount}</span>
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <span style={{ background: CAT_COLORS[parsed.category]+'22', color: CAT_COLORS[parsed.category], fontSize: 11, padding: '2px 8px', borderRadius: 10, fontWeight: 600 }}>{parsed.category}</span>
                  <span style={{ fontSize: 11, color: '#888' }}>{parsed.date}</span>
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button className="btn btn-success btn-full" onClick={confirmSave}>Save Expense</button>
                <button className="btn btn-outline btn-sm" onClick={() => { setParsed(null); setTranscript('') }}>Retry</button>
              </div>
            </div>
          )}

          {!listening && !transcript && (
            <div style={{ textAlign: 'center', padding: '10px 0' }}>
              <div style={{ fontSize: 13, color: '#888', lineHeight: 1.6 }}>
                Try saying:<br/>
                <em style={{ color: 'var(--primary)' }}>"Spent 80 on lunch"</em><br/>
                <em style={{ color: 'var(--primary)' }}>"Paid 300 for bus pass"</em><br/>
                <em style={{ color: 'var(--primary)' }}>"Bought books for 450"</em>
              </div>
            </div>
          )}
        </div>
      )}
    </>
  )
}
