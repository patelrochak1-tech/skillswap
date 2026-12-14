# SkillSwap — Peer Skill Exchange & Time-Credit Platform

**Creator Credit**
- **Made by:** Rochak Patle
- **Roll / Enrollment No:** 2601040020
- **Email:** rochak.patle.sot26@pwioi.com

SkillSwap is a full-stack peer tutoring and time-credit exchange built with **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, and **PostgreSQL on Neon**. Students teach what they know, learn what they need, and trade time credits with server-enforced transactional rules.

---

## Completed Features

### Core Modules (All 5 Compulsory)
1. **Skill Marketplace**
   - 15 fictional skill offers across 5 categories (`Programming`, `Design`, `Music`, `Languages`, `Academics`) and 3 levels (`Beginner`, `Intermediate`, `Advanced`), with 30/60 min durations, 1–5 credit costs, average ratings, and open slot counts.
   - Live search by skill title or mentor name, category and level filters, and sorting by rating, credit cost, or open slots.
   - `Fully Booked` badge & disabled booking state when 0 open future slots remain.
   - Blocks members from booking their own offers.
2. **Credit Wallet**
   - Every member starts with **10 credits**.
   - Live balance always computed from `starting_credits + SUM(ledger_entries.amount)`.
   - Full transaction ledger (`booking`, `refund`, `earning`) with timestamps, booking ID, skill title, and verification formula.
3. **Session Booking**
   - Slots across the next 7 days, one learner per slot, unique booking ID (`BK-XXXX`).
   - Immediate credit deduction & ledger recording inside a single PostgreSQL transaction.
   - Server-enforced blocks with clear error messages for: insufficient credits, taken or past slots, maximum 3 active bookings, overlapping time slots, and own-offer bookings.
4. **My Sessions**
   - Status tracking (`Booked`, `Completed`, `Cancelled`).
   - Cancellation allowed only while `Booked` with the 2-hour rule using server time: full refund if `>= 2 hours` before start, `50%` rounded down (`Math.floor`) if `< 2 hours` before start. Frees the slot immediately.
   - One-time 1–5 star rating after completion, dynamically updating the offer's average rating.
5. **Mentor Desk**
   - Offer creation form with strict client and server validation (requires title, category, level, 30/60 min duration, 1–5 credit cost, and at least one future slot within 7 days).
   - Bookings on mentor offers sorted chronologically by start time.
   - Mark `Completed` allowed only after session start time and only while `Booked`; credits the mentor with an `earning` ledger entry.

### Bonus / Optional Enhancements Implemented
- **Recommended Offers:** Suggests open offers matching categories the active member has booked previously.
- **7-Day Calendar View:** Toggle in My Sessions to view upcoming learner & mentor sessions grouped by day.
- **CSV Ledger Export:** Download the active member's full credit ledger as CSV.
- **Top Mentors Leaderboard:** Ranks mentors by completed sessions, average rating, and credits earned.
- **Dark Mode:** Accessible light/dark theme toggle persisted in `localStorage`.
- **Demo Controls:** Fictional 5-member switcher and a **Reset Demo** button that restores relative-time demo data.

---

## Tech Stack & Integrity Guarantees
- **Frontend:** Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4, Lucide Icons
- **Backend:** Next.js API Route Handlers (`/api/state`, `/api/bookings`, `/api/bookings/[id]/cancel`, `/api/bookings/[id]/complete`, `/api/bookings/[id]/rate`, `/api/offers`, `/api/reset`, `/api/health`)
- **Database:** PostgreSQL on Neon via `@neondatabase/serverless` (`Pool` with `BEGIN` / `COMMIT` / `ROLLBACK` transactions)
- **Single Credit Rules Module:** All transactional credit, booking, cancellation, completion, rating, and offer rules live in [`src/lib/credits.ts`](src/lib/credits.ts).
- **Concurrency & Double-Action Protection:** Row-level locks (`SELECT ... FOR UPDATE`) plus PostgreSQL partial unique indexes (`uq_bookings_active_slot`, `uq_ledger_booking_once`, `uq_ledger_refund_once`, `uq_ledger_earning_once`) prevent double booking, double refund, and double completion even across simultaneous requests or tabs.

---

## Local Setup & Testing

1. Install dependencies:
   ```bash
   npm install
   ```
2. Configure `.env.local` (never commit `.env.local`):
   ```bash
   cp .env.example .env.local
   # Put your Neon PostgreSQL connection string in DATABASE_URL
   ```
3. Run the automated PostgreSQL self-test suite (uses in-memory PGlite PostgreSQL):
   ```bash
   npm test
   ```
4. Start the development server:
   ```bash
   npm run dev
   ```

---

## AI Tools Used
- **Google Antigravity (Gemini)** for architecture design, PostgreSQL schema and transaction logic, Next.js frontend/API implementation, and automated self-test verification.

## Known Issues / Notes
- Because there is no authentication/login (per hackathon requirement for instant public evaluation), any visitor switches between demo members via the dropdown and shares the same Neon demo database state. Use the **Reset Demo** button to restore the initial relative-time dataset at any time.
- Booking confirmation and cancellation windows rely on server UTC timestamps and are formatted in the user's local browser timezone in the UI.
