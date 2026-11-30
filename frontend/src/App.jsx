import { useState, useRef, useEffect } from 'react'
import './App.css'

const CHAT_ICON = (
  <svg viewBox="0 0 24 24">
    <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12Z" />
  </svg>
)

const USER_ICON = (
  <svg viewBox="0 0 24 24">
    <circle cx="12" cy="8" r="4" />
    <path d="M4 21a8 8 0 0 1 16 0" />
  </svg>
)

const INFO_ICON = (
  <svg viewBox="0 0 24 24">
    <circle cx="12" cy="12" r="10" />
    <line x1="12" y1="16" x2="12" y2="12" />
    <line x1="12" y1="8" x2="12.01" y2="8" />
  </svg>
)

const COMPANY = 'NovaMart'
const WELCOME = `Hi! I'm Nova, NovaMart's AI support assistant. How can I help you today?`

const SUGGESTIONS = [
  'What orders do I have?',
  'Check status of my order',
  'I want a refund',
  'Change my delivery address',
  'I need to report an issue',
]

const QUICK_ACTIONS = [
  {
    title: 'Track an order',
    hint: 'Status, shipping, and totals',
    prompt: 'What orders do I have?',
  },
  {
    title: 'Request a refund',
    hint: 'For a delivered or shipped order',
    prompt: 'I want a refund for an order',
  },
  {
    title: 'Change address',
    hint: 'Only while still processing',
    prompt: 'I need to change my delivery address',
  },
  {
    title: 'Open a ticket',
    hint: 'Report a problem on your account',
    prompt: 'I need to report an issue',
  },
]

const SAMPLE_EMAILS = ['asha@novamart.in', 'ravi@novamart.in', 'meena@novamart.in']

const DEFAULT_PRESET_CHATS = [
  {
    id: 'chat-refund-2',
    title: 'Refund for order 2',
    messages: [
      { role: 'bot', text: WELCOME },
      { role: 'me', text: 'I would like to request a refund for order 2.' },
      { role: 'bot', text: 'I can certainly help you with that. Could you please share your registered NovaMart email address so I can pull up your account?' },
      { role: 'me', text: 'My email is asha@novamart.in' },
      { role: 'bot', text: "Thank you, Asha! I've found order #2 (Phone Case — ₹599.00), currently marked as shipped. I've logged a refund request (Ticket #104). Our billing team will process the reimbursement within 3–5 business days." }
    ]
  },
  {
    id: 'chat-addr-change',
    title: 'Change delivery address',
    messages: [
      { role: 'bot', text: WELCOME },
      { role: 'me', text: 'Can I change my delivery address for an upcoming order?' },
      { role: 'bot', text: 'Yes! If your order is still processing, we can update the shipping address. Please share your NovaMart email and the order ID.' },
      { role: 'me', text: 'Email is ravi@novamart.in and order is #3' },
      { role: 'bot', text: 'Order #3 (Smart Watch) is currently processing. Please share your new shipping address and I will update it right away.' }
    ]
  },
  {
    id: 'chat-invoice-1',
    title: 'Invoice not received',
    messages: [
      { role: 'bot', text: WELCOME },
      { role: 'me', text: 'I never received an invoice for order 1.' },
      { role: 'bot', text: 'Apologies for the inconvenience! May I have your registered NovaMart email to locate the tax invoice?' },
      { role: 'me', text: 'asha@novamart.in' },
      { role: 'bot', text: 'Found it! Order #1 (Wireless Headphones — ₹2,499.00) was delivered on 10 Jan. A duplicate PDF invoice has been re-sent to asha@novamart.in.' }
    ]
  }
]

function formatTime(iso) {
  if (!iso) return ''
  try {
    return new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
  } catch {
    return ''
  }
}

function followUpChips(messages) {
  const lastBot = [...messages].reverse().find(m => m.role === 'bot')
  if (!lastBot || lastBot.isError) return []
  const t = lastBot.text.toLowerCase()
  if (t.includes('email')) return SAMPLE_EMAILS
  if (messages.length <= 1) return SUGGESTIONS
  if (t.includes('address')) return ['88 Anna Salai, Chennai 600002', '12 MG Road, Bengaluru 560001', '7 Park Street, Kolkata 700016']
  return SUGGESTIONS.slice(0, 4)
}

export default function App() {
  const [currentTab, setCurrentTab] = useState('chat')
  const [savedChats, setSavedChats] = useState(() => {
    try {
      const stored = localStorage.getItem('recent_chats_v1')
      return stored ? JSON.parse(stored) : DEFAULT_PRESET_CHATS
    } catch {
      return DEFAULT_PRESET_CHATS
    }
  })

  const [activeChatId, setActiveChatId] = useState(() => 'live-' + Math.random().toString(36).slice(2))
  const [messages, setMessages] = useState([
    { role: 'bot', text: WELCOME, at: new Date().toISOString() },
  ])

  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [theme, setTheme] = useState(() => localStorage.getItem('theme') || 'light')
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [copiedIndex, setCopiedIndex] = useState(-1)

  const [apiKey, setApiKey] = useState(() => localStorage.getItem('groq_api_key') || '')
  const [keyInput, setKeyInput] = useState(() => localStorage.getItem('groq_api_key') || '')
  const [showKey, setShowKey] = useState(false)
  const [keySavedNotice, setKeySavedNotice] = useState(false)

  const logRef = useRef(null)
  const inputRef = useRef(null)
  const abortRef = useRef(null)

  useEffect(() => {
    try {
      localStorage.setItem('recent_chats_v1', JSON.stringify(savedChats))
    } catch { /* ignore quota */ }
  }, [savedChats])

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    localStorage.setItem('theme', theme)
  }, [theme])

  useEffect(() => {
    if (currentTab === 'chat' && logRef.current) {
      logRef.current.scrollTop = logRef.current.scrollHeight
    }
  }, [messages, loading, currentTab])

  useEffect(() => {
    if (!loading) inputRef.current?.focus()
  }, [loading])

  useEffect(() => {
    const onKey = e => {
      if (e.key === 'Escape') setMobileMenuOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  function resizeComposer(el) {
    if (!el) return
    el.style.height = 'auto'
    el.style.height = Math.min(el.scrollHeight, 140) + 'px'
  }

  function toggleTheme() {
    setTheme(prev => (prev === 'dark' ? 'light' : 'dark'))
  }

  function startNewChat() {
    abortRef.current?.abort()
    const newId = 'live-' + Math.random().toString(36).slice(2)
    setActiveChatId(newId)
    setMessages([{ role: 'bot', text: WELCOME, at: new Date().toISOString() }])
    setInput('')
    setLoading(false)
    setCurrentTab('chat')
    setMobileMenuOpen(false)
  }

  function loadChatHistory(chatItem) {
    abortRef.current?.abort()
    setActiveChatId(chatItem.id)
    setMessages(chatItem.messages || [])
    setLoading(false)
    setCurrentTab('chat')
    setMobileMenuOpen(false)
  }

  function saveApiKey(e) {
    e?.preventDefault()
    const trimmed = keyInput.trim()
    setApiKey(trimmed)
    if (trimmed) {
      localStorage.setItem('groq_api_key', trimmed)
    } else {
      localStorage.removeItem('groq_api_key')
    }
    setKeySavedNotice(true)
    setTimeout(() => setKeySavedNotice(false), 2200)
  }

  function clearApiKey() {
    setApiKey('')
    setKeyInput('')
    localStorage.removeItem('groq_api_key')
    setKeySavedNotice(true)
    setTimeout(() => setKeySavedNotice(false), 2200)
  }

  async function copyText(text, index) {
    try {
      await navigator.clipboard.writeText(text)
      setCopiedIndex(index)
      setTimeout(() => setCopiedIndex(-1), 1600)
    } catch { /* clipboard may be blocked */ }
  }

  function persistChat(chatId, updatedMessages, titleSource) {
    setSavedChats(prev => {
      const titleSnippet = titleSource.length > 28 ? titleSource.slice(0, 28) + '…' : titleSource
      const existingIndex = prev.findIndex(c => c.id === chatId)
      if (existingIndex >= 0) {
        const updated = [...prev]
        updated[existingIndex] = { ...updated[existingIndex], messages: updatedMessages }
        return updated
      }
      return [{ id: chatId, title: titleSnippet, messages: updatedMessages }, ...prev]
    })
  }

  async function handleSend(textToSend, options = {}) {
    const text = (textToSend !== undefined ? textToSend : input).trim()
    if (!text || loading) return

    setCurrentTab('chat')
    setMobileMenuOpen(false)

    const userMsg = { role: 'me', text, at: new Date().toISOString() }
    const base = options.baseMessages || messages
    const newMessages = options.skipUserBubble ? [...base] : [...base, userMsg]
    setMessages(newMessages)
    setInput('')
    if (inputRef.current) {
      inputRef.current.style.height = 'auto'
    }
    setLoading(true)

    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller

    try {
      const apiBase = import.meta.env.VITE_API_BASE_URL || import.meta.env.VITE_API_URL || ''
      const res = await fetch(`${apiBase}/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          session_id: activeChatId,
          message: text,
          api_key: apiKey || undefined,
        }),
        signal: controller.signal,
      })

      let data
      const contentType = res.headers.get('content-type') || ''
      if (contentType.includes('application/json')) {
        data = await res.json()
      } else {
        data = {
          error: 'Server error: endpoint returned HTML instead of JSON. Ensure your backend is running and VITE_API_BASE_URL points to the Flask server.',
        }
      }

      const botMsg = data.error
        ? { role: 'bot', text: data.error, isError: true, at: new Date().toISOString() }
        : { role: 'bot', text: data.reply || 'No response.', at: new Date().toISOString() }
      const updatedMessages = [...newMessages, botMsg]
      setMessages(updatedMessages)
      persistChat(activeChatId, updatedMessages, text)
    } catch (err) {
      if (err?.name === 'AbortError') {
        setMessages(prev => [
          ...prev,
          { role: 'bot', text: 'Request cancelled.', isError: true, at: new Date().toISOString() },
        ])
      } else {
        setMessages(prev => [
          ...prev,
          { role: 'bot', text: 'Network error. Please make sure the backend server is running.', isError: true, at: new Date().toISOString() },
        ])
      }
    } finally {
      setLoading(false)
    }
  }

  function retryLast() {
    const lastMe = [...messages].reverse().find(m => m.role === 'me')
    if (!lastMe) return
    const cleaned = messages.filter(m => !m.isError)
    handleSend(lastMe.text, { skipUserBubble: true, baseMessages: cleaned })
  }

  function cancelInFlight() {
    abortRef.current?.abort()
  }

  const showWelcome = currentTab === 'chat' && messages.length <= 1 && !loading
  const chips = followUpChips(messages)
  const lastIsError = messages[messages.length - 1]?.isError

  return (
    <div className="app">
      <aside className={`side ${mobileMenuOpen ? 'open' : ''}`} aria-label="Sidebar">
        <div className="brand">
          <div className="logo">{CHAT_ICON}</div>
          <div>
            <b>NovaMart</b>
            <small>Customer Support Agent</small>
          </div>
        </div>

        <button className="new" onClick={startNewChat}>
          <svg viewBox="0 0 24 24">
            <path d="M12 5v14M5 12h14" />
          </svg>
          New chat
        </button>

        <div className="nav-section">
          <h3>Dashboard</h3>
          <nav className="nav" aria-label="Sections">
            <button
              aria-current={currentTab === 'chat' && !savedChats.some(c => c.id === activeChatId) ? 'page' : undefined}
              onClick={() => {
                setCurrentTab('chat')
                setMobileMenuOpen(false)
              }}
            >
              {CHAT_ICON}
              Chat
            </button>
            <button
              aria-current={currentTab === 'about' ? 'page' : undefined}
              onClick={() => {
                setCurrentTab('about')
                setMobileMenuOpen(false)
              }}
            >
              {INFO_ICON}
              About
            </button>
            <button onClick={() => handleSend('What orders do I have?')} disabled={loading}>
              <svg viewBox="0 0 24 24">
                <path d="M21 8 12 3 3 8l9 5 9-5ZM3 8v8l9 5 9-5V8M12 13v8" />
              </svg>
              My orders
            </button>
            <button onClick={() => handleSend('I want a refund for an order')} disabled={loading}>
              <svg viewBox="0 0 24 24">
                <path d="M3 12a9 9 0 1 0 9-9M3 4v5h5" />
              </svg>
              Refund
            </button>
            <button onClick={() => handleSend('I need to change my delivery address')} disabled={loading}>
              <svg viewBox="0 0 24 24">
                <path d="M12 21s7-4.4 7-11a7 7 0 1 0-14 0c0 6.6 7 11 7 11Z" />
                <circle cx="12" cy="10" r="2.2" />
              </svg>
              Address
            </button>
            <button onClick={() => handleSend('I need to report an issue')} disabled={loading}>
              <svg viewBox="0 0 24 24">
                <path d="M12 9v4m0 4h.01M10.3 3.9 2.4 18a2 2 0 0 0 1.7 3h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" />
              </svg>
              Report an issue
            </button>
          </nav>
        </div>

        <div className="hist">
          <h3>Recent chats</h3>
          {savedChats.map(chatItem => (
            <button
              key={chatItem.id}
              onClick={() => loadChatHistory(chatItem)}
              className={currentTab === 'chat' && activeChatId === chatItem.id ? 'active-history' : ''}
              title={chatItem.title}
            >
              <svg viewBox="0 0 24 24">
                <path d="M4 6h16M4 12h16M4 18h10" />
              </svg>
              <span>{chatItem.title}</span>
            </button>
          ))}
        </div>

        <div className={`key ${apiKey ? 'ok' : ''}`}>
          <label>
            Groq API Key
            <em>
              <span className="dot" />
              {apiKey ? 'Configured' : 'Using Default'}
            </em>
          </label>

          <form onSubmit={saveApiKey}>
            <div className="field">
              <input
                type={showKey ? 'text' : 'password'}
                placeholder="gsk_..."
                value={keyInput}
                onChange={e => setKeyInput(e.target.value)}
                autoComplete="off"
              />
              <button
                type="button"
                className="ico"
                title={showKey ? 'Hide key' : 'Show key'}
                onClick={() => setShowKey(!showKey)}
              >
                {showKey ? (
                  <svg viewBox="0 0 24 24">
                    <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
                    <line x1="1" y1="1" x2="23" y2="23" />
                  </svg>
                ) : (
                  <svg viewBox="0 0 24 24">
                    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                )}
              </button>
            </div>

            <div className="row" style={{ marginTop: '8px' }}>
              <button type="submit" className="btn p">
                Save
              </button>
              {apiKey && (
                <button type="button" className="btn" onClick={clearApiKey}>
                  Clear
                </button>
              )}
            </div>
          </form>

          <p>
            {keySavedNotice
              ? '✓ Preference updated!'
              : 'Add your custom key or leave blank to use the backend server key.'}
          </p>
        </div>
      </aside>

      {mobileMenuOpen && <div className="scrim" onClick={() => setMobileMenuOpen(false)} />}

      <main className="main">
        <header className="head">
          <button
            className="menu"
            aria-label="Open menu"
            onClick={() => setMobileMenuOpen(true)}
          >
            <svg viewBox="0 0 24 24">
              <path d="M4 7h16M4 12h16M4 17h10" />
            </svg>
          </button>

          <div>
            <h1>{currentTab === 'about' ? 'About NovaMart Support' : 'NovaMart — Customer Support Agent'}</h1>
            <small>{loading ? 'Working on your request…' : 'Powered by Nova AI · Orders, refunds, tickets'}</small>
          </div>

          <div className={`pill ${loading ? 'busy' : ''}`}>
            <i />
            <span>{loading ? 'Busy' : 'Online'}</span>
          </div>

          <button
            className="theme"
            aria-label="Switch light or dark theme"
            onClick={toggleTheme}
          >
            {theme === 'dark' ? (
              <svg viewBox="0 0 24 24">
                <circle cx="12" cy="12" r="5" />
                <path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24">
                <path d="M21 13A9 9 0 1 1 11 3a7 7 0 0 0 10 10Z" />
              </svg>
            )}
          </button>
        </header>

        {currentTab === 'chat' && (
          <>
            <div className="log" ref={logRef} aria-live="polite">
              {messages.map((m, i) => (
                <div key={i} className={`msg ${m.role === 'me' ? 'me' : ''}`}>
                  <div className={`av ${m.role === 'me' ? 'u' : ''}`}>
                    {m.role === 'me' ? USER_ICON : CHAT_ICON}
                  </div>
                  <div className="msg-body">
                    <div className={`bub ${m.isError ? 'err' : ''}`}>{m.text}</div>
                    <div className="msg-meta">
                      {m.at && <time dateTime={m.at}>{formatTime(m.at)}</time>}
                      {m.role === 'bot' && !m.isError && (
                        <button type="button" className="meta-btn" onClick={() => copyText(m.text, i)}>
                          {copiedIndex === i ? 'Copied' : 'Copy'}
                        </button>
                      )}
                      {m.isError && i === messages.length - 1 && !loading && (
                        <button type="button" className="meta-btn" onClick={retryLast}>
                          Retry
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}

              {showWelcome && (
                <div className="welcome">
                  <p>Tap a task to get started. When asked for email, use a demo account like <code>asha@novamart.in</code>.</p>
                  <div className="actions">
                    {QUICK_ACTIONS.map(action => (
                      <button
                        key={action.title}
                        type="button"
                        className="action-card"
                        onClick={() => handleSend(action.prompt)}
                      >
                        <b>{action.title}</b>
                        <span>{action.hint}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {loading && (
                <div className="msg">
                  <div className="av">{CHAT_ICON}</div>
                  <div className="msg-body">
                    <div className="bub">
                      <div className="typing">
                        <i />
                        <i />
                        <i />
                      </div>
                      <span className="typing-label">Checking your account…</span>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="dock">
              {chips.length > 0 && !loading && (
                <div className="chips" aria-label="Suggested replies">
                  {chips.map(s => (
                    <button
                      key={s}
                      className="chip"
                      onClick={() => handleSend(s)}
                      disabled={loading}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              )}

              {lastIsError && !loading && (
                <div className="hint-row">
                  <span>That request did not go through.</span>
                  <button type="button" className="linkish" onClick={retryLast}>Try again</button>
                </div>
              )}

              <form
                className="bar"
                onSubmit={e => {
                  e.preventDefault()
                  handleSend()
                }}
              >
                <div className="field">
                  <textarea
                    id="msg"
                    ref={inputRef}
                    rows={1}
                    placeholder="Ask Nova about an order, refund, address, or ticket…"
                    autoComplete="off"
                    aria-label="Message"
                    value={input}
                    onChange={e => {
                      setInput(e.target.value)
                      resizeComposer(e.target)
                    }}
                    onKeyDown={e => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault()
                        handleSend()
                      }
                    }}
                    disabled={loading}
                    autoFocus
                  />
                </div>
                {loading ? (
                  <button
                    className="send stop"
                    type="button"
                    aria-label="Stop request"
                    onClick={cancelInFlight}
                  >
                    <svg viewBox="0 0 24 24">
                      <rect x="7" y="7" width="10" height="10" rx="1.5" />
                    </svg>
                  </button>
                ) : (
                  <button
                    className="send"
                    type="submit"
                    aria-label="Send message"
                    disabled={!input.trim()}
                  >
                    <svg viewBox="0 0 24 24">
                      <path d="m22 2-7 20-4-9-9-4 20-7ZM22 2 11 13" />
                    </svg>
                  </button>
                )}
              </form>
              <p className="composer-hint">Enter to send · Shift+Enter for new line · Demo: asha@novamart.in, ravi@novamart.in</p>
            </div>
          </>
        )}

        {currentTab === 'about' && (
          <div className="about-view">
            <div className="about-header">
              <h2>NovaMart Support Centre</h2>
              <p>India's premier online electronics store — laptops, mobiles, accessories and more. This AI-powered Help Centre resolves customer queries instantly using real order and account data.</p>
            </div>

            <div className="about-table-card">
              <table className="about-table">
                <thead>
                  <tr>
                    <th style={{ width: '28%' }}>Category</th>
                    <th>Details</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="aspect">🏪 About NovaMart</td>
                    <td>
                      NovaMart is a pan-India electronics e-commerce platform offering <b>mobiles, laptops, smart accessories and peripherals</b> with same-day delivery across 50+ cities. We serve over 2 lakh customers every month.
                    </td>
                  </tr>

                  <tr>
                    <td className="aspect">🤖 Nova AI Assistant</td>
                    <td>
                      Nova is not a scripted chatbot — it is a <b>Groq-powered agentic AI</b> that autonomously calls backend tools to fetch your real order history, ticket status and account data. It never guesses or fabricates information.
                    </td>
                  </tr>

                  <tr>
                    <td className="aspect">🛠️ Tech Stack</td>
                    <td>
                      <b>Frontend:</b> React 18, Vite, Neumorphic CSS<br />
                      <b>Backend:</b> Python Flask, SQLite database<br />
                      <b>AI Engine:</b> Groq LPU (ultra-low latency inference)<br />
                      <b>Deployment:</b> Render (frontend + backend as separate services)
                    </td>
                  </tr>

                  <tr>
                    <td className="aspect">⚡ What Nova Can Do</td>
                    <td>
                      <ul className="about-list">
                        <li>Track your current and past NovaMart orders</li>
                        <li>Check live shipping &amp; delivery status</li>
                        <li>Raise a refund on an eligible order</li>
                        <li>Update your shipping address (while processing)</li>
                        <li>Open and view support tickets</li>
                        <li>Secure account access via email verification</li>
                      </ul>
                    </td>
                  </tr>

                  <tr>
                    <td className="aspect">💡 How to Use</td>
                    <td>
                      <ol className="about-list">
                        <li>Click <b>Chat</b> and pick a task from the quick-action cards.</li>
                        <li>When Nova asks for your email, enter your registered NovaMart email (try <code>asha@novamart.in</code>).</li>
                        <li>Nova fetches live data and responds in seconds.</li>
                      </ol>
                    </td>
                  </tr>

                  <tr>
                    <td className="aspect">🔑 Get a Groq API Key</td>
                    <td>
                      <ol className="about-list">
                        <li>Go to <b>console.groq.com</b> and sign up for free.</li>
                        <li>Click <b>API Keys</b> in the left sidebar → <b>Create API Key</b>.</li>
                        <li>Copy the key (starts with <code>gsk_</code>) and paste it in the <b>Groq API Key</b> box in the sidebar.</li>
                        <li>Click <b>Save</b> — Nova will use your key for all future chats.</li>
                      </ol>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        )}
      </main>
    </div>
  )
}
