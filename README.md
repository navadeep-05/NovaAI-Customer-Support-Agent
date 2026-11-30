# NovaMart Support Agent 🛒🤖

> AI-powered customer support for **NovaMart** — India's online electronics store.  
> Built with React, Flask, SQLite and Groq LPU inference.

[![Live Frontend](https://img.shields.io/badge/Frontend-Live%20on%20Render-orange?logo=render)](https://ai-customer-support-agent-system.onrender.com)
[![Backend API](https://img.shields.io/badge/Backend%20API-Live%20on%20Render-blue?logo=render)](https://ai-support-backend-cgcs.onrender.com/health)

---

## What is this?

**Nova** is NovaMart's agentic AI assistant. Unlike a scripted chatbot, Nova uses **autonomous function calling** to query a live SQLite database and return real order, ticket and account data — it never guesses or fabricates information.

Customers can:
- 📦 Track current and past orders
- 🔄 Request a refund on an eligible order
- 📍 Update a shipping address (while order is processing)
- 🎫 Open and view support tickets
- 🔐 Securely verify identity via registered email

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 18, Vite, Neumorphic CSS |
| Backend | Python 3, Flask, Flask-CORS |
| Database | SQLite (via Python `sqlite3`) |
| AI Engine | Groq LPU — `llama-3.1-8b-instant` |
| Deployment | Render (two separate services) |

---

## Project Structure

```
NovaMart-Support-Agent/
├── app/                  # Flask backend
│   ├── main.py           # API routes (/chat, /health)
│   ├── agent.py          # Groq agentic loop + tool calling
│   ├── tools.py          # Tool handler functions
│   ├── database.py       # SQLite data access layer
│   └── config.py         # Env-var config + logging
├── data/
│   ├── seed.sql          # Sample NovaMart customers, orders, tickets
│   └── support.db        # SQLite database (auto-created)
├── frontend/             # React Vite frontend
│   ├── src/App.jsx       # Main UI (chat, sidebar, about)
│   ├── src/App.css       # Neumorphic design system
│   └── index.html
├── tests/                # Pytest test suite
├── requirements.txt      # Python dependencies
└── Procfile              # Render start command
```

---

## Local Development

### Backend

```bash
# 1. Create and activate virtual environment
python -m venv venv
venv\Scripts\activate        # Windows
source venv/bin/activate     # macOS / Linux

# 2. Install dependencies
pip install -r requirements.txt

# 3. Set environment variables
cp .env.example .env
# Edit .env and add your GROQ_API_KEY

# 4. Start Flask server
flask --app app.main run --port 5000
```

### Frontend

```bash
cd frontend
npm install

# For local dev (proxies /chat to localhost:5000)
npm run dev

# Production build
npm run build
```

---

## Deploy on Render (Two Services)

### 1 · Backend — Web Service

| Setting | Value |
|---|---|
| Root Directory | *(repo root)* |
| Build Command | `pip install -r requirements.txt` |
| Start Command | `gunicorn app.main:app --bind 0.0.0.0:$PORT --workers 1 --timeout 120` |
| Environment Variable | `GROQ_API_KEY` = your Groq key |

### 2 · Frontend — Static Site

| Setting | Value |
|---|---|
| Root Directory | `frontend` |
| Build Command | `npm install && npm run build` |
| Publish Directory | `dist` |
| Environment Variable | `VITE_API_BASE_URL` = your backend URL (e.g. `https://ai-support-backend-cgcs.onrender.com`) |

> ⚠️ Set `VITE_API_BASE_URL` **before** the first build — Vite bakes it in at build time.

---

## Demo Accounts

| Name | Email | Orders |
|---|---|---|
| Asha Rao | `asha@novamart.in` | Wireless Headphones, Phone Case, USB-C Hub |
| Ravi Kumar | `ravi@novamart.in` | Smart Watch, Mechanical Keyboard, Earbuds |
| Meena Iyer | `meena@novamart.in` | Laptop Stand (cancelled) |

---

## Get a Groq API Key (Free)

1. Sign up at **console.groq.com**
2. Click **API Keys** → **Create API Key**
3. Copy the key (starts with `gsk_`)
4. Paste it into the **Groq API Key** field in the app sidebar

---

## License

MIT © 2026 Navadeep
