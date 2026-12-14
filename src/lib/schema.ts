import type { DbClient } from "./db";

export const SCHEMA_SQL_STATEMENTS: string[] = [
  `CREATE TABLE IF NOT EXISTS members (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    tagline TEXT NOT NULL DEFAULT '',
    avatar_color TEXT NOT NULL,
    starting_credits INTEGER NOT NULL DEFAULT 10,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`,
  `CREATE TABLE IF NOT EXISTS offers (
    id TEXT PRIMARY KEY,
    mentor_id TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    category TEXT NOT NULL,
    level TEXT NOT NULL CHECK (level IN ('Beginner', 'Intermediate', 'Advanced')),
    duration_minutes INTEGER NOT NULL CHECK (duration_minutes IN (30, 60)),
    credit_cost INTEGER NOT NULL CHECK (credit_cost BETWEEN 1 AND 5),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`,
  `CREATE TABLE IF NOT EXISTS slots (
    id TEXT PRIMARY KEY,
    offer_id TEXT NOT NULL REFERENCES offers(id) ON DELETE CASCADE,
    start_time TIMESTAMPTZ NOT NULL,
    end_time TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`,
  `CREATE INDEX IF NOT EXISTS idx_slots_offer_start ON slots (offer_id, start_time)`,
  `CREATE TABLE IF NOT EXISTS bookings (
    id TEXT PRIMARY KEY,
    offer_id TEXT NOT NULL REFERENCES offers(id) ON DELETE CASCADE,
    slot_id TEXT NOT NULL REFERENCES slots(id) ON DELETE CASCADE,
    learner_id TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
    credits_paid INTEGER NOT NULL CHECK (credits_paid BETWEEN 1 AND 5),
    status TEXT NOT NULL CHECK (status IN ('Booked', 'Completed', 'Cancelled')),
    refund_credits INTEGER,
    rating INTEGER CHECK (rating BETWEEN 1 AND 5),
    rated_at TIMESTAMPTZ,
    booked_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    cancelled_at TIMESTAMPTZ,
    completed_at TIMESTAMPTZ
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS uq_bookings_active_slot
    ON bookings (slot_id)
    WHERE status = 'Booked'`,
  `CREATE INDEX IF NOT EXISTS idx_bookings_learner_status ON bookings (learner_id, status)`,
  `CREATE INDEX IF NOT EXISTS idx_bookings_offer_status ON bookings (offer_id, status)`,
  `CREATE TABLE IF NOT EXISTS ledger_entries (
    id TEXT PRIMARY KEY,
    member_id TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
    booking_id TEXT REFERENCES bookings(id) ON DELETE SET NULL,
    entry_type TEXT NOT NULL CHECK (entry_type IN ('booking', 'refund', 'earning')),
    amount INTEGER NOT NULL,
    description TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`,
  `CREATE INDEX IF NOT EXISTS idx_ledger_member_created ON ledger_entries (member_id, created_at DESC)`,
  `CREATE UNIQUE INDEX IF NOT EXISTS uq_ledger_booking_once
    ON ledger_entries (booking_id)
    WHERE entry_type = 'booking'`,
  `CREATE UNIQUE INDEX IF NOT EXISTS uq_ledger_refund_once
    ON ledger_entries (booking_id)
    WHERE entry_type = 'refund'`,
  `CREATE UNIQUE INDEX IF NOT EXISTS uq_ledger_earning_once
    ON ledger_entries (booking_id)
    WHERE entry_type = 'earning'`,
  `CREATE SEQUENCE IF NOT EXISTS booking_seq START 1001`,
  `CREATE SEQUENCE IF NOT EXISTS offer_seq START 101`,
  `CREATE SEQUENCE IF NOT EXISTS slot_seq START 1001`,
  `CREATE SEQUENCE IF NOT EXISTS ledger_seq START 1001`,
];

export async function applySchema(client: DbClient): Promise<void> {
  for (const stmt of SCHEMA_SQL_STATEMENTS) {
    await client.query(stmt);
  }
}
