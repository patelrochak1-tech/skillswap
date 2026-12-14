import { withTransaction, type DbClient } from "./db";
import { applySchema } from "./schema";
import { seedDemoData } from "./seed";
import type {
  AppStatePayload,
  BookingStatus,
  LeaderboardEntry,
  LearnerSession,
  LedgerEntry,
  LedgerEntryType,
  MemberSummary,
  MentorBooking,
  OfferWithSlots,
  SkillLevel,
} from "./types";

const MAX_ACTIVE_BOOKINGS = 3;
const TWO_HOURS_MS = 2 * 60 * 60 * 1000;
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
const ADVISORY_LOCK_KEY = 84729103;

export class RuleError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = "RuleError";
    this.status = status;
  }
}

export async function ensureInitialized(client: DbClient): Promise<void> {
  await client.query(`SELECT pg_advisory_xact_lock(${ADVISORY_LOCK_KEY})`);
  await applySchema(client);
  const countRes = await client.query<{ cnt: number }>(
    `SELECT COUNT(*)::int AS cnt FROM members`
  );
  if ((countRes.rows[0]?.cnt ?? 0) === 0) {
    await seedDemoData(client);
  }
}

export async function computeMemberBalance(
  client: DbClient,
  memberId: string
): Promise<{ startingCredits: number; ledgerSum: number; balance: number }> {
  const res = await client.query<{
    starting_credits: number;
    ledger_sum: number;
  }>(
    `SELECT
       m.starting_credits,
       COALESCE(SUM(l.amount), 0)::int AS ledger_sum
     FROM members m
     LEFT JOIN ledger_entries l ON l.member_id = m.id
     WHERE m.id = $1
     GROUP BY m.id, m.starting_credits`,
    [memberId]
  );

  if (res.rows.length === 0) {
    throw new RuleError(404, `Member "${memberId}" was not found.`);
  }

  const row = res.rows[0];
  return {
    startingCredits: row.starting_credits,
    ledgerSum: row.ledger_sum,
    balance: row.starting_credits + row.ledger_sum,
  };
}

export async function bookSession(input: {
  learnerId: string;
  slotId: string;
  now?: Date;
}): Promise<{
  bookingId: string;
  creditsPaid: number;
  newBalance: number;
  offerTitle: string;
  startTime: string;
}> {
  const { learnerId, slotId } = input;
  if (!learnerId || !slotId) {
    throw new RuleError(400, "Both member and time slot are required.");
  }

  return withTransaction(async (tx) => {
    await ensureInitialized(tx);
    const now = input.now ?? new Date();

    // Lock learner row to serialize concurrent bookings by the same learner
    const learnerRes = await tx.query<{
      id: string;
      name: string;
      starting_credits: number;
    }>(
      `SELECT id, name, starting_credits
       FROM members
       WHERE id = $1
       FOR UPDATE`,
      [learnerId]
    );
    if (learnerRes.rows.length === 0) {
      throw new RuleError(404, "Selected member does not exist.");
    }

    // Lock slot row to prevent double booking across simultaneous requests
    const slotRes = await tx.query<{
      slot_id: string;
      offer_id: string;
      start_time: string | Date;
      end_time: string | Date;
      mentor_id: string;
      offer_title: string;
      credit_cost: number;
    }>(
      `SELECT
         s.id AS slot_id,
         s.offer_id,
         s.start_time,
         s.end_time,
         o.mentor_id,
         o.title AS offer_title,
         o.credit_cost
       FROM slots s
       JOIN offers o ON o.id = s.offer_id
       WHERE s.id = $1
       FOR UPDATE OF s`,
      [slotId]
    );
    if (slotRes.rows.length === 0) {
      throw new RuleError(404, "Selected time slot does not exist.");
    }

    const slot = slotRes.rows[0];
    const slotStart = new Date(slot.start_time);
    const slotEnd = new Date(slot.end_time);

    // 1. Block booking own offer
    if (slot.mentor_id === learnerId) {
      throw new RuleError(400, "You cannot book your own skill offer.");
    }

    // 2. Block past slot
    if (slotStart.getTime() <= now.getTime()) {
      throw new RuleError(
        400,
        "Slot unavailable: this time slot is already in the past."
      );
    }

    // 3. Block already-taken slot
    const existingSlotBooking = await tx.query<{ id: string }>(
      `SELECT id
       FROM bookings
       WHERE slot_id = $1 AND status = 'Booked'
       LIMIT 1`,
      [slotId]
    );
    if (existingSlotBooking.rows.length > 0) {
      throw new RuleError(
        409,
        "Slot unavailable: this time slot is already taken by another learner."
      );
    }

    // 4. Block 3 active bookings limit
    const activeCountRes = await tx.query<{ cnt: number }>(
      `SELECT COUNT(*)::int AS cnt
       FROM bookings
       WHERE learner_id = $1 AND status = 'Booked'`,
      [learnerId]
    );
    const activeCount = activeCountRes.rows[0]?.cnt ?? 0;
    if (activeCount >= MAX_ACTIVE_BOOKINGS) {
      throw new RuleError(
        400,
        `Booking limit reached: you already have ${MAX_ACTIVE_BOOKINGS} active bookings.`
      );
    }

    // 5. Block overlapping active sessions
    const overlapRes = await tx.query<{
      id: string;
      title: string;
      start_time: string | Date;
    }>(
      `SELECT b.id, o.title, s.start_time
       FROM bookings b
       JOIN slots s ON s.id = b.slot_id
       JOIN offers o ON o.id = b.offer_id
       WHERE b.learner_id = $1
         AND b.status = 'Booked'
         AND s.start_time < $3
         AND $2 < s.end_time
       LIMIT 1`,
      [learnerId, slotStart.toISOString(), slotEnd.toISOString()]
    );
    if (overlapRes.rows.length > 0) {
      const clash = overlapRes.rows[0];
      throw new RuleError(
        409,
        `Time conflict: this session overlaps with your active booking "${clash.title}" (${clash.id}).`
      );
    }

    // 6. Block insufficient credits (always derived from starting + ledger)
    const { balance } = await computeMemberBalance(tx, learnerId);
    if (balance < slot.credit_cost) {
      throw new RuleError(
        400,
        `Not enough credits: "${slot.offer_title}" costs ${slot.credit_cost} credits, but your balance is ${balance}.`
      );
    }

    const seqBooking = await tx.query<{ seq: string }>(
      `SELECT nextval('booking_seq')::text AS seq`
    );
    const bookingId = `BK-${seqBooking.rows[0].seq}`;

    const seqLedger = await tx.query<{ seq: string }>(
      `SELECT nextval('ledger_seq')::text AS seq`
    );
    const ledgerId = `LED-${seqLedger.rows[0].seq}`;

    await tx.query(
      `INSERT INTO bookings (id, offer_id, slot_id, learner_id, credits_paid, status, booked_at)
       VALUES ($1, $2, $3, $4, $5, 'Booked', $6)`,
      [
        bookingId,
        slot.offer_id,
        slot.slot_id,
        learnerId,
        slot.credit_cost,
        now.toISOString(),
      ]
    );

    await tx.query(
      `INSERT INTO ledger_entries (id, member_id, booking_id, entry_type, amount, description, created_at)
       VALUES ($1, $2, $3, 'booking', $4, $5, $6)`,
      [
        ledgerId,
        learnerId,
        bookingId,
        -slot.credit_cost,
        `Booked: ${slot.offer_title}`,
        now.toISOString(),
      ]
    );

    return {
      bookingId,
      creditsPaid: slot.credit_cost,
      newBalance: balance - slot.credit_cost,
      offerTitle: slot.offer_title,
      startTime: slotStart.toISOString(),
    };
  });
}

export async function cancelBooking(input: {
  memberId: string;
  bookingId: string;
  now?: Date;
}): Promise<{
  bookingId: string;
  refundCredits: number;
  fullRefund: boolean;
  newBalance: number;
}> {
  const { memberId, bookingId } = input;
  if (!memberId || !bookingId) {
    throw new RuleError(400, "Member and booking ID are required.");
  }

  return withTransaction(async (tx) => {
    await ensureInitialized(tx);
    const now = input.now ?? new Date();

    const bookingRes = await tx.query<{
      id: string;
      learner_id: string;
      slot_id: string;
      credits_paid: number;
      status: BookingStatus;
      start_time: string | Date;
      offer_title: string;
    }>(
      `SELECT
         b.id,
         b.learner_id,
         b.slot_id,
         b.credits_paid,
         b.status,
         s.start_time,
         o.title AS offer_title
       FROM bookings b
       JOIN slots s ON s.id = b.slot_id
       JOIN offers o ON o.id = b.offer_id
       WHERE b.id = $1
       FOR UPDATE OF b`,
      [bookingId]
    );

    if (bookingRes.rows.length === 0) {
      throw new RuleError(404, `Booking "${bookingId}" was not found.`);
    }

    const booking = bookingRes.rows[0];
    if (booking.learner_id !== memberId) {
      throw new RuleError(403, "Only the learner who booked this session can cancel it.");
    }

    if (booking.status === "Completed") {
      throw new RuleError(400, "Cannot cancel a Completed session.");
    }
    if (booking.status === "Cancelled") {
      throw new RuleError(409, "This session is already cancelled.");
    }

    const startTime = new Date(booking.start_time);
    const msUntilStart = startTime.getTime() - now.getTime();
    const fullRefund = msUntilStart >= TWO_HOURS_MS;
    const refundCredits = fullRefund
      ? booking.credits_paid
      : Math.floor(booking.credits_paid * 0.5);

    const seqLedger = await tx.query<{ seq: string }>(
      `SELECT nextval('ledger_seq')::text AS seq`
    );
    const ledgerId = `LED-${seqLedger.rows[0].seq}`;

    await tx.query(
      `UPDATE bookings
       SET status = 'Cancelled',
           cancelled_at = $2,
           refund_credits = $3
       WHERE id = $1`,
      [bookingId, now.toISOString(), refundCredits]
    );

    const refundNote = fullRefund
      ? `Full refund (2h+ notice): ${booking.offer_title}`
      : `50% refund (<2h notice): ${booking.offer_title}`;

    await tx.query(
      `INSERT INTO ledger_entries (id, member_id, booking_id, entry_type, amount, description, created_at)
       VALUES ($1, $2, $3, 'refund', $4, $5, $6)`,
      [
        ledgerId,
        memberId,
        bookingId,
        refundCredits,
        refundNote,
        now.toISOString(),
      ]
    );

    const { balance } = await computeMemberBalance(tx, memberId);
    return {
      bookingId,
      refundCredits,
      fullRefund,
      newBalance: balance,
    };
  });
}

export async function completeBooking(input: {
  mentorId: string;
  bookingId: string;
  now?: Date;
}): Promise<{
  bookingId: string;
  creditsEarned: number;
  newMentorBalance: number;
}> {
  const { mentorId, bookingId } = input;
  if (!mentorId || !bookingId) {
    throw new RuleError(400, "Mentor and booking ID are required.");
  }

  return withTransaction(async (tx) => {
    await ensureInitialized(tx);
    const now = input.now ?? new Date();

    const bookingRes = await tx.query<{
      id: string;
      status: BookingStatus;
      credits_paid: number;
      start_time: string | Date;
      mentor_id: string;
      offer_title: string;
    }>(
      `SELECT
         b.id,
         b.status,
         b.credits_paid,
         s.start_time,
         o.mentor_id,
         o.title AS offer_title
       FROM bookings b
       JOIN slots s ON s.id = b.slot_id
       JOIN offers o ON o.id = b.offer_id
       WHERE b.id = $1
       FOR UPDATE OF b`,
      [bookingId]
    );

    if (bookingRes.rows.length === 0) {
      throw new RuleError(404, `Booking "${bookingId}" was not found.`);
    }

    const booking = bookingRes.rows[0];
    if (booking.mentor_id !== mentorId) {
      throw new RuleError(
        403,
        "Only the mentor who owns this offer can mark it Completed."
      );
    }
    if (booking.status === "Cancelled") {
      throw new RuleError(400, "Cannot mark a Cancelled session as Completed.");
    }
    if (booking.status === "Completed") {
      throw new RuleError(409, "This session is already marked Completed.");
    }

    const startTime = new Date(booking.start_time);
    if (now.getTime() < startTime.getTime()) {
      throw new RuleError(
        400,
        "Cannot mark Completed before the session start time."
      );
    }

    const seqLedger = await tx.query<{ seq: string }>(
      `SELECT nextval('ledger_seq')::text AS seq`
    );
    const ledgerId = `LED-${seqLedger.rows[0].seq}`;

    await tx.query(
      `UPDATE bookings
       SET status = 'Completed',
           completed_at = $2
       WHERE id = $1`,
      [bookingId, now.toISOString()]
    );

    await tx.query(
      `INSERT INTO ledger_entries (id, member_id, booking_id, entry_type, amount, description, created_at)
       VALUES ($1, $2, $3, 'earning', $4, $5, $6)`,
      [
        ledgerId,
        mentorId,
        bookingId,
        booking.credits_paid,
        `Earned from teaching: ${booking.offer_title}`,
        now.toISOString(),
      ]
    );

    const { balance } = await computeMemberBalance(tx, mentorId);
    return {
      bookingId,
      creditsEarned: booking.credits_paid,
      newMentorBalance: balance,
    };
  });
}

export async function rateBooking(input: {
  learnerId: string;
  bookingId: string;
  rating: number;
  now?: Date;
}): Promise<{
  bookingId: string;
  rating: number;
  offerId: string;
  averageRating: number;
  ratingCount: number;
}> {
  const { learnerId, bookingId, rating } = input;
  if (!learnerId || !bookingId) {
    throw new RuleError(400, "Member and booking ID are required.");
  }
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    throw new RuleError(400, "Rating must be a whole number between 1 and 5.");
  }

  return withTransaction(async (tx) => {
    await ensureInitialized(tx);
    const now = input.now ?? new Date();

    const bookingRes = await tx.query<{
      id: string;
      offer_id: string;
      learner_id: string;
      status: BookingStatus;
      rating: number | null;
    }>(
      `SELECT id, offer_id, learner_id, status, rating
       FROM bookings
       WHERE id = $1
       FOR UPDATE`,
      [bookingId]
    );

    if (bookingRes.rows.length === 0) {
      throw new RuleError(404, `Booking "${bookingId}" was not found.`);
    }

    const booking = bookingRes.rows[0];
    if (booking.learner_id !== learnerId) {
      throw new RuleError(403, "Only the learner who attended can rate this session.");
    }
    if (booking.status !== "Completed") {
      throw new RuleError(400, "You can only rate a Completed session.");
    }
    if (booking.rating !== null) {
      throw new RuleError(409, "You have already rated this session.");
    }

    await tx.query(
      `UPDATE bookings
       SET rating = $2,
           rated_at = $3
       WHERE id = $1`,
      [bookingId, rating, now.toISOString()]
    );

    const statsRes = await tx.query<{
      avg_rating: string | null;
      rating_count: number;
    }>(
      `SELECT
         ROUND(AVG(rating)::numeric, 2)::text AS avg_rating,
         COUNT(rating)::int AS rating_count
       FROM bookings
       WHERE offer_id = $1 AND rating IS NOT NULL`,
      [booking.offer_id]
    );

    return {
      bookingId,
      rating,
      offerId: booking.offer_id,
      averageRating: Number(statsRes.rows[0]?.avg_rating ?? rating),
      ratingCount: statsRes.rows[0]?.rating_count ?? 1,
    };
  });
}

export async function createOffer(input: {
  mentorId: string;
  title: string;
  description?: string;
  category: string;
  level: string;
  durationMinutes: number;
  creditCost: number;
  slotStarts: string[];
  now?: Date;
}): Promise<{ offerId: string; slotCount: number }> {
  const now = input.now ?? new Date();
  const title = (input.title ?? "").trim();
  const description = (input.description ?? "").trim();
  const category = (input.category ?? "").trim();
  const level = input.level as SkillLevel;
  const durationMinutes = Number(input.durationMinutes);
  const creditCost = Number(input.creditCost);

  if (!input.mentorId) {
    throw new RuleError(400, "Mentor ID is required.");
  }
  if (title.length < 3 || title.length > 100) {
    throw new RuleError(400, "Title must be between 3 and 100 characters.");
  }
  if (category.length < 2 || category.length > 40) {
    throw new RuleError(400, "Category is required.");
  }
  if (!["Beginner", "Intermediate", "Advanced"].includes(level)) {
    throw new RuleError(400, "Level must be Beginner, Intermediate, or Advanced.");
  }
  if (durationMinutes !== 30 && durationMinutes !== 60) {
    throw new RuleError(400, "Duration must be 30 or 60 minutes.");
  }
  if (!Number.isInteger(creditCost) || creditCost < 1 || creditCost > 5) {
    throw new RuleError(400, "Credit cost must be a whole number from 1 to 5.");
  }
  if (!Array.isArray(input.slotStarts) || input.slotStarts.length === 0) {
    throw new RuleError(
      400,
      "Please add at least one future time slot within the next 7 days."
    );
  }

  const parsedSlots: { start: Date; end: Date }[] = [];
  const seenStartMs = new Set<number>();
  const maxAllowedMs = now.getTime() + SEVEN_DAYS_MS + 60_000;

  for (const raw of input.slotStarts) {
    const start = new Date(raw);
    if (Number.isNaN(start.getTime())) {
      throw new RuleError(400, "One or more time slots have an invalid date/time.");
    }
    if (start.getTime() <= now.getTime()) {
      throw new RuleError(400, "All time slots must be in the future.");
    }
    if (start.getTime() > maxAllowedMs) {
      throw new RuleError(400, "All time slots must be within the next 7 days.");
    }
    if (seenStartMs.has(start.getTime())) {
      throw new RuleError(400, "Duplicate time slots are not allowed in the same offer.");
    }
    seenStartMs.add(start.getTime());
    parsedSlots.push({
      start,
      end: new Date(start.getTime() + durationMinutes * 60_000),
    });
  }

  return withTransaction(async (tx) => {
    await ensureInitialized(tx);

    const memberRes = await tx.query<{ id: string }>(
      `SELECT id FROM members WHERE id = $1`,
      [input.mentorId]
    );
    if (memberRes.rows.length === 0) {
      throw new RuleError(404, "Selected mentor does not exist.");
    }

    const seqOffer = await tx.query<{ seq: string }>(
      `SELECT nextval('offer_seq')::text AS seq`
    );
    const offerId = `offer-${seqOffer.rows[0].seq}`;

    await tx.query(
      `INSERT INTO offers (id, mentor_id, title, description, category, level, duration_minutes, credit_cost)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [
        offerId,
        input.mentorId,
        title,
        description,
        category,
        level,
        durationMinutes,
        creditCost,
      ]
    );

    for (const s of parsedSlots) {
      const seqSlot = await tx.query<{ seq: string }>(
        `SELECT nextval('slot_seq')::text AS seq`
      );
      const slotId = `slot-${seqSlot.rows[0].seq}`;
      await tx.query(
        `INSERT INTO slots (id, offer_id, start_time, end_time)
         VALUES ($1, $2, $3, $4)`,
        [slotId, offerId, s.start.toISOString(), s.end.toISOString()]
      );
    }

    return { offerId, slotCount: parsedSlots.length };
  });
}

export async function resetDemoData(): Promise<void> {
  await withTransaction(async (tx) => {
    await tx.query(`SELECT pg_advisory_xact_lock(${ADVISORY_LOCK_KEY})`);
    await applySchema(tx);
    await tx.query(`DELETE FROM ledger_entries`);
    await tx.query(`DELETE FROM bookings`);
    await tx.query(`DELETE FROM slots`);
    await tx.query(`DELETE FROM offers`);
    await tx.query(`DELETE FROM members`);
    await seedDemoData(tx);
  });
}

export async function getAppState(
  requestedMemberId?: string,
  nowOverride?: Date
): Promise<AppStatePayload> {
  return withTransaction(async (tx) => {
    await ensureInitialized(tx);
    const now = nowOverride ?? new Date();
    const nowIso = now.toISOString();

    const membersRes = await tx.query<{
      id: string;
      name: string;
      tagline: string;
      avatar_color: string;
      starting_credits: number;
      ledger_sum: number;
      active_bookings_count: number;
      completed_taught_count: number;
    }>(
      `SELECT
         m.id,
         m.name,
         m.tagline,
         m.avatar_color,
         m.starting_credits,
         COALESCE((SELECT SUM(l.amount) FROM ledger_entries l WHERE l.member_id = m.id), 0)::int AS ledger_sum,
         COALESCE((SELECT COUNT(*) FROM bookings b WHERE b.learner_id = m.id AND b.status = 'Booked'), 0)::int AS active_bookings_count,
         COALESCE((
           SELECT COUNT(*)
           FROM bookings b
           JOIN offers o ON o.id = b.offer_id
           WHERE o.mentor_id = m.id AND b.status = 'Completed'
         ), 0)::int AS completed_taught_count
       FROM members m
       ORDER BY m.created_at ASC, m.id ASC`
    );

    const members: MemberSummary[] = membersRes.rows.map((r) => ({
      id: r.id,
      name: r.name,
      tagline: r.tagline,
      avatarColor: r.avatar_color,
      startingCredits: r.starting_credits,
      balance: r.starting_credits + r.ledger_sum,
      activeBookingsCount: r.active_bookings_count,
      completedTaughtCount: r.completed_taught_count,
    }));

    const activeMember =
      members.find((m) => m.id === requestedMemberId) ?? members[0];
    if (!activeMember) {
      throw new RuleError(500, "No members available in database.");
    }

    const offersRes = await tx.query<{
      id: string;
      mentor_id: string;
      mentor_name: string;
      mentor_avatar_color: string;
      title: string;
      description: string;
      category: string;
      level: SkillLevel;
      duration_minutes: 30 | 60;
      credit_cost: number;
      created_at: string | Date;
      avg_rating: string | null;
      rating_count: number;
    }>(
      `SELECT
         o.id,
         o.mentor_id,
         m.name AS mentor_name,
         m.avatar_color AS mentor_avatar_color,
         o.title,
         o.description,
         o.category,
         o.level,
         o.duration_minutes,
         o.credit_cost,
         o.created_at,
         (SELECT ROUND(AVG(b.rating)::numeric, 2)::text FROM bookings b WHERE b.offer_id = o.id AND b.rating IS NOT NULL) AS avg_rating,
         (SELECT COUNT(b.rating)::int FROM bookings b WHERE b.offer_id = o.id AND b.rating IS NOT NULL) AS rating_count
       FROM offers o
       JOIN members m ON m.id = o.mentor_id
       ORDER BY o.created_at ASC, o.id ASC`
    );

    const slotsRes = await tx.query<{
      id: string;
      offer_id: string;
      start_time: string | Date;
      end_time: string | Date;
      is_booked: boolean;
    }>(
      `SELECT
         s.id,
         s.offer_id,
         s.start_time,
         s.end_time,
         EXISTS (
           SELECT 1 FROM bookings b WHERE b.slot_id = s.id AND b.status = 'Booked'
         ) AS is_booked
       FROM slots s
       ORDER BY s.start_time ASC`
    );

    const slotsByOffer = new Map<string, OfferWithSlots["slots"]>();
    for (const s of slotsRes.rows) {
      const startIso = new Date(s.start_time).toISOString();
      const endIso = new Date(s.end_time).toISOString();
      const isPast = new Date(s.start_time).getTime() <= now.getTime();
      const arr = slotsByOffer.get(s.offer_id) ?? [];
      arr.push({
        id: s.id,
        offerId: s.offer_id,
        startTime: startIso,
        endTime: endIso,
        isBooked: s.is_booked,
        isPast,
      });
      slotsByOffer.set(s.offer_id, arr);
    }

    const offers: OfferWithSlots[] = offersRes.rows.map((o) => {
      const offerSlots = slotsByOffer.get(o.id) ?? [];
      const openSlotsCount = offerSlots.filter(
        (s) => !s.isBooked && !s.isPast
      ).length;
      return {
        id: o.id,
        mentorId: o.mentor_id,
        mentorName: o.mentor_name,
        mentorAvatarColor: o.mentor_avatar_color,
        title: o.title,
        description: o.description,
        category: o.category,
        level: o.level,
        durationMinutes: o.duration_minutes,
        creditCost: o.credit_cost,
        averageRating: o.avg_rating !== null ? Number(o.avg_rating) : null,
        ratingCount: o.rating_count,
        openSlotsCount,
        isFullyBooked: openSlotsCount === 0,
        slots: offerSlots,
        createdAt: new Date(o.created_at).toISOString(),
      };
    });

    const categories = Array.from(new Set(offers.map((o) => o.category))).sort();

    const ledgerRes = await tx.query<{
      id: string;
      member_id: string;
      booking_id: string | null;
      entry_type: LedgerEntryType;
      amount: number;
      description: string;
      skill_title: string | null;
      created_at: string | Date;
    }>(
      `SELECT
         l.id,
         l.member_id,
         l.booking_id,
         l.entry_type,
         l.amount,
         l.description,
         o.title AS skill_title,
         l.created_at
       FROM ledger_entries l
       LEFT JOIN bookings b ON b.id = l.booking_id
       LEFT JOIN offers o ON o.id = b.offer_id
       WHERE l.member_id = $1
       ORDER BY l.created_at DESC, l.id DESC`,
      [activeMember.id]
    );

    const ledger: LedgerEntry[] = ledgerRes.rows.map((l) => ({
      id: l.id,
      memberId: l.member_id,
      bookingId: l.booking_id,
      entryType: l.entry_type,
      amount: l.amount,
      description: l.description,
      skillTitle: l.skill_title,
      createdAt: new Date(l.created_at).toISOString(),
    }));

    const mySessionsRes = await tx.query<{
      id: string;
      offer_id: string;
      slot_id: string;
      skill_title: string;
      category: string;
      level: SkillLevel;
      duration_minutes: 30 | 60;
      mentor_id: string;
      mentor_name: string;
      start_time: string | Date;
      end_time: string | Date;
      credits_paid: number;
      status: BookingStatus;
      refund_credits: number | null;
      rating: number | null;
      rated_at: string | Date | null;
      booked_at: string | Date;
      cancelled_at: string | Date | null;
      completed_at: string | Date | null;
    }>(
      `SELECT
         b.id,
         b.offer_id,
         b.slot_id,
         o.title AS skill_title,
         o.category,
         o.level,
         o.duration_minutes,
         o.mentor_id,
         m.name AS mentor_name,
         s.start_time,
         s.end_time,
         b.credits_paid,
         b.status,
         b.refund_credits,
         b.rating,
         b.rated_at,
         b.booked_at,
         b.cancelled_at,
         b.completed_at
       FROM bookings b
       JOIN offers o ON o.id = b.offer_id
       JOIN members m ON m.id = o.mentor_id
       JOIN slots s ON s.id = b.slot_id
       WHERE b.learner_id = $1
       ORDER BY s.start_time ASC`,
      [activeMember.id]
    );

    const mySessions: LearnerSession[] = mySessionsRes.rows.map((r) => ({
      id: r.id,
      offerId: r.offer_id,
      slotId: r.slot_id,
      skillTitle: r.skill_title,
      category: r.category,
      level: r.level,
      durationMinutes: r.duration_minutes,
      mentorId: r.mentor_id,
      mentorName: r.mentor_name,
      startTime: new Date(r.start_time).toISOString(),
      endTime: new Date(r.end_time).toISOString(),
      creditsPaid: r.credits_paid,
      status: r.status,
      refundCredits: r.refund_credits,
      rating: r.rating,
      ratedAt: r.rated_at ? new Date(r.rated_at).toISOString() : null,
      bookedAt: new Date(r.booked_at).toISOString(),
      cancelledAt: r.cancelled_at ? new Date(r.cancelled_at).toISOString() : null,
      completedAt: r.completed_at ? new Date(r.completed_at).toISOString() : null,
    }));

    const mentorBookingsRes = await tx.query<{
      id: string;
      offer_id: string;
      skill_title: string;
      category: string;
      duration_minutes: 30 | 60;
      learner_id: string;
      learner_name: string;
      start_time: string | Date;
      end_time: string | Date;
      credits_paid: number;
      status: BookingStatus;
      rating: number | null;
      booked_at: string | Date;
      completed_at: string | Date | null;
    }>(
      `SELECT
         b.id,
         b.offer_id,
         o.title AS skill_title,
         o.category,
         o.duration_minutes,
         b.learner_id,
         lm.name AS learner_name,
         s.start_time,
         s.end_time,
         b.credits_paid,
         b.status,
         b.rating,
         b.booked_at,
         b.completed_at
       FROM bookings b
       JOIN offers o ON o.id = b.offer_id
       JOIN slots s ON s.id = b.slot_id
       JOIN members lm ON lm.id = b.learner_id
       WHERE o.mentor_id = $1
       ORDER BY s.start_time ASC`,
      [activeMember.id]
    );

    const mentorBookings: MentorBooking[] = mentorBookingsRes.rows.map((r) => {
      const startMs = new Date(r.start_time).getTime();
      return {
        id: r.id,
        offerId: r.offer_id,
        skillTitle: r.skill_title,
        category: r.category,
        durationMinutes: r.duration_minutes,
        learnerId: r.learner_id,
        learnerName: r.learner_name,
        startTime: new Date(r.start_time).toISOString(),
        endTime: new Date(r.end_time).toISOString(),
        creditsPaid: r.credits_paid,
        status: r.status,
        rating: r.rating,
        bookedAt: new Date(r.booked_at).toISOString(),
        completedAt: r.completed_at ? new Date(r.completed_at).toISOString() : null,
        canComplete: r.status === "Booked" && now.getTime() >= startMs,
      };
    });

    // Optional enhancement: Recommendations based on categories the active member booked before
    const bookedCategories = new Set(mySessions.map((s) => s.category));
    const bookedOfferIds = new Set(mySessions.map((s) => s.offerId));
    const recommendedOfferIds = offers
      .filter(
        (o) =>
          o.mentorId !== activeMember.id &&
          !o.isFullyBooked &&
          !bookedOfferIds.has(o.id) &&
          bookedCategories.has(o.category)
      )
      .slice(0, 3)
      .map((o) => o.id);

    // Optional enhancement: Mentor leaderboard by completed sessions
    const leaderboardRes = await tx.query<{
      mentor_id: string;
      mentor_name: string;
      avatar_color: string;
      completed_sessions: number;
      avg_rating: string | null;
      total_credits_earned: number;
    }>(
      `SELECT
         m.id AS mentor_id,
         m.name AS mentor_name,
         m.avatar_color,
         COUNT(CASE WHEN b.status = 'Completed' THEN 1 END)::int AS completed_sessions,
         ROUND(AVG(CASE WHEN b.rating IS NOT NULL THEN b.rating END)::numeric, 2)::text AS avg_rating,
         COALESCE(SUM(CASE WHEN b.status = 'Completed' THEN b.credits_paid ELSE 0 END), 0)::int AS total_credits_earned
       FROM members m
       LEFT JOIN offers o ON o.mentor_id = m.id
       LEFT JOIN bookings b ON b.offer_id = o.id
       GROUP BY m.id, m.name, m.avatar_color
       ORDER BY completed_sessions DESC, total_credits_earned DESC, m.name ASC`
    );

    const leaderboard: LeaderboardEntry[] = leaderboardRes.rows.map((r) => ({
      mentorId: r.mentor_id,
      mentorName: r.mentor_name,
      avatarColor: r.avatar_color,
      completedSessions: r.completed_sessions,
      averageRating: r.avg_rating !== null ? Number(r.avg_rating) : null,
      totalCreditsEarned: r.total_credits_earned,
    }));

    return {
      serverNow: nowIso,
      activeMember,
      members,
      offers,
      categories,
      ledger,
      mySessions,
      mentorBookings,
      recommendedOfferIds,
      leaderboard,
    };
  });
}
