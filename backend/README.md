# 4D Estates — Early Access Python Backend

FastAPI service that validates early-access cohort requests from the landing page, stores a backup copy in SQLite, and dispatches notification emails exclusively to `earlyaccess@4destates.co.za` (with `Reply-To` set to the applicant's email so you can vet eligibility and reply personally).

## Local Setup & Run

```bash
python3 -m venv backend/.venv
backend/.venv/bin/pip install -r backend/requirements.txt
cp backend/.env.example backend/.env
backend/.venv/bin/uvicorn app.main:app --app-dir backend --host 127.0.0.1 --port 8000 --reload
```

- Health check: `GET http://127.0.0.1:8000/health`
- Submit endpoint: `POST http://127.0.0.1:8000/api/v1/early-access`

## Switching Email Providers

Edit `backend/.env`:
- `EMAIL_PROVIDER=console` — logs notification emails to stdout (local dry-run).
- `EMAIL_PROVIDER=smtp` — sends via any SMTP server (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`).
- `EMAIL_PROVIDER=resend` — sends via Resend HTTP API (`RESEND_API_KEY`).

## Tests

```bash
backend/.venv/bin/pytest backend/tests -v
```

---

## Option 1: Google Compute Engine Always Free (`e2-micro` + Docker + Caddy HTTPS)

Runs 24/7 with **zero cold starts** and real persistent SQLite on the VM's disk at **$0/month** within Google Cloud's Always Free tier.

### 1. Create the Always Free VM in Google Cloud Console

Go to **Compute Engine → VM instances → Create instance** and use these exact settings to stay inside the Always Free tier:
- **Region:** `us-central1`, `us-west1`, or `us-east1` *(only these US regions qualify for Always Free `e2-micro`)*
- **Machine type:** `e2-micro` (2 vCPU shared, 1 GB memory)
- **OS & Boot disk:** **Ubuntu 24.04 LTS**, **Standard persistent disk** (`pd-standard`), **30 GB** *(important: pick **Standard**, NOT Balanced/SSD, so the disk stays $0/mo)*
- **Firewall:** Check **Allow HTTP traffic** and **Allow HTTPS traffic**
- **Tip:** Set a $1 Billing Budget alert in Google Cloud Billing before starting.

### 2. Point `api.4destates.co.za` in Cloudflare DNS

In Cloudflare for `4destates.co.za` → **DNS → Records → Add record**:
- **Type:** `A`
- **Name:** `api`
- **IPv4 address:** `<YOUR_VM_EXTERNAL_IP>`
- **Proxy status:** **DNS only (grey cloud)** *(so Caddy can issue and renew Let's Encrypt HTTPS certificates directly)*

### 3. Install Docker & Start the Stack on the VM

SSH into your VM from the Google Cloud Console:

```bash
# Install Docker + Compose plugin
sudo apt-get update && sudo apt-get install -y docker.io docker-compose-v2 git
sudo usermod -aG docker $USER
newgrp docker

# Clone repo and enter backend/
git clone https://github.com/azaria-morake/4d-estates.git
cd 4d-estates/backend

# Create production .env
cp .env.example .env
nano .env
```

Set these in `.env`:
```env
EMAIL_PROVIDER=resend
RECIPIENT_EMAIL=earlyaccess@4destates.co.za
FROM_EMAIL="4D Estates Early Access <no-reply@4destates.co.za>"
RESEND_API_KEY=re_your_api_key_here
GEMINI_API_KEY=AIza_your_google_ai_studio_key
GEMINI_MODEL=gemini-4-hydrogen
SQLITE_PATH=/data/signups.db
API_DOMAIN=api.4destates.co.za
BACKEND_API_KEY=<paste output of: openssl rand -hex 24>
ALLOWED_ORIGINS=https://4destates.co.za
```

Launch the API + Caddy HTTPS reverse proxy:

```bash
docker compose up -d --build
```

Verify HTTPS + health check:

```bash
curl https://api.4destates.co.za/health
```

Inspect SQLite backup rows anytime on the VM:

```bash
docker compose exec api python -c "import sqlite3; print(sqlite3.connect('/data/signups.db').execute('SELECT id, role, full_name, email, email_status, created_at FROM early_access_signups ORDER BY id DESC LIMIT 20').fetchall())"
```

---

## Option 2: Fly.io (`jnb`) or Railway

Configs are also included if you prefer a managed PaaS:
- **Fly.io (`backend/fly.toml`):** `cd backend && fly launch --no-deploy && fly volumes create signups_data --region jnb --size 1 && fly deploy`
- **Railway (`backend/railway.json`):** Set Root Directory to `backend`, mount a volume at `/data`, and configure env vars.

---

## Connect Your Deployed Backend URL to Vercel

Once `https://api.4destates.co.za/health` returns `{"ok": true, ...}`, run these commands from the repo root on your local machine:

```bash
vercel env add PYTHON_BACKEND_URL production
# Enter: https://api.4destates.co.za

vercel env add BACKEND_API_KEY production
# Enter the exact BACKEND_API_KEY from the VM's .env

vercel --prod
```
