# Support Inbox Triage Automation
### Purple Merit Technologies — N8N Automation Specialist Assessment
**Submitted by:** Ajisafe Olalekan | April 2026

---

## 1. How to Run n8n (Docker)

### Prerequisites
- Docker Desktop installed and running on your machine
- Node.js v18+ installed (for building the custom node)

### Step 1 — Build the Custom Node First
```bash
cd custom-node
npm install
npm run build
cd ..
```

Confirm the build succeeded — you should see a `dist/` folder:
```bash
ls custom-node/
```

### Step 2 — Start n8n

**Mac / Linux:**
```bash
docker run -d \
  --name n8n-support-triage \
  -p 5678:5678 \
  -e N8N_BASIC_AUTH_ACTIVE=true \
  -e N8N_BASIC_AUTH_USER=admin \
  -e N8N_BASIC_AUTH_PASSWORD=changeme123 \
  -e WEBHOOK_URL=http://localhost:5678 \
  -e GENERIC_TIMEZONE=Africa/Lagos \
  --dns 8.8.8.8 \
  --dns 8.8.4.4 \
  -v ~/.n8n:/home/node/.n8n \
  -v $(pwd)/custom-node:/home/node/.n8n/custom \
  n8nio/n8n
```

**Windows (PowerShell):**
```powershell
docker run -d `
  --name n8n-support-triage `
  -p 5678:5678 `
  -e N8N_BASIC_AUTH_ACTIVE=true `
  -e N8N_BASIC_AUTH_USER=admin `
  -e N8N_BASIC_AUTH_PASSWORD=changeme123 `
  -e WEBHOOK_URL=http://localhost:5678 `
  -e GENERIC_TIMEZONE=Africa/Lagos `
  --dns 8.8.8.8 `
  --dns 8.8.4.4 `
  -v $HOME/.n8n:/home/node/.n8n `
  -v ${PWD}/custom-node:/home/node/.n8n/custom `
  n8nio/n8n
```

> **Note:** The `--dns 8.8.8.8` flag is required on Mac with Docker Desktop to allow the container to reach external APIs like Google Sheets and Slack.

### Step 3 — Open n8n
Go to `http://localhost:5678` in your browser and log in with:
- **Username:** admin
- **Password:** changeme123

### Useful Docker Commands
```bash
# View logs
docker logs n8n-support-triage

# Stop n8n
docker stop n8n-support-triage

# Start again
docker start n8n-support-triage

# Restart after custom node changes
docker restart n8n-support-triage

# Remove container (your data stays safe in ~/.n8n)
docker rm -f n8n-support-triage
```

---

## 2. How to Install the Custom Node

The custom node **TicketClassifierNode** is mounted into n8n automatically via the Docker volume flag:
```
-v $(pwd)/custom-node:/home/node/.n8n/custom
```

n8n loads all nodes from `/home/node/.n8n/custom` on startup. As long as you built the node in Step 1 above and the volume flag is included in your docker run command, no further installation is needed.

### Verify the Node Loaded
In n8n, click **+** to add a node and search for **"Ticket Classifier"**. If it appears in the results, the custom node is installed and ready to use.

### If the Node Does Not Appear
Rebuild the node and restart the container:
```bash
cd custom-node
npm run build
cd ..
docker restart n8n-support-triage
```

---

## 3. Required Credentials & Environment Variables

### Environment Variables

| Variable | Value | Description |
|---|---|---|
| `N8N_BASIC_AUTH_USER` | admin | n8n login username |
| `N8N_BASIC_AUTH_PASSWORD` | changeme123 | n8n login password |
| `WEBHOOK_URL` | http://localhost:5678 | Base URL for webhook endpoints |
| `GENERIC_TIMEZONE` | Africa/Lagos | Timezone used by the cron trigger |

### Google Sheets OAuth2

1. Go to [console.cloud.google.com](https://console.cloud.google.com)
2. Create a project → go to **APIs & Services** → enable **Google Sheets API**
3. Go to **Credentials → Create Credentials → OAuth 2.0 Client ID**
4. Set application type to **Desktop App** → click Create
5. Copy the **Client ID** and **Client Secret**
6. In n8n: **Settings → Credentials → New → Google Sheets OAuth2**
7. Paste the Client ID and Client Secret → click **Sign in with Google** → authorize

### Slack Bot Token

1. Go to [api.slack.com/apps](https://api.slack.com/apps) → **Create New App → From Scratch**
2. Under **OAuth & Permissions → Bot Token Scopes** add: `chat:write` and `channels:read`
3. Click **Install to Workspace** → copy the **Bot User OAuth Token** (starts with `xoxb-`)
4. In n8n: **Settings → Credentials → New → Slack API** → paste the token
5. In Slack, invite the bot to each channel by typing `/invite @YourBotName` in:
   - `#urgent-support`
   - `#billing-support`
   - `#bug-reports`
   - `#feature-requests`
   - `#general-support`
   - `#support-daily-summary`

### Google Sheets Structure

The workflow uses a Google Sheet named **Support_Ticket_Log** with two tabs:

**Tab 1 — `TicketLog`** (headers in Row 1):

| ticketId | Name | Email | Subject | Message | Source | category | Priority | reason | created at | tags | Status |
|---|---|---|---|---|---|---|---|---|---|---|---|

**Tab 2 — `Failures`** (headers in Row 1):

| failed_at | ticket_ID | error_message | stage |
|---|---|---|---|

To find your Sheet ID, copy the string between `/d/` and `/edit` from the Google Sheets URL:
```
https://docs.google.com/spreadsheets/d/YOUR_SHEET_ID_HERE/edit
```

---

## 4. How to Replay Sample Payloads

Use the curl commands below to test each scenario. Make sure n8n is running and the workflow is active before sending any requests.

**Billing / High — TCK_1001:**
```bash
curl -s -X POST http://localhost:5678/webhook/support-ticket \
  -H "Content-Type: application/json" \
  -d '{
    "ticketId": "TCK_1001",
    "name": "Amina Okonkwo",
    "email": "amina.okonkwo@example.com",
    "subject": "I need a refund immediately",
    "message": "I was overcharged on my last invoice. I need a refund ASAP.",
    "source": "website"
  }'
```

**Bug / High — TCK_1003:**
```bash
curl -s -X POST http://localhost:5678/webhook/support-ticket \
  -H "Content-Type: application/json" \
  -d '{
    "ticketId": "TCK_1003",
    "name": "Chisom Eze",
    "email": "chisom.eze@techcorp.io",
    "subject": "CRITICAL: App crash in production",
    "message": "Our production environment has been crashing every 5 minutes. We are blocked.",
    "source": "chat"
  }'
```

**Duplicate test — resend TCK_1001:**
```bash
curl -s -X POST http://localhost:5678/webhook/support-ticket \
  -H "Content-Type: application/json" \
  -d '{
    "ticketId": "TCK_1001",
    "name": "Amina Okonkwo",
    "email": "amina.okonkwo@example.com",
    "subject": "I need a refund immediately",
    "message": "I was overcharged on my last invoice. I need a refund ASAP.",
    "source": "website"
  }'
```
Expected response:
```json
{"accepted": true, "ticketId": "TCK_1001", "status": "duplicate_ignored"}
```

**Validation error test — missing fields:**
```bash
curl -s -X POST http://localhost:5678/webhook/support-ticket \
  -H "Content-Type: application/json" \
  -d '{
    "ticketId": "TCK_9999",
    "name": "Test User",
    "email": "not-a-valid-email",
    "subject": "Missing fields"
  }'
```
Expected response (400):
```json
{"accepted": false, "error": "Missing required fields: message, source", "code": "MISSING_FIELDS"}
```

---

## 5. Classification Rules Overview

Classification is handled by the custom **TicketClassifierNode**. It takes the `subject` and `message` fields, combines them into a single lowercase string and checks against keyword lists in order. The first match wins.

### Category Rules

| Category | Trigger Keywords |
|---|---|
| `billing` | invoice, payment, charge, refund, subscription, billing, overcharged, receipt, plan, upgrade, downgrade, cancel |
| `bug` | bug, error, crash, broken, not working, fail, issue, glitch, 500, exception, down, outage |
| `feature_request` | feature, request, suggestion, improve, enhancement, add, wish, would be nice, can you add, support for |
| `general` | **Fallback** — no keywords matched from any category above |

### Priority Rules

| Priority | Trigger Keywords |
|---|---|
| `high` | urgent, critical, asap, immediately, cannot, can't, blocked, production, data loss, refund, charge, overcharged |
| `medium` | slow, performance, sometimes, intermittent, delay, occasionally |
| `low` | **Fallback** — no urgency keywords matched |

### Special Override Rule
If `category = bug` AND the text contains the word `production` → priority is **always escalated to high** regardless of any other priority keywords. This ensures production outages are never missed.

### Routing by Classification Result

| Category | Priority | Slack Channel |
|---|---|---|
| billing | high | `#urgent-support` |
| billing | medium / low | `#billing-support` |
| bug | any | `#bug-reports` |
| feature_request | any | `#feature-requests` |
| general | any | `#general-support` |

### Example Node Output
```json
{
  "category": "billing",
  "priority": "high",
  "tags": ["invoice", "asap"],
  "reason": "Matched billing keyword: \"invoice\". Matched high-priority keyword: \"asap\"."
}
```

---

*Submitted by Ajisafe Olalekan — Purple Merit Technologies N8N Automation Specialist Assessment, April 2026.*