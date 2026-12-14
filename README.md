# Medicine Research Assistant (MERN)

A production-style medical research and educational web application built with **MongoDB, Express, React (Vite), and Node.js**.

> **Medical Disclaimer:** This application is strictly for research and educational purposes. It is **not** a diagnostic or prescribing tool.

## Setup

### 1. Backend (`server/`)
```bash
cd server
cp .env.example .env
# Edit .env with your MONGO_URI, JWT_SECRET, ANTHROPIC_API_KEY, and CLAUDE_MODEL
npm install
npm run seed
npm run dev
```

### 2. Frontend (`client/`)
```bash
cd client
cp .env.example .env
npm install
npm run dev
```

## Demo Accounts (from `npm run seed`)
All seeded accounts use password `Password123!`:
- **Admin:** `admin@medresearch.local`
- **Doctor:** `doctor@medresearch.local`
- **Pharmacist:** `pharmacist@medresearch.local`
- **Researcher:** `researcher@medresearch.local`

## Features by Role
- **Researcher / Student, Doctor / Clinician, Pharmacist:** Drug search (RxNorm + openFDA), Drug Interaction Checker (openFDA + Claude AI), PubMed paper search & citation export (APA, MLA, Vancouver, BibTeX, PDF), ClinicalTrials.gov search, MedlinePlus disease info, AI Research Assistant (SSE streaming), Prescription Analyzer (image/PDF/text + PDF export), Saved-Topic Alerts, Personal Search History.
- **Admin:** All above features plus Admin Analytics Dashboard (Recharts + MongoDB aggregations) and User Role/Status Management.

## Key API Endpoints
- `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`
- `GET /api/auth/users`, `PATCH /api/auth/users/:id`, `DELETE /api/auth/users/:id` (Admin)
- `GET /api/drugs/autocomplete`, `GET /api/drugs/search`, `GET /api/drugs/:name`
- `POST /api/interactions/check`, `GET /api/interactions/history`
- `GET /api/research/papers`, `GET /api/research/trials`, `GET /api/research/diseases`, `POST /api/research/citations`
- `GET /api/chat`, `POST /api/chat`, `POST /api/chat/:id/messages` (SSE)
- `POST /api/prescriptions/extract`, `POST /api/prescriptions/analyze`, `GET /api/prescriptions/:id/pdf`
- `GET /api/alerts`, `POST /api/alerts`, `GET /api/alerts/notifications`
- `GET /api/analytics/history`, `GET /api/analytics/admin` (Admin)

## Data Sources
- **openFDA** (FDA Drug Labels)
- **RxNorm** (NLM Drug Normalization)
- **NCBI PubMed E-utilities**
- **ClinicalTrials.gov API v2**
- **MedlinePlus Web Service**
- **Anthropic Claude API** (`CLAUDE_MODEL` env var)

## Limitations
- External APIs (openFDA, PubMed, ClinicalTrials.gov, MedlinePlus) are subject to upstream rate limits and availability.
- AI-generated summaries and prescription explanations are educational and must be verified against primary clinical sources.
