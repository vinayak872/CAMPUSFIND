# Code0 & AI Development Experience

> **Authenticity Notice:** This document preserves genuine tool usage without fabricating Code0 contributions. Any placeholder entries below are reserved solely for real Code0 interactions if applicable.

## 1. Overview & Tooling Context
- **Project:** CampusFind – Smart Campus Lost & Found System
- **Author:** Vinayak Kumar
- **Assessment:** Frigga Cloud – Software Developer Intern Assessment
- **Primary Assessment AI Tool:** **Code0**
- **Code0 Availability Status:** **Code0 reached its monthly organizational usage limit** during the assessment period, preventing further Code0-assisted sessions.
- **Supplementary Development Tool:** **Google Antigravity** was used as a supplementary development tool for MERN stack implementation, automated unit/API testing, browser-based QA, and submission documentation review.

---

## 2. Genuine Code0 Activity Log

> *Record only genuine Code0 prompts and outcomes below. Leave unused entries marked as unavailable if Code0 hit its monthly organizational limit before further use.*

### Code0 Status Note
- **Observed Limit:** Code0 reached its monthly organizational usage limit.
- **Impact on Workflow:** Rather than halting delivery, development and independent verification continued locally using standard Node.js/React tooling and Google Antigravity as a supplementary tool.

### Entry 1: `[Optional — Genuine Code0 Prompt / Interaction]`
- **Actual Prompt Used:**
  > `[Paste actual Code0 prompt if used before monthly limit, or leave as "No prompt logged — monthly limit reached"]`
- **Suggestions Received:**
  - `[Genuine suggestions observed]`
- **Independent Verification Performed:**
  - `[How suggestions were verified locally]`
- **Modifications Made:**
  - `[Manual edits applied]`
- **Final Outcome:**
  - `[Outcome]`

---

## 3. Supplementary Tooling (Google Antigravity) & Manual Verification
- **Architecture & Implementation:** Used Google Antigravity as a supplementary tool to scaffold and refine the separate `client/` and `server/` directories, Mongoose schemas (`User`, `Item`, `Claim`), JWT auth, rule-based matching algorithm (`utils/matchingAlgorithm.js`), and React/Tailwind pages.
- **Independent Verification & Fixes:**
  - Ran `55` automated tests (`node --test tests/*.test.js`), `oxlint`, and `vite build`.
  - Connected to a live **MongoDB Atlas** cluster (`npm run db:check`) and manually tested end-to-end workflows in Chrome using dummy user accounts (`vinay Kumar` and `vinu`).
  - Identified and corrected real issues during testing (e.g., Axios `CanceledError` wrapping, search debounce URL sync, orphan claim cleanup on item deletion, React `autoCorrect`/`autoCapitalize` DOM warnings, and enabling claims on active `lost` items for non-owners).
