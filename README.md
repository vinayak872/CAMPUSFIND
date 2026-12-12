# CampusFind

**Smart Campus Lost & Found System — Centralized lost-and-found reporting, rule-based match discovery, and verified ownership recovery for university campuses.**

---

## Table of Contents
1. [Project Overview](#project-overview)
2. [Problem Statement](#problem-statement)
3. [Proposed Solution](#proposed-solution)
4. [Core Features](#core-features)
5. [Smart Matching Algorithm](#smart-matching-algorithm)
6. [Technology Stack](#technology-stack)
7. [Application Architecture](#application-architecture)
8. [Folder Structure](#folder-structure)
9. [Database Schema](#database-schema)
10. [REST API Documentation](#rest-api-documentation)
11. [Prerequisites](#prerequisites)
12. [Installation Instructions](#installation-instructions)
13. [Environment Variable Configuration](#environment-variable-configuration)
14. [Running Frontend and Backend](#running-frontend-and-backend)
15. [Testing Instructions](#testing-instructions)
16. [Screenshots](#screenshots)
17. [Known Limitations](#known-limitations)
18. [Future Enhancements](#future-enhancements)
19. [AI Development Experience](#ai-development-experience)
20. [Author](#author)

---

## Project Overview
CampusFind is a full-stack MERN (`MongoDB`, `Express.js`, `React.js`, `Node.js`) web application built for the **Frigga Cloud Software Developer Intern Assessment**. It replaces scattered campus WhatsApp messages and notice-board posts with a structured, searchable, and privacy-aware platform where students can report lost or found items, inspect rule-based match suggestions, submit private ownership claims, and confirm item recovery.

---

## Problem Statement
University students frequently lose personal belongings—such as laptops, ID cards, keys, wallets, and textbooks—across libraries, cafeterias, and lecture halls. Existing campus recovery workflows depend on fragmented WhatsApp groups, social media stories, or manual help-desk logs, which suffer from:
- Messages getting buried quickly in active group chats.
- No structured filtering by item category, campus location, or status.
- Publicly exposing sensitive ownership details when trying to verify who owns an item.
- No clear lifecycle tracking to show whether an item is still active or already recovered.

---

## Proposed Solution
CampusFind provides one centralized campus portal with:
- **Structured Reporting:** Standardized categories (`Electronics`, `ID Cards`, `Wallets`, `Keys`, `Books`, `Accessories`, `Others`) and predefined campus locations.
- **Search & Multi-Criteria Filtering:** Real-time keyword search across titles and descriptions paired with category, location, type (`lost`/`found`), status (`active`/`recovered`), sorting, and pagination.
- **Explainable Rule-Based Matching:** Deterministic attribute scoring (`0–100`) that pairs active lost reports with active found reports and explains why they matched.
- **Private Ownership Verification:** Claimants submit private `ownershipDescription` proofs visible only to the claimant and the found item's reporter. Approving one claim atomically marks the item `recovered` and rejects competing pending claims inside a MongoDB transaction.

---

## Core Features
- **JWT Authentication & Security:** Registration and login with `bcryptjs` password hashing (minimum 8 characters), email normalization, rate limiting (`429` protection), and automatic client-side expired-token handling.
- **Lost & Found Item Management:** Full CRUD (`POST`, `GET`, `PATCH`, `DELETE`) with strict owner authorization, mass-assignment whitelisting, and optional `http://`/`https://` image URLs (with Lucide category icon fallbacks).
- **Rule-Based Smart Matching:** Compares opposite item types (`lost` ↔ `found`), excludes `recovered` items and self, scores up to 100 points, filters `>= 60`, sorts descending, and caps at 10 results.
- **Transactional Claim Workflow:** Prevents self-claims, lost-item claims, recovered-item claims, duplicate claims, and concurrent double-approvals.
- **Personal Dashboard & Management Pages:** Live statistics derived from real database records, My Reports management, Claim Management (Received & Submitted tabs), and responsive mobile/desktop UI.

---

## Smart Matching Algorithm
Implemented in [`server/utils/matchingAlgorithm.js`](server/utils/matchingAlgorithm.js) without ML or external AI APIs so every score is deterministic, transparent, and easy to audit.

### Scoring Rules (Max Score: 100)
| Attribute | Rule | Points |
| :--- | :--- | :---: |
| **Category** | Exact match (case-insensitive, trimmed) | `+30` |
| **Location** | Exact campus location match (case-insensitive, trimmed) | `+30` |
| **Color** | Exact color match (case-insensitive, trimmed) | `+20` |
| **Title** | Word-based similarity (excludes filler words; matches when ≥ 50% of shorter title's words overlap) | `+10` |
| **Event Date** | Dates within 3 days (`72 hours` inclusive) | `+10` |

- **Filters Applied:** Opposite `type` only (`lost` ↔ `found`), `status === 'active'` only, original item excluded, missing attributes earn `0` points, minimum threshold `60`, sorted highest first, max `10` results.
- **Important Note:** The output is explicitly labeled as a **matching score (0–100)** based on shared attributes—never a probability or guarantee of ownership.

### Worked Example
Suppose a student reports a **Lost** item:
- **Title:** `"Black Casio Scientific Calculator"`
- **Category:** `Electronics`, **Location:** `Central Library`, **Color:** `Black`, **Date:** `2026-12-08`

And another student reports an active **Found** item:
- **Title:** `"Casio Scientific Calculator"`
- **Category:** `Electronics`, **Location:** `Central Library`, **Color:** `Black`, **Date:** `2026-12-09`

| Check | Result | Points |
| :--- | :--- | :---: |
| Opposite type & active status | `lost` vs `found` (`active`) | Eligible |
| Same category | `electronics` === `electronics` | `+30` |
| Same location | `central library` === `central library` | `+30` |
| Same color | `black` === `black` | `+20` |
| Similar title | Shared words `{casio, scientific, calculator}` (3/3 = 100% ≥ 50%) | `+10` |
| Event dates within 3 days | `1 day` apart (≤ 3 days) | `+10` |
| **Total Matching Score** | **Returned with all 5 reasons** | **`100 / 100`** |

---

## Technology Stack
- **Frontend:** React.js (Vite), Tailwind CSS v4, React Router (`react-router-dom`), Axios, Lucide React
- **Backend:** Node.js, Express.js (v5), Mongoose (v9), JSON Web Tokens (`jsonwebtoken`), `bcryptjs`, `cors`, `dotenv`
- **Database:** MongoDB Atlas (replica set required for multi-document transactions)
- **Tooling & Testing:** Node.js native test runner (`node --test`), `oxlint`, `nodemon`

---

## Application Architecture

```mermaid
flowchart LR
    U["Student Browser (React + Vite + Tailwind)"] -->|Axios + Bearer JWT| R["Express REST API (/api/*)"]
    R --> MW["Middleware (CORS, Rate Limiter, JWT Auth, ObjectId Validator, Error Handler)"]
    MW --> C["Controllers (Auth, Item, Claim, Health)"]
    C --> MA["Rule-Based Matching Engine (utils/matchingAlgorithm.js)"]
    C --> M["Mongoose Models (User, Item, Claim)"]
    M --> DB[("MongoDB Atlas (Replica Set)")]
```

---

## Folder Structure

```text
campusFind/
├── .gitignore
├── README.md
├── docs/
│   ├── code0-experience.md         # AI / Code0 interaction log template
│   ├── testing.md                  # QA test matrix, bug fixes, and results
│   └── screenshots/                # Screenshot placeholders for submission
├── client/                         # React + Vite frontend
│   ├── .env.example
│   ├── index.html
│   ├── package.json
│   ├── vite.config.js
│   └── src/
│       ├── App.jsx
│       ├── main.jsx
│       ├── index.css
│       ├── components/             # Navbar, Footer, ItemCard, SearchBar, FilterPanel, StatusBadge, MatchScore, Pagination, etc.
│       ├── context/                # AuthContext & AuthProvider
│       ├── hooks/                  # useAuth, useDebounce
│       ├── layouts/                # MainLayout
│       ├── pages/                  # Home, Login, Register, Browse, Report, ItemDetails, Dashboard, MyReports, Claims, 404
│       ├── services/               # api.js, authService.js, itemService.js, claimService.js
│       └── utils/                  # constants.js, formatters.js
└── server/                         # Node.js + Express backend
    ├── .env.example
    ├── package.json
    ├── server.js
    ├── config/db.js
    ├── controllers/                # authController, itemController, claimController, healthController
    ├── middleware/                 # authMiddleware, dbCheckMiddleware, errorMiddleware, rateLimitMiddleware, validateObjectId
    ├── models/                     # User, Item, Claim
    ├── routes/                     # authRoutes, itemRoutes, claimRoutes, healthRoutes
    ├── tests/                      # auth.test.js, items.test.js, claims.test.js, matchingAlgorithm.test.js, models.test.js, middleware.test.js, verifyDb.js
    └── utils/                      # AppError, asyncHandler, constants, jwt, matchingAlgorithm, validators
```

---

## Database Schema

### `User`
| Field | Type | Constraints / Notes |
| :--- | :--- | :--- |
| `name` | String | Required, trimmed, 2–80 chars |
| `email` | String | Required, unique, trimmed, lowercase, email regex |
| `password` | String | Required, min 8 chars, hashed via `bcryptjs` (`select: false`) |
| `createdAt`, `updatedAt` | Date | Managed by Mongoose `timestamps: true` |

### `Item`
| Field | Type | Constraints / Notes |
| :--- | :--- | :--- |
| `title` | String | Required, 3–120 chars |
| `description` | String | Required, 10–1500 chars |
| `category` | String | Required, enum (`Electronics`, `ID Cards`, `Wallets`, `Keys`, `Books`, `Accessories`, `Others`) |
| `color` | String | Required, 2–50 chars |
| `location` | String | Required, enum (12 predefined campus locations) |
| `date` | Date | Required, validated non-future date |
| `imageUrl` | String | Optional, validated `http://` or `https://` URL |
| `type` | String | Required, enum (`lost`, `found`) |
| `status` | String | Enum (`active`, `recovered`), default `active` |
| `reportedBy` | ObjectId (`User`) | Required, indexed |
| `createdAt`, `updatedAt` | Date | Managed by Mongoose `timestamps: true` |

### `Claim`
| Field | Type | Constraints / Notes |
| :--- | :--- | :--- |
| `itemId` | ObjectId (`Item`) | Required |
| `claimantId` | ObjectId (`User`) | Required |
| `ownershipDescription` | String | Required, 10–1000 chars (private to claimant & finder) |
| `status` | String | Enum (`pending`, `approved`, `rejected`), default `pending` |
| `createdAt`, `updatedAt` | Date | Unique compound index on `{ itemId: 1, claimantId: 1 }` |

---

## REST API Documentation

### Health & Authentication
| Method & Endpoint | Access | Description |
| :--- | :--- | :--- |
| `GET /api/health` | Public | Returns API status and MongoDB connection state (`200`) |
| `POST /api/auth/register` | Public (Rate-limited) | Register user, hash password, return JWT + user (`201`) |
| `POST /api/auth/login` | Public (Rate-limited) | Verify credentials, return JWT + user (`200` / `401`) |
| `GET /api/auth/me` | Protected (`Bearer`) | Get currently authenticated user (`200` / `401`) |

### Items & Smart Matching
| Method & Endpoint | Access | Description |
| :--- | :--- | :--- |
| `GET /api/items` | Public | Search (`search`/`q`), filter (`type`, `category`, `location`, `status`), sort, paginate (`200`) |
| `GET /api/items/my-items` | Protected | List reports created by authenticated user (`200`) |
| `POST /api/items` | Protected | Create a lost or found report (`201`) |
| `GET /api/items/:id` | Public | Get public item details (`200` / `400` / `404`) |
| `GET /api/items/:id/matches` | Public | Get up to 10 rule-based opposite-type matches with `matchingScore >= 60` (`200`) |
| `PATCH /api/items/:id` | Protected (Owner) | Update whitelisted item fields (`200` / `403` / `404`) |
| `DELETE /api/items/:id` | Protected (Owner) | Delete item and clean up associated claims (`200` / `403` / `404`) |

### Ownership Claims
| Method & Endpoint | Access | Description |
| :--- | :--- | :--- |
| `POST /api/claims` | Protected | Submit private ownership/recovery claim on an active item (`201`) |
| `GET /api/claims/my-claims` | Protected | List claims submitted by the authenticated user (`200`) |
| `GET /api/claims/received` | Protected | List claims received on the user's reported items (`200`) |
| `PATCH /api/claims/:id/status` | Protected (Reporter) | Approve or reject a pending claim inside a MongoDB transaction (`200` / `403` / `409`) |

---

## Prerequisites
- **Node.js** `v20+` (verified on `v26.4.0`) and **npm**
- **MongoDB Atlas** free-tier cluster (or a local MongoDB replica set for transaction support)
- **Git**

---

## Installation Instructions

```bash
# 1. Clone the repository
git clone <your-github-repo-url>
cd campusFind

# 2. Install backend dependencies
cd server
npm install

# 3. Install frontend dependencies
cd ../client
npm install
```

---

## Environment Variable Configuration

Create `.env` files from the provided templates (never commit `.env` files):

### Backend (`server/.env`)
Copy [`server/.env.example`](server/.env.example) to `server/.env`:
```env
PORT=5000
NODE_ENV=development
CLIENT_URL=http://localhost:5173
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster-url>/campusfind?retryWrites=true&w=majority
JWT_SECRET=<your-long-random-secret>
JWT_EXPIRES_IN=7d
```
Generate a strong `JWT_SECRET` locally:
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

### Frontend (`client/.env`)
Copy [`client/.env.example`](client/.env.example) to `client/.env`:
```env
VITE_API_URL=http://localhost:5000/api
```

---

## Running Frontend and Backend

Start the backend and frontend in two separate terminals:

```bash
# Terminal 1: Start Express API
cd server
npm run dev
```

```bash
# Terminal 2: Start React + Vite frontend
cd client
npm run dev
```

- Frontend URL: `http://localhost:5173`
- Backend API URL: `http://localhost:5000`
- Health Check: `http://localhost:5000/api/health`

---

## Testing Instructions

```bash
# Run backend unit and API tests (55 tests via Node test runner)
cd server
npm test

# Verify live MongoDB Atlas connection using server/.env
npm run db:check

# Run frontend linter and production build
cd ../client
npm run lint
npm run build
```

See [`docs/testing.md`](docs/testing.md) for the complete QA test report, bugs identified, fixes implemented, and verified manual and automated results.

---

## Screenshots

> **Placeholder Notice:** Replace the placeholder paths below after saving actual application screenshots inside [`docs/screenshots/`](docs/screenshots/).

| Screen | Reference Path |
| :--- | :--- |
| Home Page (Hero, Search, Live Stats, Recent Items) | [`docs/screenshots/home-page.png`](docs/screenshots/home-page.png) *(placeholder — replace with actual screenshot)* |
| Browse & Filter Items | [`docs/screenshots/browse-items.png`](docs/screenshots/browse-items.png) *(placeholder — replace with actual screenshot)* |
| Item Details & Smart Match Score | [`docs/screenshots/item-matches.png`](docs/screenshots/item-matches.png) *(placeholder — replace with actual screenshot)* |
| Claim Management Workflow | [`docs/screenshots/claim-management.png`](docs/screenshots/claim-management.png) *(placeholder — replace with actual screenshot)* |
| Mobile Responsive View (`375px`) | [`docs/screenshots/mobile-view.png`](docs/screenshots/mobile-view.png) *(placeholder — replace with actual screenshot)* |

---

## Known Limitations
- **MongoDB Replica Set Requirement:** `PATCH /api/claims/:id/status` uses Mongoose multi-document transactions, which require a MongoDB replica set (supported out-of-the-box on MongoDB Atlas, but not on an uninitialized standalone local `mongod`).
- **No Binary File Uploads:** Items accept optional `http://`/`https://` `imageUrl` links rather than uploading files to S3/Cloudinary to avoid paid storage dependencies.
- **In-Memory Rate Limiting:** `authRateLimiter` stores per-IP counters in memory; it resets on server restart and does not share state across multiple server instances.
- **No In-App Chat:** After a claim is approved, the claimant's email is revealed to the finder for direct handoff coordination.

---

## Future Enhancements
- Direct campus email domain verification and password reset emails.
- Optional image upload with presigned cloud object storage and client-side compression.
- Email or in-app notifications when a new item scores `>= 80` against a student's active report.
- Admin moderation dashboard for campus security / student affairs staff.
- Redis-backed distributed rate limiting for horizontal scaling.

---

## AI Development Experience

### Code0 Usage & Monthly Organizational Limit
- **Code0** was part of the assessment environment, however **Code0 reached its monthly organizational usage limit** during the assessment window.
- All genuine Code0 interaction slots are preserved in [`docs/code0-experience.md`](docs/code0-experience.md) without any fabricated prompts or contributions.

### Supplementary Development Tool
- **Google Antigravity** was used as a supplementary development tool to assist with MERN stack architecture, backend/frontend implementation, edge-case debugging, automated test coverage, and documentation verification—with every change reviewed and manually verified locally using MongoDB Atlas and dummy user accounts.

See [`docs/code0-experience.md`](docs/code0-experience.md) for the full Code0 and AI development log.

---

## Author
**Vinayak Kumar**
Built for the **Frigga Cloud Software Developer Intern Assessment**.
