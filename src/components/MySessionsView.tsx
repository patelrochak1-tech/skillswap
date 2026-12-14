"use client";

import { useMemo, useState } from "react";
import { Calendar, Clock, List, Star, XCircle } from "lucide-react";
import {
  formatDateTime,
  formatDayHeader,
  formatRelativeDiff,
  formatShortTime,
} from "@/lib/format";
import type {
  BookingStatus,
  LearnerSession,
  MentorBooking,
} from "@/lib/types";

interface MySessionsViewProps {
  sessions: LearnerSession[];
  mentorBookings: MentorBooking[];
  serverNow: string;
  busyAction: string | null;
  onCancelBooking: (bookingId: string) => Promise<void>;
  onRateBooking: (bookingId: string, rating: number) => Promise<void>;
}

const STATUS_STYLES: Record<BookingStatus, string> = {
  Booked:
    "bg-indigo-100 text-indigo-700 ring-1 ring-indigo-500/20 dark:bg-indigo-950/70 dark:text-indigo-300",
  Completed:
    "bg-emerald-100 text-emerald-700 ring-1 ring-emerald-500/20 dark:bg-emerald-950/70 dark:text-emerald-300",
  Cancelled:
    "bg-slate-200 text-slate-700 ring-1 ring-slate-400/20 dark:bg-slate-800 dark:text-slate-300",
};

const ACCENT_BORDER: Record<BookingStatus, string> = {
  Booked: "border-l-4 border-l-indigo-500",
  Completed: "border-l-4 border-l-emerald-500",
  Cancelled: "border-l-4 border-l-slate-400",
};

const STAR_LABELS = ["", "Needs work", "Fair", "Good", "Great", "Amazing!"];
const TWO_HOURS_MS = 2 * 60 * 60 * 1000;

export function MySessionsView({
  sessions,
  mentorBookings,
  serverNow,
  busyAction,
  onCancelBooking,
  onRateBooking,
}: MySessionsViewProps) {
  const [viewMode, setViewMode] = useState<"list" | "calendar">("list");
  const [statusFilter, setStatusFilter] = useState<"ALL" | BookingStatus>("ALL");
  const [pendingRatings, setPendingRatings] = useState<Record<string, number>>(
    {}
  );
  const [hoveredStars, setHoveredStars] = useState<Record<string, number>>({});

  const filteredSessions = useMemo(() => {
    if (statusFilter === "ALL") return sessions;
    return sessions.filter((s) => s.status === statusFilter);
  }, [sessions, statusFilter]);

  const calendarDays = useMemo(() => {
    const nowMs = new Date(serverNow).getTime();
    const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;

    type CalItem = {
      id: string;
      role: "Learner" | "Mentor";
      title: string;
      counterparty: string;
      startTime: string;
      endTime: string;
      credits: number;
    };

    const items: CalItem[] = [];
    for (const s of sessions) {
      const startMs = new Date(s.startTime).getTime();
      if (s.status === "Booked" && startMs <= nowMs + sevenDaysMs) {
        items.push({
          id: s.id,
          role: "Learner",
          title: s.skillTitle,
          counterparty: `Mentor: ${s.mentorName}`,
          startTime: s.startTime,
          endTime: s.endTime,
          credits: s.creditsPaid,
        });
      }
    }
    for (const m of mentorBookings) {
      const startMs = new Date(m.startTime).getTime();
      if (m.status === "Booked" && startMs <= nowMs + sevenDaysMs) {
        items.push({
          id: m.id,
          role: "Mentor",
          title: m.skillTitle,
          counterparty: `Learner: ${m.learnerName}`,
          startTime: m.startTime,
          endTime: m.endTime,
          credits: m.creditsPaid,
        });
      }
    }

    items.sort(
      (a, b) =>
        new Date(a.startTime).getTime() - new Date(b.startTime).getTime()
    );

    const grouped = new Map<string, { label: string; events: CalItem[] }>();
    for (const item of items) {
      const dayKey = new Date(item.startTime).toISOString().slice(0, 10);
      const bucket = grouped.get(dayKey) ?? {
        label: formatDayHeader(item.startTime),
        events: [],
      };
      bucket.events.push(item);
      grouped.set(dayKey, bucket);
    }

    return Array.from(grouped.entries()).map(([key, val]) => ({
      key,
      ...val,
    }));
  }, [sessions, mentorBookings, serverNow]);

  return (
    <div className="animate-fade-up space-y-5">
      {/* Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/90 bg-white/95 p-4 shadow-sm backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/95">
        <div className="flex flex-wrap items-center gap-1.5">
          {(["ALL", "Booked", "Completed", "Cancelled"] as const).map(
            (status) => (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition active:scale-95 ${
                  statusFilter === status
                    ? "bg-gradient-to-r from-indigo-600 to-fuchsia-600 text-white shadow-xs"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                }`}
              >
                {status === "ALL" ? `All (${sessions.length})` : status}
              </button>
            )
          )}
        </div>

        <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100/80 p-1 dark:border-slate-700 dark:bg-slate-950">
          <button
            type="button"
            onClick={() => setViewMode("list")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-semibold transition ${
              viewMode === "list"
                ? "bg-white text-indigo-700 shadow-xs dark:bg-slate-800 dark:text-indigo-300"
                : "text-slate-600 dark:text-slate-400"
            }`}
          >
            <List className="h-3.5 w-3.5" />
            Sessions List
          </button>
          <button
            type="button"
            onClick={() => setViewMode("calendar")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-semibold transition ${
              viewMode === "calendar"
                ? "bg-white text-indigo-700 shadow-xs dark:bg-slate-800 dark:text-indigo-300"
                : "text-slate-600 dark:text-slate-400"
            }`}
          >
            <Calendar className="h-3.5 w-3.5" />
            7-Day Calendar
          </button>
        </div>
      </div>

      {viewMode === "calendar" ? (
        <section className="animate-fade-up rounded-2xl border border-slate-200/90 bg-white/95 p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900/95">
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
            Upcoming Schedule (Learner & Mentor)
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Active booked sessions over the next 7 days
          </p>

          {calendarDays.length === 0 ? (
            <div className="mt-6 rounded-xl border border-dashed border-slate-300 p-8 text-center dark:border-slate-700">
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                No upcoming booked sessions
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Book a session in the Marketplace to see it on your calendar.
              </p>
            </div>
          ) : (
            <div className="mt-4 space-y-4">
              {calendarDays.map((day) => (
                <div
                  key={day.key}
                  className="rounded-xl border border-slate-200 bg-gradient-to-br from-slate-50 to-indigo-50/30 p-3.5 dark:border-slate-800 dark:from-slate-950/60 dark:to-indigo-950/20"
                >
                  <h3 className="text-xs font-extrabold tracking-wide text-indigo-700 uppercase dark:text-indigo-400">
                    {day.label}
                  </h3>
                  <div className="mt-2.5 grid gap-2.5 sm:grid-cols-2">
                    {day.events.map((ev) => (
                      <div
                        key={`${ev.role}-${ev.id}`}
                        className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-3 shadow-xs transition hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span
                              className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${
                                ev.role === "Mentor"
                                  ? "bg-fuchsia-100 text-fuchsia-700 dark:bg-fuchsia-950/70 dark:text-fuchsia-300"
                                  : "bg-indigo-100 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300"
                              }`}
                            >
                              {ev.role}
                            </span>
                            <span className="font-mono text-[11px] text-slate-500">
                              {ev.id}
                            </span>
                          </div>
                          <p className="mt-1 text-xs font-bold text-slate-900 dark:text-slate-100">
                            {ev.title}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            {ev.counterparty}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="text-xs font-bold text-slate-800 dark:text-slate-200">
                            {formatShortTime(ev.startTime)} –{" "}
                            {formatShortTime(ev.endTime)}
                          </p>
                          <p className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400">
                            {ev.credits} cr
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      ) : filteredSessions.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white/95 p-10 text-center dark:border-slate-700 dark:bg-slate-900/95">
          <p className="text-base font-bold text-slate-800 dark:text-slate-200">
            No sessions found
          </p>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {statusFilter === "ALL"
              ? "Head to the Marketplace to book your first peer learning session."
              : `You have no ${statusFilter} sessions right now.`}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredSessions.map((session, idx) => {
            const msUntilStart =
              new Date(session.startTime).getTime() -
              new Date(serverNow).getTime();
            const fullRefund = msUntilStart >= TWO_HOURS_MS;
            const expectedRefund = fullRefund
              ? session.creditsPaid
              : Math.floor(session.creditsPaid * 0.5);
            const chosenStars = pendingRatings[session.id] ?? 5;
            const displayStars = hoveredStars[session.id] ?? chosenStars;

            return (
              <article
                key={session.id}
                style={{ animationDelay: `${idx * 45}ms` }}
                className={`animate-fade-up rounded-2xl border border-slate-200/90 bg-white/95 p-4 shadow-xs transition hover:shadow-md dark:border-slate-800 dark:bg-slate-900/95 ${ACCENT_BORDER[session.status]}`}
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                        {session.id}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_STYLES[session.status]}`}
                      >
                        {session.status === "Booked" && (
                          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-indigo-500" />
                        )}
                        {session.status}
                      </span>
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        {session.category} · {session.durationMinutes} min
                      </span>
                    </div>

                    <h3 className="mt-2 text-base font-bold text-slate-900 dark:text-slate-100">
                      {session.skillTitle}
                    </h3>
                    <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                      Mentor: <strong>{session.mentorName}</strong> · Paid:{" "}
                      <strong>{session.creditsPaid} credits</strong>
                    </p>
                    <p className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-300">
                      <Clock className="h-3.5 w-3.5 text-indigo-500" />
                      {formatDateTime(session.startTime)} (
                      {formatRelativeDiff(session.startTime, serverNow)})
                    </p>
                  </div>

                  {/* Action Panel */}
                  <div className="flex flex-col items-end gap-2">
                    {session.status === "Booked" && (
                      <>
                        <p className="text-xs text-slate-600 dark:text-slate-400">
                          {fullRefund ? (
                            <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                              2h+ before start → Full refund ({expectedRefund}{" "}
                              cr)
                            </span>
                          ) : (
                            <span className="font-semibold text-amber-700 dark:text-amber-400">
                              &lt;2h before start → 50% refund ({expectedRefund}{" "}
                              cr)
                            </span>
                          )}
                        </p>
                        <button
                          type="button"
                          disabled={busyAction === `cancel-${session.id}`}
                          onClick={() => onCancelBooking(session.id)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 active:scale-95 disabled:opacity-60 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-300 dark:hover:bg-rose-950"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          {busyAction === `cancel-${session.id}`
                            ? "Cancelling..."
                            : "Cancel Session"}
                        </button>
                      </>
                    )}

                    {session.status === "Cancelled" && (
                      <div className="rounded-xl bg-slate-100 px-3 py-2 text-right text-xs dark:bg-slate-800">
                        <p className="font-semibold text-slate-700 dark:text-slate-200">
                          Refunded: {session.refundCredits ?? 0} credits
                        </p>
                        {session.cancelledAt && (
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            {formatDateTime(session.cancelledAt)}
                          </p>
                        )}
                      </div>
                    )}

                    {session.status === "Completed" && (
                      <div>
                        {session.rating !== null ? (
                          <div className="inline-flex items-center gap-1.5 rounded-xl bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-700 ring-1 ring-amber-400/30 dark:bg-amber-950/50 dark:text-amber-300">
                            <Star className="h-3.5 w-3.5 fill-current" />
                            Rated {session.rating} / 5
                          </div>
                        ) : (
                          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-amber-200 bg-amber-50/70 p-2.5 dark:border-amber-800/50 dark:bg-slate-950">
                            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                              {STAR_LABELS[displayStars]}:
                            </span>
                            <div
                              className="flex items-center gap-0.5"
                              onMouseLeave={() =>
                                setHoveredStars((prev) => {
                                  const next = { ...prev };
                                  delete next[session.id];
                                  return next;
                                })
                              }
                            >
                              {[1, 2, 3, 4, 5].map((num) => (
                                <button
                                  key={num}
                                  type="button"
                                  aria-label={`Rate ${num} star${num > 1 ? "s" : ""}`}
                                  onMouseEnter={() =>
                                    setHoveredStars((prev) => ({
                                      ...prev,
                                      [session.id]: num,
                                    }))
                                  }
                                  onClick={() =>
                                    setPendingRatings((prev) => ({
                                      ...prev,
                                      [session.id]: num,
                                    }))
                                  }
                                  className={`p-0.5 transition-transform hover:scale-125 ${
                                    num <= displayStars
                                      ? "text-amber-500"
                                      : "text-slate-300 dark:text-slate-600"
                                  }`}
                                >
                                  <Star className="h-4 w-4 fill-current" />
                                </button>
                              ))}
                            </div>
                            <button
                              type="button"
                              disabled={busyAction === `rate-${session.id}`}
                              onClick={() =>
                                onRateBooking(session.id, chosenStars)
                              }
                              className="rounded-lg bg-gradient-to-r from-amber-500 to-orange-500 px-3 py-1 text-xs font-semibold text-white shadow-xs transition hover:brightness-110 active:scale-95 disabled:opacity-60"
                            >
                              {busyAction === `rate-${session.id}`
                                ? "Saving..."
                                : "Submit"}
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
