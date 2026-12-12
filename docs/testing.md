# CampusFind QA & Testing Report

**Author / QA Reviewer:** Vinayak Kumar  
**Date:** 2026-12-12  
**Scope:** Full-stack code review, automated Node unit/API tests (`server/tests/*.test.js`), frontend static analysis & production build (`oxlint`, `vite build`), live MongoDB Atlas connection & manual end-to-end testing with dummy accounts, temporary local MongoDB replica-set E2E verification, and Chrome DevTools walkthrough (desktop `1280×800` and mobile `375×812`).

---

## 1. Test Case Matrix

| Test ID | Test Scenario | Expected Result | Actual Result | Status |
| :--- | :--- | :--- | :--- | :--- |
| **TC-01** | User registration (`POST /api/auth/register` & `/register`) | Account created (`201`), email normalized, password hashed (`bcryptjs`), JWT issued, password omitted, redirected to `/dashboard` | Verified via `auth.test.js`, MongoDB E2E, and Chrome UI (`Finder Sam`, `Owner Maya`) | **Pass** |
| **TC-02** | Duplicate registration (`POST /api/auth/register`) | Rejects duplicate email (case/whitespace-insensitive) with `409 Conflict` | Verified via `auth.test.js` (`PRIYA@campus.edu` vs `priya@campus.edu` → `409`) | **Pass** |
| **TC-03** | Login with correct credentials (`POST /api/auth/login` & `/login`) | Returns `200 OK`, valid JWT, safe user payload without password | Verified via `auth.test.js` and Chrome UI (`sam.qa@campus.edu` → `/dashboard`) | **Pass** |
| **TC-04** | Login with incorrect credentials (`POST /api/auth/login` & `/login`) | Rejects wrong password or unknown email with generic `401` `"Invalid email or password"` and displays alert banner | Verified via `auth.test.js` and Chrome UI (`WrongPass1` showed `"Invalid email or password"`) | **Pass** |
| **TC-05** | Unauthorized API & route access (`/api/auth/me`, `/api/items`, `/api/claims`, `/dashboard`) | Missing, invalid, or expired JWT returns `401`; unauthenticated UI access redirects to `/login` | Verified via `auth.test.js`, `items.test.js`, `claims.test.js`, MongoDB E2E expired JWT (`401`), and Chrome UI redirect | **Pass** |
| **TC-06** | Lost item reporting (`POST /api/items` & `/report`) | Authenticated user creates `lost` item (`201`, status `active`), redirects to `/items/:id` | Verified via `items.test.js`, MongoDB E2E, and Chrome UI (`"Hydro Flask Water Bottle"`) | **Pass** |
| **TC-07** | Found item reporting (`POST /api/items` & `/report`) | Authenticated user creates `found` item (`201`, status `active`), redirects to `/items/:id` | Verified via `items.test.js`, MongoDB E2E, and Chrome UI (`"Blue Hydro Flask Bottle"`) | **Pass** |
| **TC-08** | Item editing (`PATCH /api/items/:id`) | Owner updates whitelisted fields (`200`); mass-assignment fields like `reportedBy` ignored | Verified via `items.test.js` and MongoDB E2E | **Pass** |
| **TC-09** | Item deletion (`DELETE /api/items/:id`) | Owner deletes item (`200`), subsequent `GET /api/items/:id` returns `404`, associated claims cleaned up | Verified via `items.test.js` (`200` + `404`) | **Pass** |
| **TC-10** | Unauthorized item modification (`PATCH`/`DELETE /api/items/:id`) | Non-owner receives `403 Forbidden` | Verified via `items.test.js` (`403` on both `PATCH` and `DELETE`) | **Pass** |
| **TC-11** | Search and filtering (`GET /api/items` & `/items`) | Searches title/description, filters by `type`, `category`, `location`, `status`, paginates and sorts | Verified via `items.test.js`, MongoDB E2E, and Chrome UI (`search=Hydro&type=found`) | **Pass** |
| **TC-12** | Smart matching algorithm (`utils/matchingAlgorithm.js` & `GET /api/items/:id/matches`) | Opposite active items scored `0–100` (threshold `>= 60`, max `10`, sorted desc, excludes recovered/self, fails soft on invalid inputs) | Verified via 25 unit + 2 API tests in `matchingAlgorithm.test.js` and Chrome UI (`100 / 100` match + 5 reasons) | **Pass** |
| **TC-13** | Ownership claim submission (`POST /api/claims` & `/items/:id`) | Non-owner submits private `ownershipDescription` on any active item (`lost` or `found`) (`201`, `pending`); hidden from non-authorized users | Verified via `claims.test.js` (both active `lost` and `found`), MongoDB E2E, and Chrome UI (`Owner Maya` claim) | **Pass** |
| **TC-14** | Duplicate claim prevention (`POST /api/claims`) | Same claimant cannot submit a second claim for the same item (`409 Conflict`) | Verified via `claims.test.js` (`409 Conflict`) | **Pass** |
| **TC-15** | Claim approval (`PATCH /api/claims/:id/status` & `/claims`) | Approving marks claim `approved`, item `recovered`, rejects competing pending claims, reveals claimant email to finder | Verified via `claims.test.js`, MongoDB replica-set transaction E2E, and Chrome UI modal approval | **Pass** |
| **TC-16** | Claim rejection (`PATCH /api/claims/:id/status`) | Rejecting pending claim sets status `rejected` while keeping found item `active` | Auto-rejection of competing claims verified via `claims.test.js`; explicit rejection branch verified by code inspection (not triggered manually in UI) | **Pass** *(API/unit)* |
| **TC-17** | Unauthorized claim approval (`PATCH /api/claims/:id/status`) | Claimant or third party attempting approval receives `403 Forbidden` | Verified via `claims.test.js` (`403 Forbidden`) | **Pass** |
| **TC-18** | Recovered item handling (`POST /api/claims`, `/items/:id/matches`, `/dashboard`) | Recovered items reject new claims (`409`), are excluded from matches, and update dashboard active/recovered counts | Verified via `claims.test.js`, `matchingAlgorithm.test.js`, and Chrome UI (`/dashboard` `1 My Reports / 0 active`) | **Pass** |
| **TC-19** | Invalid input handling (all endpoints & forms) | Rejects invalid MongoDB IDs (`400`), bad enums/URLs/dates (`400`), short passwords (`400`), malformed JSON (`400`), bad pagination (`400`) | Verified via `models.test.js`, `middleware.test.js`, `auth.test.js`, `items.test.js`, `matchingAlgorithm.test.js` | **Pass** |
| **TC-20** | Mobile responsiveness (`375×812` viewport) | Mobile hamburger menu toggles cleanly and content stacks without horizontal overflow | Verified via Chrome DevTools at `375×812` (mobile drawer opened, 0 console errors, and mobile screenshots visually confirmed zero horizontal overflow; `evaluate_script` timed out waiting for MCP permission) | **Pass** |

---

## 2. Bugs Identified & Fixes Implemented

1. **Axios Cancel Error Wrapping (`client/src/services/api.js`)**
   - *Bug:* The response interceptor wrapped `CanceledError` from `AbortController.abort()` into a plain `new Error(...)`, bypassing `err.name === 'CanceledError'` checks in `useEffect` hooks.
   - *Fix:* Re-throw canceled requests directly (`if (axios.isCancel(error) || error.code === 'ERR_CANCELED') return Promise.reject(error);`).

2. **Missing Global Expired-Token Handling & Env Naming (`client/src/services/api.js`, `AuthProvider.jsx`, `LoginPage.jsx`)**
   - *Bug:* `api.js` checked `VITE_API_BASE_URL` instead of `VITE_API_URL`, and `401` responses mid-session left stale tokens in `localStorage`.
   - *Fix:* Prioritized `VITE_API_URL`, cleared `campusfind_token` on authenticated `401` responses, and dispatched `campusfind:auth-expired` to log the user out and show a session-expired notice on `/login`.

3. **Browse Search Debounce Bypass (`client/src/pages/BrowseItemsPage.jsx`)**
   - *Bug:* `handleSearchChange` updated URL `searchParams` on every keystroke, causing `queryParams` to trigger API requests on every character despite `useDebounce`.
   - *Fix:* Kept `searchInput` local and synced `debouncedSearch` to `searchParams` inside `useEffect` (resetting `page` to `1`).

4. **Orphaned Claims on Item Deletion (`server/controllers/itemController.js`)**
   - *Bug:* Deleting a found item via `DELETE /api/items/:id` left associated `Claim` documents pointing to a non-existent `itemId`.
   - *Fix:* Added `await Claim.deleteMany({ itemId: item._id })` inside `deleteItem`.

5. **Permissive Pagination Parsing (`server/utils/validators.js`, `itemController.js`, `claimController.js`)**
   - *Bug:* `Number.parseInt('1abc', 10)` silently parsed to `1` instead of rejecting invalid query parameters.
   - *Fix:* Added `parseStrictPositiveInt` requiring `/^\d+$/`.

6. **Mongoose 9 Deprecation Warnings (`server/controllers/claimController.js`, `server/tests/models.test.js`)**
   - *Bug:* `{ new: true }` in `findOneAndUpdate` and `validateSync()` in tests emitted Mongoose 9 deprecation warnings.
   - *Fix:* Switched to `{ returnDocument: 'after' }` and `await doc.validate()`.

7. **React Lowercase DOM Attribute Console Errors (`SearchBar.jsx`, `LoginPage.jsx`, `RegisterPage.jsx`, `ReportItemPage.jsx`)**
   - *Bug:* Chrome DevTools logged React errors for `autocorrect` and `autocapitalize`.
   - *Fix:* Updated attributes to `autoCorrect` and `autoCapitalize`; confirmed zero console errors upon reload in Chrome.

8. **Duplicate Pagination UI & Unused Starter Assets (`client/src/components/Pagination.jsx`)**
   - *Fix:* Extracted reusable `Pagination` component used across `BrowseItemsPage`, `MyReportsPage`, and `ClaimManagementPage`, and removed unused Vite template files from `client/src/assets/`.

---

## 3. Automated & Manual Verification Summary

- **Backend (`cd server && npm test`):** **55/55 tests passed** (`0` failures, `0` warnings) across `auth.test.js` (7), `claims.test.js` (6), `items.test.js` (7), `matchingAlgorithm.test.js` (25 unit + 2 endpoint), `middleware.test.js` (4), and `models.test.js` (4).
- **Frontend (`cd client && npm run lint && npm run build`):** `oxlint` passed with **0 warnings and 0 errors** across 39 files; `vite build` succeeded cleanly.
- **Live MongoDB Atlas & Manual End-to-End Testing:** Verified live Atlas connection via `npm run db:check` (`Connected successfully` to the configured MongoDB Atlas cluster), and manually tested registration, login, lost/found item reporting, browsing, matching, and claim submission workflows in Chrome using dummy user accounts.

---

## 4. Known Limitations
- **Environment Files Excluded from Git:** `server/.env` and `client/.env` are excluded via `.gitignore`; reviewers cloning the repository must configure their own `MONGODB_URI`, `JWT_SECRET`, and `VITE_API_URL` from `.env.example`.
- **Replica Set Requirement:** `PATCH /api/claims/:id/status` requires a MongoDB replica set (supported out-of-the-box on MongoDB Atlas) for multi-document transactions.
- **Automated Backend Suite Uses In-Memory Mocks:** `server/tests/*.test.js` mocks Mongoose model persistence so automated tests execute offline and deterministically without external database credentials.
- **Browser Overflow Script Check:** `mcp_chrome_devtools_evaluate_script` timed out waiting for user MCP permission during automated mobile QA, so overflow verification relied on responsive layout classes, DOM snapshot, and visual screenshot inspection at `375×812`.
