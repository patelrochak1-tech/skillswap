import test from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { setDbAdapterForTests, type DbClient } from "../src/lib/db";
import {
  bookSession,
  cancelBooking,
  completeBooking,
  createOffer,
  getAppState,
  rateBooking,
  resetDemoData,
  RuleError,
} from "../src/lib/credits";

function createPgliteAdapter(pg: PGlite) {
  let txChain = Promise.resolve();

  const wrap = (executor: Pick<PGlite, "query">): DbClient => ({
    query: async <T = Record<string, unknown>>(
      text: string,
      params?: unknown[]
    ) => {
      const res = await executor.query<T>(text, params);
      return { rows: res.rows, rowCount: res.affectedRows ?? res.rows.length };
    },
  });

  return {
    query: async <T = Record<string, unknown>>(
      text: string,
      params?: unknown[]
    ) => {
      const res = await pg.query<T>(text, params);
      return { rows: res.rows, rowCount: res.affectedRows ?? res.rows.length };
    },
    withTransaction: <T>(fn: (client: DbClient) => Promise<T>): Promise<T> => {
      const run = txChain.then(() =>
        pg.transaction(async (tx) => fn(wrap(tx)))
      );
      txChain = run.then(
        () => undefined,
        () => undefined
      );
      return run;
    },
  };
}

let pg: PGlite;

test.before(async () => {
  pg = new PGlite();
  setDbAdapterForTests(createPgliteAdapter(pg));
  await resetDemoData();
});

test.beforeEach(async () => {
  await resetDemoData();
});

test.after(async () => {
  setDbAdapterForTests(null);
  await pg.close();
});

async function assertAllWalletsReconcile(memberId?: string) {
  const state = await getAppState(memberId);
  for (const m of state.members) {
    const memberState = await getAppState(m.id);
    const ledgerSum = memberState.ledger.reduce((acc, e) => acc + e.amount, 0);
    assert.equal(
      m.balance,
      m.startingCredits + ledgerSum,
      `Wallet mismatch for ${m.id}: balance=${m.balance}, expected=${m.startingCredits + ledgerSum}`
    );
  }
  return state;
}

test("Seed state includes >= 12 offers, Fully Booked offer, 4-credit member, and relative slots", async () => {
  const state = await assertAllWalletsReconcile("priya");
  assert.ok(state.offers.length >= 12, `Expected >= 12 offers, got ${state.offers.length}`);
  const fullyBooked = state.offers.filter((o) => o.isFullyBooked);
  assert.ok(fullyBooked.length >= 1, "Expected at least one Fully Booked offer");
  assert.equal(state.activeMember.id, "priya");
  assert.equal(state.activeMember.balance, 4);

  const aaravState = await getAppState("aarav");
  assert.equal(aaravState.activeMember.balance, 10);
  const startedMentorBooking = aaravState.mentorBookings.find(
    (b) => b.id === "BK-903"
  );
  assert.ok(startedMentorBooking, "Expected BK-903 for Aarav");
  assert.equal(startedMentorBooking.canComplete, true);
});

test("Book a 3-credit session with 10 credits -> balance becomes 7 and ledger records booking", async () => {
  const state = await getAppState("aarav");
  const targetOffer = state.offers.find((o) => o.id === "offer-acad-1")!;
  const openSlot = targetOffer.slots.find((s) => !s.isBooked && !s.isPast)!;

  const res = await bookSession({ learnerId: "aarav", slotId: openSlot.id });
  assert.match(res.bookingId, /^BK-\d+$/);
  assert.equal(res.creditsPaid, 3);
  assert.equal(res.newBalance, 7);

  const updated = await assertAllWalletsReconcile("aarav");
  assert.equal(updated.activeMember.balance, 7);
  assert.equal(updated.ledger[0].entryType, "booking");
  assert.equal(updated.ledger[0].amount, -3);
  assert.equal(updated.ledger[0].bookingId, res.bookingId);
});

test("Book a 5-credit session with 4 credits -> blocked with clear error", async () => {
  const state = await getAppState("priya");
  assert.equal(state.activeMember.balance, 4);
  const fiveCreditOffer = state.offers.find((o) => o.creditCost === 5)!;
  const openSlot = fiveCreditOffer.slots.find((s) => !s.isBooked && !s.isPast)!;

  await assert.rejects(
    () => bookSession({ learnerId: "priya", slotId: openSlot.id }),
    (err: unknown) =>
      err instanceof RuleError &&
      err.status === 400 &&
      /Not enough credits/i.test(err.message)
  );
  await assertAllWalletsReconcile("priya");
});

test("Book your own offer -> blocked", async () => {
  const state = await getAppState("aarav");
  const ownOffer = state.offers.find((o) => o.mentorId === "aarav")!;
  const openSlot = ownOffer.slots.find((s) => !s.isBooked && !s.isPast)!;

  await assert.rejects(
    () => bookSession({ learnerId: "aarav", slotId: openSlot.id }),
    (err: unknown) =>
      err instanceof RuleError &&
      err.status === 400 &&
      /own skill offer/i.test(err.message)
  );
});

test("Book a slot already taken -> blocked; book a past slot -> blocked", async () => {
  const state = await getAppState("aarav");
  const fullyBookedOffer = state.offers.find((o) => o.id === "offer-design-1")!;
  const takenSlot = fullyBookedOffer.slots[0];

  await assert.rejects(
    () => bookSession({ learnerId: "aarav", slotId: takenSlot.id }),
    (err: unknown) =>
      err instanceof RuleError &&
      err.status === 409 &&
      /already taken/i.test(err.message)
  );

  const vikramState = await getAppState("vikram");
  const code1 = vikramState.offers.find((o) => o.id === "offer-code-1")!;
  const pastSlot = code1.slots.find((s) => s.isPast)!;

  await assert.rejects(
    () => bookSession({ learnerId: "vikram", slotId: pastSlot.id }),
    (err: unknown) =>
      err instanceof RuleError &&
      err.status === 400 &&
      /past/i.test(err.message)
  );
});

test("Hold 3 active bookings and try a fourth -> blocked", async () => {
  const state = await getAppState("aarav");
  // Pick 3 non-overlapping low-cost slots not mentored by Aarav
  const candidates = [
    state.offers.find((o) => o.id === "offer-code-4")!.slots.find((s) => !s.isPast)!,
    state.offers.find((o) => o.id === "offer-design-2")!.slots.find((s) => !s.isPast)!,
    state.offers.find((o) => o.id === "offer-music-3")!.slots.find((s) => !s.isPast)!,
  ];
  for (const slot of candidates) {
    await bookSession({ learnerId: "aarav", slotId: slot.id });
  }

  const fourthSlot = state.offers
    .find((o) => o.id === "offer-lang-1")!
    .slots.find((s) => !s.isPast && !s.isBooked)!;

  await assert.rejects(
    () => bookSession({ learnerId: "aarav", slotId: fourthSlot.id }),
    (err: unknown) =>
      err instanceof RuleError &&
      /Booking limit reached/i.test(err.message)
  );
  await assertAllWalletsReconcile("aarav");
});

test("Book two sessions at overlapping times -> second booking blocked", async () => {
  const state = await getAppState("vikram");
  // offer-code-5 (Aarav, +26h) and offer-lang-1 (Priya, +26h) share exact start time
  const slot1 = state.offers
    .find((o) => o.id === "offer-code-5")!
    .slots.find((s) => !s.isPast && !s.isBooked)!;
  // Find slot on offer-lang-1 with matching startTime
  const slot2 = state.offers
    .find((o) => o.id === "offer-lang-1")!
    .slots.find((s) => s.startTime === slot1.startTime)!;

  assert.ok(slot2, "Expected overlapping seed slot on offer-lang-1");
  await bookSession({ learnerId: "vikram", slotId: slot1.id });

  await assert.rejects(
    () => bookSession({ learnerId: "vikram", slotId: slot2.id }),
    (err: unknown) =>
      err instanceof RuleError &&
      err.status === 409 &&
      /Time conflict/i.test(err.message)
  );
  await assertAllWalletsReconcile("vikram");
});

test("Cancel >= 2h before start (cost 3) -> full refund of 3 & slot reopens; < 2h (cost 3) -> 1 credit refund", async () => {
  // BK-902 is +5 hours, cost 3
  const fullCancel = await cancelBooking({
    memberId: "priya",
    bookingId: "BK-902",
  });
  assert.equal(fullCancel.fullRefund, true);
  assert.equal(fullCancel.refundCredits, 3);
  assert.equal(fullCancel.newBalance, 7);

  // Double cancel blocked
  await assert.rejects(
    () => cancelBooking({ memberId: "priya", bookingId: "BK-902" }),
    (err: unknown) => err instanceof RuleError && err.status === 409
  );

  // Slot from BK-902 reopened and can be booked by Aarav
  const afterFull = await getAppState("aarav");
  const musicOffer = afterFull.offers.find((o) => o.id === "offer-music-1")!;
  const reopenedSlot = musicOffer.slots[0];
  assert.equal(reopenedSlot.isBooked, false);
  const rebook = await bookSession({ learnerId: "aarav", slotId: reopenedSlot.id });
  assert.ok(rebook.bookingId);

  // BK-901 is +55 min (< 2h), cost 3 -> Math.floor(3 * 0.5) = 1
  const halfCancel = await cancelBooking({
    memberId: "priya",
    bookingId: "BK-901",
  });
  assert.equal(halfCancel.fullRefund, false);
  assert.equal(halfCancel.refundCredits, 1);
  assert.equal(halfCancel.newBalance, 8);

  // offer-design-1 should no longer be Fully Booked
  const afterHalf = await assertAllWalletsReconcile("priya");
  const design1 = afterHalf.offers.find((o) => o.id === "offer-design-1")!;
  assert.equal(design1.isFullyBooked, false);
  assert.equal(design1.openSlotsCount, 1);
});

test("Try to cancel a Completed session -> blocked", async () => {
  await assert.rejects(
    () => cancelBooking({ memberId: "vikram", bookingId: "BK-904" }),
    (err: unknown) =>
      err instanceof RuleError &&
      /Completed session/i.test(err.message)
  );
});

test("Mentor complete rules: before start blocked, after start credits mentor, double complete & cancelled complete blocked", async () => {
  // Kabir owns offer-music-1 (BK-902 starts in +5h) -> cannot complete before start
  await assert.rejects(
    () => completeBooking({ mentorId: "kabir", bookingId: "BK-902" }),
    (err: unknown) =>
      err instanceof RuleError &&
      /before the session start time/i.test(err.message)
  );

  // Aarav owns offer-code-1 (BK-903 started 45m ago) -> complete succeeds & credits +3
  const completed = await completeBooking({
    mentorId: "aarav",
    bookingId: "BK-903",
  });
  assert.equal(completed.creditsEarned, 3);
  assert.equal(completed.newMentorBalance, 13);

  // Double completion blocked
  await assert.rejects(
    () => completeBooking({ mentorId: "aarav", bookingId: "BK-903" }),
    (err: unknown) => err instanceof RuleError && err.status === 409
  );

  // Cancelled session cannot be marked Completed
  await cancelBooking({ memberId: "priya", bookingId: "BK-902" });
  await assert.rejects(
    () => completeBooking({ mentorId: "kabir", bookingId: "BK-902" }),
    (err: unknown) =>
      err instanceof RuleError &&
      /Cancelled session/i.test(err.message)
  );

  await assertAllWalletsReconcile("aarav");
});

test("Rate a completed session once -> updates offer avg rating; rating twice -> blocked", async () => {
  const firstRate = await rateBooking({
    learnerId: "vikram",
    bookingId: "BK-905",
    rating: 4,
  });
  assert.equal(firstRate.rating, 4);
  assert.equal(firstRate.averageRating, 4);
  assert.equal(firstRate.ratingCount, 1);

  await assert.rejects(
    () =>
      rateBooking({
        learnerId: "vikram",
        bookingId: "BK-905",
        rating: 5,
      }),
    (err: unknown) =>
      err instanceof RuleError &&
      err.status === 409 &&
      /already rated/i.test(err.message)
  );
});

test("Create offer validation & persistence", async () => {
  await assert.rejects(
    () =>
      createOffer({
        mentorId: "aarav",
        title: "Rust Basics",
        category: "Programming",
        level: "Beginner",
        durationMinutes: 30,
        creditCost: 2,
        slotStarts: [],
      }),
    (err: unknown) =>
      err instanceof RuleError && /at least one future time slot/i.test(err.message)
  );

  const futureSlot = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString();
  const created = await createOffer({
    mentorId: "aarav",
    title: "Rust Ownership Crash Course",
    description: "Borrow checker made visual.",
    category: "Programming",
    level: "Intermediate",
    durationMinutes: 60,
    creditCost: 4,
    slotStarts: [futureSlot],
  });
  assert.match(created.offerId, /^offer-\d+$/);

  const state = await getAppState("aarav");
  const found = state.offers.find((o) => o.id === created.offerId);
  assert.ok(found, "New offer should persist in database");
  assert.equal(found.openSlotsCount, 1);
});

test("Concurrent double-booking on same slot allows only 1 winner", async () => {
  const state = await getAppState("aarav");
  const slot = state.offers
    .find((o) => o.id === "offer-acad-1")!
    .slots.find((s) => !s.isPast && !s.isBooked)!;

  const results = await Promise.allSettled([
    bookSession({ learnerId: "aarav", slotId: slot.id }),
    bookSession({ learnerId: "meera", slotId: slot.id }),
  ]);

  const fulfilled = results.filter((r) => r.status === "fulfilled");
  const rejected = results.filter((r) => r.status === "rejected");
  assert.equal(fulfilled.length, 1);
  assert.equal(rejected.length, 1);
  await assertAllWalletsReconcile();
});
