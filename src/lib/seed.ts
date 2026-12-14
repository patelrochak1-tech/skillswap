import type { DbClient } from "./db";
import type { SkillLevel } from "./types";

interface SeedMember {
  id: string;
  name: string;
  tagline: string;
  avatarColor: string;
}

interface SeedOffer {
  id: string;
  mentorId: string;
  title: string;
  description: string;
  category: string;
  level: SkillLevel;
  durationMinutes: 30 | 60;
  creditCost: number;
  slotOffsetsMinutes: number[];
}

export const DEMO_MEMBERS: SeedMember[] = [
  {
    id: "aarav",
    name: "Aarav Mehta",
    tagline: "Full-stack & Python peer mentor",
    avatarColor: "#2563EB",
  },
  {
    id: "priya",
    name: "Priya Nair",
    tagline: "Product design & Spanish speaker",
    avatarColor: "#7C3AED",
  },
  {
    id: "kabir",
    name: "Kabir Rao",
    tagline: "Acoustic guitar & audio production",
    avatarColor: "#059669",
  },
  {
    id: "meera",
    name: "Meera Joshi",
    tagline: "Figma systems & typography coach",
    avatarColor: "#DB2777",
  },
  {
    id: "vikram",
    name: "Vikram Sen",
    tagline: "Applied math & developer workflow",
    avatarColor: "#D97706",
  },
];

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

function offsetDate(base: Date, offsetMs: number): Date {
  return new Date(base.getTime() + offsetMs);
}

export const DEMO_OFFERS: SeedOffer[] = [
  {
    id: "offer-code-1",
    mentorId: "aarav",
    title: "React Hooks & State Patterns",
    description:
      "Master useEffect, custom hooks, and avoiding stale closures in modern React.",
    category: "Programming",
    level: "Intermediate",
    durationMinutes: 60,
    creditCost: 3,
    slotOffsetsMinutes: [-45, 3 * 60, 26 * 60, 74 * 60],
  },
  {
    id: "offer-code-2",
    mentorId: "aarav",
    title: "Python Data Structures & Algorithms",
    description:
      "Practice hash maps, trees, and sliding window problems with live walkthroughs.",
    category: "Programming",
    level: "Advanced",
    durationMinutes: 60,
    creditCost: 5,
    slotOffsetsMinutes: [5 * 60, 49 * 60, 98 * 60],
  },
  {
    id: "offer-code-3",
    mentorId: "aarav",
    title: "TypeScript & Next.js App Router",
    description:
      "Build type-safe API routes, server components, and strict form validation.",
    category: "Programming",
    level: "Intermediate",
    durationMinutes: 60,
    creditCost: 4,
    slotOffsetsMinutes: [5 * 60, 30 * 60, 80 * 60],
  },
  {
    id: "offer-code-4",
    mentorId: "vikram",
    title: "Git, Branching & Clean Pull Requests",
    description:
      "Interactive rebase, resolving merge conflicts, and writing clear commit histories.",
    category: "Programming",
    level: "Beginner",
    durationMinutes: 30,
    creditCost: 1,
    slotOffsetsMinutes: [4 * 60, 28 * 60, 62 * 60],
  },
  {
    id: "offer-code-5",
    mentorId: "aarav",
    title: "SQL Joins & Postgres Indexing",
    description:
      "Understand EXPLAIN plans, composite indexes, and transactional locking.",
    category: "Programming",
    level: "Intermediate",
    durationMinutes: 30,
    creditCost: 3,
    slotOffsetsMinutes: [26 * 60, 54 * 60, 110 * 60],
  },
  {
    id: "offer-design-1",
    mentorId: "meera",
    title: "UI/UX Wireframing in Figma",
    description:
      "Turn rough product ideas into clean, responsive low-fidelity wireframes.",
    category: "Design",
    level: "Beginner",
    durationMinutes: 60,
    creditCost: 3,
    // Single slot booked by Priya -> 0 open slots (Fully Booked)
    slotOffsetsMinutes: [55],
  },
  {
    id: "offer-design-2",
    mentorId: "meera",
    title: "Typography & Color Systems",
    description:
      "Build accessible contrast ratios, type scales, and cohesive design tokens.",
    category: "Design",
    level: "Intermediate",
    durationMinutes: 30,
    creditCost: 2,
    slotOffsetsMinutes: [-26 * 60, 22 * 60, 50 * 60, 90 * 60],
  },
  {
    id: "offer-design-3",
    mentorId: "meera",
    title: "Portfolio Critique & Case Studies",
    description:
      "Structure your project story, problem framing, and visual hierarchy for interviews.",
    category: "Design",
    level: "Advanced",
    durationMinutes: 60,
    creditCost: 4,
    slotOffsetsMinutes: [18 * 60, 44 * 60, 120 * 60],
  },
  {
    id: "offer-music-1",
    mentorId: "kabir",
    title: "Acoustic Guitar Chords & Rhythm",
    description:
      "Clean barre transitions, strumming dynamics, and playing along to a groove.",
    category: "Music",
    level: "Beginner",
    durationMinutes: 60,
    creditCost: 3,
    slotOffsetsMinutes: [5 * 60, 34 * 60, 76 * 60],
  },
  {
    id: "offer-music-2",
    mentorId: "kabir",
    title: "Lo-Fi Beat Making in GarageBand",
    description:
      "Layer warm Rhodes chords, swing drums, and sidechain compression in 30 minutes.",
    category: "Music",
    level: "Intermediate",
    durationMinutes: 30,
    creditCost: 2,
    slotOffsetsMinutes: [-20 * 60, 20 * 60, 56 * 60, 102 * 60],
  },
  {
    id: "offer-music-3",
    mentorId: "kabir",
    title: "Vocal Warmups & Pitch Control",
    description:
      "Breath support exercises and ear-training drills for confident singing.",
    category: "Music",
    level: "Beginner",
    durationMinutes: 30,
    creditCost: 2,
    slotOffsetsMinutes: [14 * 60, 40 * 60, 88 * 60],
  },
  {
    id: "offer-lang-1",
    mentorId: "priya",
    title: "Conversational Spanish Basics",
    description:
      "Everyday greetings, travel phrases, and natural pronunciation practice.",
    category: "Languages",
    level: "Beginner",
    durationMinutes: 30,
    creditCost: 2,
    slotOffsetsMinutes: [6 * 60, 26 * 60, 70 * 60],
  },
  {
    id: "offer-lang-2",
    mentorId: "priya",
    title: "Technical Presentation & Pitching",
    description:
      "Deliver concise 3-minute hackathon demos with clear storytelling and pacing.",
    category: "Languages",
    level: "Intermediate",
    durationMinutes: 60,
    creditCost: 3,
    slotOffsetsMinutes: [16 * 60, 48 * 60, 96 * 60],
  },
  {
    id: "offer-acad-1",
    mentorId: "vikram",
    title: "Linear Algebra & Matrices Intuition",
    description:
      "Visualizing eigenvalues, projections, and vector spaces for ML foundations.",
    category: "Academics",
    level: "Intermediate",
    durationMinutes: 60,
    creditCost: 3,
    slotOffsetsMinutes: [26 * 60, 52 * 60, 108 * 60],
  },
  {
    id: "offer-acad-2",
    mentorId: "vikram",
    title: "Probability & Bayes Theorem",
    description:
      "Conditional probability, distributions, and intuitive problem-solving strategies.",
    category: "Academics",
    level: "Advanced",
    durationMinutes: 60,
    creditCost: 5,
    slotOffsetsMinutes: [24 * 60, 64 * 60, 118 * 60],
  },
];

export async function seedDemoData(client: DbClient): Promise<void> {
  const now = new Date();

  for (const m of DEMO_MEMBERS) {
    await client.query(
      `INSERT INTO members (id, name, tagline, avatar_color, starting_credits)
       VALUES ($1, $2, $3, $4, 10)`,
      [m.id, m.name, m.tagline, m.avatarColor]
    );
  }

  const slotIdsByOfferAndIndex = new Map<string, string>();

  for (const offer of DEMO_OFFERS) {
    await client.query(
      `INSERT INTO offers (id, mentor_id, title, description, category, level, duration_minutes, credit_cost)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [
        offer.id,
        offer.mentorId,
        offer.title,
        offer.description,
        offer.category,
        offer.level,
        offer.durationMinutes,
        offer.creditCost,
      ]
    );

    for (let i = 0; i < offer.slotOffsetsMinutes.length; i++) {
      const offsetMin = offer.slotOffsetsMinutes[i];
      const start = offsetDate(now, offsetMin * MINUTE);
      const end = offsetDate(start, offer.durationMinutes * MINUTE);
      const slotId = `${offer.id}-slot-${i + 1}`;
      slotIdsByOfferAndIndex.set(`${offer.id}:${i}`, slotId);

      await client.query(
        `INSERT INTO slots (id, offer_id, start_time, end_time)
         VALUES ($1, $2, $3, $4)`,
        [slotId, offer.id, start.toISOString(), end.toISOString()]
      );
    }
  }

  // 1) Priya: Booked session starting in ~55 minutes (cost 3) -> tests < 2h refund & makes offer-design-1 Fully Booked
  const bk901Slot = slotIdsByOfferAndIndex.get("offer-design-1:0")!;
  await client.query(
    `INSERT INTO bookings (id, offer_id, slot_id, learner_id, credits_paid, status, booked_at)
     VALUES ('BK-901', 'offer-design-1', $1, 'priya', 3, 'Booked', $2)`,
    [bk901Slot, offsetDate(now, -3 * HOUR).toISOString()]
  );
  await client.query(
    `INSERT INTO ledger_entries (id, member_id, booking_id, entry_type, amount, description, created_at)
     VALUES ('LED-901', 'priya', 'BK-901', 'booking', -3, 'Booked: UI/UX Wireframing in Figma', $1)`,
    [offsetDate(now, -3 * HOUR).toISOString()]
  );

  // 2) Priya: Booked session starting in 5 hours (cost 3) -> tests >= 2h full refund; Priya now has 4 credits
  const bk902Slot = slotIdsByOfferAndIndex.get("offer-music-1:0")!;
  await client.query(
    `INSERT INTO bookings (id, offer_id, slot_id, learner_id, credits_paid, status, booked_at)
     VALUES ('BK-902', 'offer-music-1', $1, 'priya', 3, 'Booked', $2)`,
    [bk902Slot, offsetDate(now, -2 * HOUR).toISOString()]
  );
  await client.query(
    `INSERT INTO ledger_entries (id, member_id, booking_id, entry_type, amount, description, created_at)
     VALUES ('LED-902', 'priya', 'BK-902', 'booking', -3, 'Booked: Acoustic Guitar Chords & Rhythm', $1)`,
    [offsetDate(now, -2 * HOUR).toISOString()]
  );

  // 3) Kabir: Booked session that ALREADY STARTED 45 min ago (cost 3) -> Aarav can mark Completed in Mentor Desk
  const bk903Slot = slotIdsByOfferAndIndex.get("offer-code-1:0")!;
  await client.query(
    `INSERT INTO bookings (id, offer_id, slot_id, learner_id, credits_paid, status, booked_at)
     VALUES ('BK-903', 'offer-code-1', $1, 'kabir', 3, 'Booked', $2)`,
    [bk903Slot, offsetDate(now, -4 * HOUR).toISOString()]
  );
  await client.query(
    `INSERT INTO ledger_entries (id, member_id, booking_id, entry_type, amount, description, created_at)
     VALUES ('LED-903', 'kabir', 'BK-903', 'booking', -3, 'Booked: React Hooks & State Patterns', $1)`,
    [offsetDate(now, -4 * HOUR).toISOString()]
  );

  // 4) Vikram: Completed session yesterday with Meera (cost 2), rated 5 -> gives Meera +2 earning & real rating
  const bk904Slot = slotIdsByOfferAndIndex.get("offer-design-2:0")!;
  await client.query(
    `INSERT INTO bookings (id, offer_id, slot_id, learner_id, credits_paid, status, rating, rated_at, booked_at, completed_at)
     VALUES ('BK-904', 'offer-design-2', $1, 'vikram', 2, 'Completed', 5, $2, $3, $4)`,
    [
      bk904Slot,
      offsetDate(now, -24 * HOUR).toISOString(),
      offsetDate(now, -2 * DAY).toISOString(),
      offsetDate(now, -25 * HOUR).toISOString(),
    ]
  );
  await client.query(
    `INSERT INTO ledger_entries (id, member_id, booking_id, entry_type, amount, description, created_at)
     VALUES ('LED-904', 'vikram', 'BK-904', 'booking', -2, 'Booked: Typography & Color Systems', $1)`,
    [offsetDate(now, -2 * DAY).toISOString()]
  );
  await client.query(
    `INSERT INTO ledger_entries (id, member_id, booking_id, entry_type, amount, description, created_at)
     VALUES ('LED-905', 'meera', 'BK-904', 'earning', 2, 'Earned from teaching: Typography & Color Systems', $1)`,
    [offsetDate(now, -25 * HOUR).toISOString()]
  );

  // 5) Vikram: Completed session with Kabir (cost 2), NOT YET RATED -> Vikram can test rating once & blocking 2nd rating
  const bk905Slot = slotIdsByOfferAndIndex.get("offer-music-2:0")!;
  await client.query(
    `INSERT INTO bookings (id, offer_id, slot_id, learner_id, credits_paid, status, booked_at, completed_at)
     VALUES ('BK-905', 'offer-music-2', $1, 'vikram', 2, 'Completed', $2, $3)`,
    [
      bk905Slot,
      offsetDate(now, -36 * HOUR).toISOString(),
      offsetDate(now, -19 * HOUR).toISOString(),
    ]
  );
  await client.query(
    `INSERT INTO ledger_entries (id, member_id, booking_id, entry_type, amount, description, created_at)
     VALUES ('LED-906', 'vikram', 'BK-905', 'booking', -2, 'Booked: Lo-Fi Beat Making in GarageBand', $1)`,
    [offsetDate(now, -36 * HOUR).toISOString()]
  );
  await client.query(
    `INSERT INTO ledger_entries (id, member_id, booking_id, entry_type, amount, description, created_at)
     VALUES ('LED-907', 'kabir', 'BK-905', 'earning', 2, 'Earned from teaching: Lo-Fi Beat Making in GarageBand', $1)`,
    [offsetDate(now, -19 * HOUR).toISOString()]
  );

  await client.query(`SELECT setval('booking_seq', 1001, false)`);
  await client.query(`SELECT setval('offer_seq', 101, false)`);
  await client.query(`SELECT setval('slot_seq', 1001, false)`);
  await client.query(`SELECT setval('ledger_seq', 1001, false)`);
}
