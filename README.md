# InterPay — Mobile Money Transfer App

> A full-stack mobile money transfer simulator built for our Computer Science Capstone project. InterPay replicates the behavior of real West African mobile money operators (Orange, MTN, Moov, Wave) across multiple countries using a microservices architecture.

---

## 📋 Table of Contents

- [Overview](#overview)
- [Architecture](#architecture)
- [Features](#features)
- [Tech Stack](#tech-stack)
- [Database Schema](#database-schema)
- [Project Structure](#project-structure)
- [Setup Guide](#setup-guide)
- [API Reference](#api-reference)
- [Two-Machine Demo Setup](#two-machine-demo-setup)
- [Test Accounts](#test-accounts)
- [Authors](#authors)

---

## Overview

InterPay simulates a mobile money broker platform serving **Côte d'Ivoire**, **Sénégal**, and **Burkina Faso**. Because real operator APIs are unavailable, each operator is simulated by an independent Express server with its own MySQL database table — replicating what would be real third-party servers in production.

A central **Gateway** (the broker) orchestrates all transactions: it debits the sender's operator, credits the receiver's operator, and logs every transaction to the `broker` table.

---

## Architecture

```
┌─────────────────────────────────────────────────────────┐
│                   Frontend (React SPA)                  │
│                    Capstone.html                        │
└───────────────────────┬─────────────────────────────────┘
                        │ REST API calls
                        ▼
┌─────────────────────────────────────────────────────────┐
│              MACHINE A — Gateway (port 5000)            │
│         Broker / Orchestrator for all CI operators      │
├────────────┬────────────┬────────────┬──────────────────┤
│  Moov CI   │ Orange CI  │   MTN CI   │    Wave CI       │
│  port 5001 │ port 5002  │ port 5003  │   port 5004      │
│moov_clients│orange_clien│ mtn_clients│  wave_clients    │
└────────────┴────────────┴────────────┴──────────────────┘
                        │ HTTP (cross-machine)
                        ▼
┌─────────────────────────────────────────────────────────┐
│             MACHINE B — GatewayB (port 5009)            │
│       Broker for Sénégal + Burkina Faso operators       │
├───────────┬───────────┬────────────┬────────────────────┤
│  Wave SN  │ Orange SN │ Orange BF  │    Moov BF         │
│ port 5005 │ port 5006 │ port 5007  │   port 5008        │
│wave_sn_cl.│orange_sn_.│orange_bf_. │ moov_bf_clients    │
└───────────┴───────────┴────────────┴────────────────────┘
```

### Key Design Decisions

- **One server per operator** — mirrors a real-world architecture where each mobile network has its own backend
- **Broker pattern** — the Gateway never touches money directly; it calls `/internal/debit` and `/internal/credit` on operator servers
- **Rollback on failure** — if credit fails after debit, the debit is reversed automatically
- **account_phone column** — every transaction stores the logged-in user's phone separately so history works even when paying from another number
- **NETWORK_COUNTRY operator codes** — `ORANGE_CI`, `WAVE_SN`, `MOOV_BF` etc. for full traceability in the broker table

---

## Features

### 🔐 Authentication
- Phone number detection with operator auto-detection (spinner → badge)
- JWT authentication (24h expiry)
- Supports CI (01/05/07), Sénégal (77/76), Burkina (55/60) prefixes
- Register with welcome balance of 10,000 XOF

### 💸 Send Money
- Single-page flow: source operator chips → receiver → amount → PIN → Send
- Quick contact chips (horizontal scroll)
- Quick amount buttons (1k / 5k / 10k / 25k)
- "Je paye les frais" toggle — sender can absorb transaction fees
- Real-time fee preview before sending
- Confirmation modal with full breakdown
- Inter-operator fee (0.5%) added on top of base fee (1%) for cross-network transfers

### 🌍 International Transfer
- Côte d'Ivoire ↔ Sénégal ↔ Burkina Faso
- Dynamic country list — excludes the user's own country
- Destination network chips (Wave SN, Orange SN, Orange BF, Moov BF)
- 2% international fee
- Full debit + credit across machines

### 🎁 Gift Cards
- Amazon, Apple/iTunes, Google Play, Netflix, Steam
- Quick amounts + custom amount field
- Choose payment operator and phone number
- Auto-generated 16-character gift card code (XXXX-XXXX-XXXX-XXXX)
- Merchant virtual ledger credited on each purchase

### 📊 History & Transaction Details
- Full transaction history (sender, receiver, or account_phone match)
- Color-coded transaction details with operator route display
- `ORANGE_CI → WAVE_SN` style routing shown clearly

### 🖼️ Profile Photo
- Upload from device gallery
- Persisted in `localStorage` per phone number
- Delete option via centered modal

### 🎨 Adaptive UI
- Hero banner adapts: `🇨🇮 Wave · Orange · MTN · Moov` vs `🇸🇳 Wave SN · Orange SN` vs `🇧🇫 Orange BF · Moov BF`
- Send operators adapt to logged-in user's country
- International destinations exclude user's own country

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 18 (single HTML file, CDN), Tailwind CSS |
| Backend | Node.js, Express.js |
| Database | MySQL (via XAMPP) |
| Auth | JWT (jsonwebtoken), bcrypt |
| Process manager | concurrently |
| HTTP (internal) | node-fetch + X-Internal-Secret header |

---

## Database Schema

### Machine A — `interpay_app`

```sql
moov_clients      -- Moov CI clients (prefix 01)
orange_clients    -- Orange CI clients (prefix 07)
mtn_clients       -- MTN CI clients (prefix 05)
wave_clients      -- Wave CI clients (prefix 07/05/01 — detected via DB lookup)
broker            -- ALL transactions log
gift_cards        -- Gift card purchase records
merchants         -- Virtual ledger for gift card companies
```

### Machine B — `interpay_app`

```sql
wave_sn_clients   -- Wave SN (prefix 77)
orange_sn_clients -- Orange SN (prefix 76)
orange_bf_clients -- Orange BF (prefix 55)
moov_bf_clients   -- Moov BF (prefix 60)
broker            -- SN+BF transactions log
gift_cards
merchants
```

### `broker` table structure

```sql
id                INT AUTO_INCREMENT PRIMARY KEY
sender_phone      VARCHAR(15)     -- e.g. 0712345678
sender_operator   VARCHAR(20)     -- e.g. ORANGE_CI
receiver_phone    VARCHAR(15)     -- e.g. 7712345678
receiver_name     VARCHAR(100)    -- e.g. Mamadou Diallo (Sénégal)
receiver_operator VARCHAR(20)     -- e.g. WAVE_SN
account_phone     VARCHAR(15)     -- logged-in user's phone (for history)
amount            DECIMAL(15,2)
fee               DECIMAL(15,2)
type              ENUM('transfer','deposit','giftcard')
status            ENUM('success','failed','pending')
error_message     TEXT
created_at        TIMESTAMP
```

---

## Project Structure

```
Test/                              ← Machine A root
├── .env                           ← Environment variables
├── package.json                   ← Starts 5 CI servers concurrently
├── Frontend/
│   └── Capstone.html              ← Full React SPA (single file)
├── Gateway/
│   ├── server.js                  ← Express app, mounts all routes
│   ├── middleware/
│   │   └── authMiddleware.js      ← JWT verification
│   ├── routes/                    ← One file per endpoint group
│   ├── controllers/               ← Request handlers
│   └── services/
│       └── gatewayService.js      ← Core business logic (debit/credit/broker)
├── Operators/
│   ├── moov/server.js             ← port 5001
│   ├── orange/server.js           ← port 5002
│   ├── mtn/server.js              ← port 5003
│   └── wave/server.js             ← port 5004
├── shared/
│   ├── db.js                      ← MySQL connection pool
│   └── operatorServer.js          ← Factory: creates any operator server
└── scripts/
    ├── setup.sql                  ← Creates all tables
    └── seedAll.js                 ← Seeds test accounts

interpay-b/                        ← Machine B root (classmate)
├── .env
├── package.json                   ← Starts GatewayB + 4 intl servers
├── GatewayB/
│   ├── server.js                  ← Broker for SN+BF (port 5009)
│   └── brokerService.js           ← Business logic for SN+BF
└── Operators/
    ├── wave_sn/server.js          ← port 5005
    ├── orange_sn/server.js        ← port 5006
    ├── orange_bf/server.js        ← port 5007
    └── moov_bf/server.js          ← port 5008
```

---

## Setup Guide

### Prerequisites

- [Node.js](https://nodejs.org) v18+
- [XAMPP](https://www.apachefriends.org) (Apache + MySQL)
- Both machines on the same WiFi network

### Machine A Setup

```bash
# 1. Clone / copy project to C:\xampp\htdocs\Test

# 2. Install dependencies
npm install

# 3. Start XAMPP → Apache + MySQL

# 4. Open phpMyAdmin → run scripts/setup.sql

# 5. Seed test accounts
node scripts/seedAll.js

# 6. Get your local IP (note it for Machine B)
ipconfig
# → look for IPv4 Address: 192.168.X.XX

# 7. Start all servers
npm start
# Starts: Gateway(5000), Moov(5001), Orange(5002), MTN(5003), Wave(5004)
```

### Machine B Setup

```bash
# 1. Copy interpay-b folder to Machine B

# 2. Edit .env → replace X.X with Machine A's IP
MOOV_CI_URL=http://192.168.X.XX:5001
ORANGE_CI_URL=http://192.168.X.XX:5002
MTN_CI_URL=http://192.168.X.XX:5003
WAVE_CI_URL=http://192.168.X.XX:5004

# 3. Install dependencies
npm install

# 4. phpMyAdmin → run MachineB_setup.sql

# 5. Seed test accounts
node MachineB_seedAll.js

# 6. Start all servers
npm start
# Starts: GatewayB(5009), WaveSN(5005), OrangeSN(5006), OrangeBF(5007), MoovBF(5008)
```

### Frontend (Capstone.html)

Open `Frontend/Capstone.html` in a browser. Make sure `API_BASE` in the file points to the correct Gateway:

```js
// Machine A users
const API_BASE = 'http://localhost:5000/api';

// Machine B users (classmate)
const API_BASE = 'http://localhost:5009/api';
```

---

## API Reference

All endpoints except `/auth/login` and `/auth/register` require:
```
Authorization: Bearer <token>
```

### Auth

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/auth/login` | Login with phone + PIN |
| POST | `/api/auth/register` | Create account |
| POST | `/api/auth/logout` | Logout |

### Transfer

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/transfer` | Send money (any operator) |
| POST | `/api/transfer/international` | Cross-country transfer |

### Wallet & History

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/wallet/balance` | Get current balance |
| GET | `/api/history` | Get transaction history |
| POST | `/api/deposits` | Deposit from external account |

### Gift Cards

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/giftcards/purchase` | Purchase a gift card |

### Internal (operator-to-operator, secret required)

| Method | Endpoint | Description |
|---|---|---|
| POST | `/internal/debit` | Debit an account (with PIN) |
| POST | `/internal/credit` | Credit an account |
| GET | `/internal/balance/:phone` | Get account balance |
| GET | `/internal/account/:phone` | Get account details |

---

## Two-Machine Demo Setup

```
Machine A ──WiFi──► Machine B
(CI operators)      (SN + BF operators)

You login: 0712345678 (ORANGE_CI)
Classmate runs:     Wave SN (5005), Orange SN (5006)
                    Orange BF (5007), Moov BF (5008)

You send to: 7712345678 (WAVE_SN)
→ Machine A Gateway debits your Orange CI account
→ Machine A calls Machine B port 5005
→ Machine B credits Mamadou Diallo's Wave SN account ✅
→ Broker logs: ORANGE_CI → WAVE_SN, Success
```

---

## Test Accounts

### Machine A — Côte d'Ivoire

| Operator | Phone | PIN | Balance |
|---|---|---|---|
| Moov CI | `0112345678` | `1234` | 100,000 XOF |
| Orange CI | `0712345678` | `1234` | 150,000 XOF |
| MTN CI | `0512345678` | `1234` | 80,000 XOF |
| Wave CI | `0712398765` | `1234` | 120,000 XOF |
| Wave CI | `0512398765` | `5678` | 40,000 XOF |

### Machine B — Sénégal

| Operator | Phone | PIN | Balance |
|---|---|---|---|
| Wave SN | `7712345678` | `1234` | 50,000 XOF |
| Wave SN | `7798765432` | `5678` | 30,000 XOF |
| Orange SN | `7612345678` | `1234` | 75,000 XOF |
| Orange SN | `7687654321` | `5678` | 40,000 XOF |

### Machine B — Burkina Faso

| Operator | Phone | PIN | Balance |
|---|---|---|---|
| Orange BF | `5512345678` | `1234` | 60,000 XOF |
| Orange BF | `5587654321` | `5678` | 35,000 XOF |
| Moov BF | `6012345678` | `1234` | 45,000 XOF |
| Moov BF | `6076543210` | `5678` | 25,000 XOF |

---

## Authors

Built as a Computer Science Capstone project.

- **[Joel Amani]** — Machine A, Gateway, Frontend, Database design
- **[Dembele Oumar François]** — Machine B, International servers (Sénégal + Burkina Faso)

---

## License

This project is built for academic purposes. All operator names, logos, and branding belong to their respective owners.
