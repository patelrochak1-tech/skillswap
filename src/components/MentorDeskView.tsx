"use client";

import { useState } from "react";
import {
  CheckCircle2,
  Clock,
  Plus,
  PlusCircle,
  Star,
  Trash2,
} from "lucide-react";
import { formatDateTime, formatRelativeDiff } from "@/lib/format";
import type {
  BookingStatus,
  MemberSummary,
  MentorBooking,
  SkillLevel,
} from "@/lib/types";

interface MentorDeskViewProps {
  activeMember: MemberSummary;
  mentorBookings: MentorBooking[];
  serverNow: string;
  busyAction: string | null;
  onCreateOffer: (payload: {
    title: string;
    description: string;
    category: string;
    level: SkillLevel;
    durationMinutes: 30 | 60;
    creditCost: number;
    slotStarts: string[];
  }) => Promise<boolean>;
  onCompleteBooking: (bookingId: string) => Promise<void>;
}

const BOOKING_BADGE: Record<BookingStatus, string> = {
  Booked:
    "bg-indigo-100 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300",
  Completed:
    "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300",
  Cancelled:
    "bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300",
};

function toLocalInputValue(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate()
  )}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function MentorDeskView({
  activeMember,
  mentorBookings,
  serverNow,
  busyAction,
  onCreateOffer,
  onCompleteBooking,
}: MentorDeskViewProps) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("Programming");
  const [level, setLevel] = useState<SkillLevel>("Beginner");
  const [durationMinutes, setDurationMinutes] = useState<30 | 60>(60);
  const [creditCost, setCreditCost] = useState<number>(3);
  const [slotInput, setSlotInput] = useState(() =>
    toLocalInputValue(new Date(new Date(serverNow).getTime() + 3 * 60 * 60 * 1000))
  );
  const [slotStarts, setSlotStarts] = useState<string[]>([]);
  const [slotError, setSlotError] = useState<string | null>(null);

  const addSlotFromInput = () => {
    setSlotError(null);
    if (!slotInput) {
      setSlotError("Pick a date and time before adding a slot.");
      return;
    }
    const parsed = new Date(slotInput);
    if (Number.isNaN(parsed.getTime())) {
      setSlotError("Invalid date/time selected.");
      return;
    }
    const iso = parsed.toISOString();
    if (slotStarts.includes(iso)) {
      setSlotError("That time slot is already added.");
      return;
    }
    setSlotStarts((prev) => [...prev, iso].sort());
  };

  const addQuickOffset = (hours: number) => {
    setSlotError(null);
    const d = new Date(new Date(serverNow).getTime() + hours * 60 * 60 * 1000);
    d.setSeconds(0, 0);
    const iso = d.toISOString();
    if (!slotStarts.includes(iso)) {
      setSlotStarts((prev) => [...prev, iso].sort());
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSlotError(null);
    const ok = await onCreateOffer({
      title,
      description,
      category,
      level,
      durationMinutes,
      creditCost,
      slotStarts,
    });
    if (ok) {
      setTitle("");
      setDescription("");
      setSlotStarts([]);
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* Create Offer Form */}
      <section className="lg:col-span-5">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2">
            <PlusCircle className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Create Skill Offer
            </h2>
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Publishing as <strong>{activeMember.name}</strong>. Add at least one
            slot within the next 7 days.
          </p>

          <form onSubmit={handleSubmit} className="mt-4 space-y-3.5" noValidate>
            <div>
              <label
                htmlFor="offer-title"
                className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Skill Title
              </label>
              <input
                id="offer-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Docker Containers from Scratch"
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div>
              <label
                htmlFor="offer-desc"
                className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Short Description
              </label>
              <textarea
                id="offer-desc"
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="What will the learner walk away knowing?"
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="offer-category"
                  className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Category
                </label>
                <select
                  id="offer-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                >
                  <option value="Programming">Programming</option>
                  <option value="Design">Design</option>
                  <option value="Music">Music</option>
                  <option value="Languages">Languages</option>
                  <option value="Academics">Academics</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="offer-level"
                  className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Level
                </label>
                <select
                  id="offer-level"
                  value={level}
                  onChange={(e) => setLevel(e.target.value as SkillLevel)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                >
                  <option value="Beginner">Beginner</option>
                  <option value="Intermediate">Intermediate</option>
                  <option value="Advanced">Advanced</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="offer-duration"
                  className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Duration
                </label>
                <select
                  id="offer-duration"
                  value={durationMinutes}
                  onChange={(e) =>
                    setDurationMinutes(Number(e.target.value) as 30 | 60)
                  }
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                >
                  <option value={30}>30 minutes</option>
                  <option value={60}>60 minutes</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="offer-cost"
                  className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Credit Cost (1–5)
                </label>
                <select
                  id="offer-cost"
                  value={creditCost}
                  onChange={(e) => setCreditCost(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                >
                  {[1, 2, 3, 4, 5].map((c) => (
                    <option key={c} value={c}>
                      {c} credit{c > 1 ? "s" : ""}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Time Slots Builder */}
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950/50">
              <label
                htmlFor="offer-slot-picker"
                className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Available Time Slots (Next 7 Days)
              </label>

              <div className="flex gap-2">
                <input
                  id="offer-slot-picker"
                  type="datetime-local"
                  value={slotInput}
                  onChange={(e) => setSlotInput(e.target.value)}
                  className="min-w-0 flex-1 rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
                <button
                  type="button"
                  onClick={addSlotFromInput}
                  className="inline-flex items-center gap-1 rounded-xl bg-slate-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-700 dark:bg-indigo-600 dark:hover:bg-indigo-700"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add
                </button>
              </div>

              <div className="mt-2 flex flex-wrap gap-1.5">
                {[
                  { label: "+3h", hours: 3 },
                  { label: "+1d", hours: 24 },
                  { label: "+2d", hours: 48 },
                  { label: "+4d", hours: 96 },
                ].map((q) => (
                  <button
                    key={q.label}
                    type="button"
                    onClick={() => addQuickOffset(q.hours)}
                    className="rounded-lg border border-slate-300 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    Quick {q.label}
                  </button>
                ))}
              </div>

              {slotError && (
                <p className="mt-2 text-xs font-medium text-rose-600 dark:text-rose-400">
                  {slotError}
                </p>
              )}

              {slotStarts.length === 0 ? (
                <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">
                  No slots added yet. Add at least one slot before publishing.
                </p>
              ) : (
                <ul className="mt-2.5 space-y-1.5">
                  {slotStarts.map((iso) => (
                    <li
                      key={iso}
                      className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs dark:border-slate-800 dark:bg-slate-900"
                    >
                      <span className="font-medium text-slate-700 dark:text-slate-300">
                        {formatDateTime(iso)}
                      </span>
                      <button
                        type="button"
                        aria-label="Remove slot"
                        onClick={() =>
                          setSlotStarts((prev) => prev.filter((x) => x !== iso))
                        }
                        className="text-slate-400 hover:text-rose-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <button
              type="submit"
              disabled={busyAction === "create-offer"}
              className="w-full rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-60"
            >
              {busyAction === "create-offer"
                ? "Publishing Offer..."
                : "Publish Skill Offer"}
            </button>
          </form>
        </div>
      </section>

      {/* Bookings on Mentor's Offers */}
      <section className="lg:col-span-7">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
            Bookings on Your Offers ({mentorBookings.length})
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Sorted by start time. Mark a session Completed after its start time
            to receive credits.
          </p>

          {mentorBookings.length === 0 ? (
            <div className="mt-6 rounded-xl border border-dashed border-slate-300 p-10 text-center dark:border-slate-700">
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                No bookings on your offers yet
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                When learners book your skill offers, they will appear here in
                chronological order.
              </p>
            </div>
          ) : (
            <div className="mt-4 space-y-3">
              {mentorBookings.map((booking) => (
                <article
                  key={booking.id}
                  className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/50"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-md bg-white px-2 py-0.5 font-mono text-xs font-bold text-slate-700 ring-1 ring-slate-200 dark:bg-slate-900 dark:text-slate-300 dark:ring-slate-700">
                        {booking.id}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${BOOKING_BADGE[booking.status]}`}
                      >
                        {booking.status}
                      </span>
                      <span className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                        +{booking.creditsPaid} cr
                      </span>
                    </div>
                    <h3 className="mt-2 text-sm font-bold text-slate-900 dark:text-slate-100">
                      {booking.skillTitle}
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      Learner: <strong>{booking.learnerName}</strong> ·{" "}
                      {booking.durationMinutes} min
                    </p>
                    <p className="mt-1 flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-300">
                      <Clock className="h-3.5 w-3.5 text-indigo-500" />
                      {formatDateTime(booking.startTime)} (
                      {formatRelativeDiff(booking.startTime, serverNow)})
                    </p>
                  </div>

                  <div className="flex flex-col items-end gap-1.5">
                    {booking.status === "Booked" && (
                      <>
                        <span
                          className={`text-[11px] font-medium ${
                            booking.canComplete
                              ? "text-emerald-700 dark:text-emerald-400"
                              : "text-amber-700 dark:text-amber-400"
                          }`}
                        >
                          {booking.canComplete
                            ? "Session started — ready to complete"
                            : "Has not started yet"}
                        </span>
                        <button
                          type="button"
                          disabled={busyAction === `complete-${booking.id}`}
                          onClick={() => onCompleteBooking(booking.id)}
                          className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold transition disabled:opacity-60 ${
                            booking.canComplete
                              ? "bg-emerald-600 text-white hover:bg-emerald-700"
                              : "border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                          }`}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          {busyAction === `complete-${booking.id}`
                            ? "Completing..."
                            : `Mark Completed (+${booking.creditsPaid} cr)`}
                        </button>
                      </>
                    )}

                    {booking.status === "Completed" && (
                      <div className="text-right">
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Credited +{booking.creditsPaid} cr
                        </span>
                        {booking.rating !== null && (
                          <p className="mt-1 flex items-center justify-end gap-1 text-xs font-medium text-amber-600 dark:text-amber-400">
                            <Star className="h-3.5 w-3.5 fill-current" />
                            Learner rated {booking.rating}/5
                          </p>
                        )}
                      </div>
                    )}

                    {booking.status === "Cancelled" && (
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        Cancelled by learner
                      </span>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
