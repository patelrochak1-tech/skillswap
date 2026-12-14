"use client";

import { useMemo, useState } from "react";
import {
  Award,
  CalendarClock,
  CheckCircle2,
  Clock,
  Coins,
  Filter,
  Search,
  Sparkles,
  Star,
  UserCheck,
  X,
} from "lucide-react";
import { formatDateTime, formatRelativeDiff } from "@/lib/format";
import type {
  LeaderboardEntry,
  MemberSummary,
  OfferWithSlots,
  SkillLevel,
} from "@/lib/types";

interface MarketplaceViewProps {
  offers: OfferWithSlots[];
  categories: string[];
  activeMember: MemberSummary;
  serverNow: string;
  recommendedOfferIds: string[];
  leaderboard: LeaderboardEntry[];
  busyAction: string | null;
  onBookSlot: (slotId: string) => Promise<boolean>;
}

type SortOption = "rating-desc" | "cost-asc" | "cost-desc" | "slots-desc";

const LEVEL_STYLES: Record<SkillLevel, string> = {
  Beginner:
    "bg-emerald-50 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-950/50 dark:text-emerald-300 dark:ring-emerald-400/20",
  Intermediate:
    "bg-sky-50 text-sky-700 ring-sky-600/20 dark:bg-sky-950/50 dark:text-sky-300 dark:ring-sky-400/20",
  Advanced:
    "bg-purple-50 text-purple-700 ring-purple-600/20 dark:bg-purple-950/50 dark:text-purple-300 dark:ring-purple-400/20",
};

export function MarketplaceView({
  offers,
  categories,
  activeMember,
  serverNow,
  recommendedOfferIds,
  leaderboard,
  busyAction,
  onBookSlot,
}: MarketplaceViewProps) {
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [levelFilter, setLevelFilter] = useState("ALL");
  const [sortBy, setSortBy] = useState<SortOption>("rating-desc");
  const [selectedOfferId, setSelectedOfferId] = useState<string | null>(null);
  const [selectedSlotId, setSelectedSlotId] = useState<string>("");

  const recommendedOffers = useMemo(() => {
    const idSet = new Set(recommendedOfferIds);
    return offers.filter((o) => idSet.has(o.id));
  }, [offers, recommendedOfferIds]);

  const filteredOffers = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = offers.filter((offer) => {
      if (q) {
        const matchesTitle = offer.title.toLowerCase().includes(q);
        const matchesMentor = offer.mentorName.toLowerCase().includes(q);
        if (!matchesTitle && !matchesMentor) return false;
      }
      if (categoryFilter !== "ALL" && offer.category !== categoryFilter) {
        return false;
      }
      if (levelFilter !== "ALL" && offer.level !== levelFilter) {
        return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      switch (sortBy) {
        case "cost-asc":
          return a.creditCost - b.creditCost || a.title.localeCompare(b.title);
        case "cost-desc":
          return b.creditCost - a.creditCost || a.title.localeCompare(b.title);
        case "slots-desc":
          return b.openSlotsCount - a.openSlotsCount;
        case "rating-desc":
        default: {
          const ra = a.averageRating ?? -1;
          const rb = b.averageRating ?? -1;
          if (rb !== ra) return rb - ra;
          return b.ratingCount - a.ratingCount || a.creditCost - b.creditCost;
        }
      }
    });
  }, [offers, search, categoryFilter, levelFilter, sortBy]);

  const activeOffer = useMemo(
    () => offers.find((o) => o.id === selectedOfferId) ?? null,
    [offers, selectedOfferId]
  );

  const openModalForOffer = (offer: OfferWithSlots) => {
    const firstAvailable = offer.slots.find((s) => !s.isBooked && !s.isPast);
    setSelectedOfferId(offer.id);
    setSelectedSlotId(firstAvailable?.id ?? offer.slots[0]?.id ?? "");
  };

  const handleConfirmBooking = async () => {
    if (!selectedSlotId) return;
    const ok = await onBookSlot(selectedSlotId);
    if (ok) {
      setSelectedOfferId(null);
      setSelectedSlotId("");
    }
  };

  return (
    <div className="space-y-6">
      {/* Recommended for You (Optional Enhancement) */}
      {recommendedOffers.length > 0 && (
        <section
          aria-label="Recommended offers"
          className="rounded-2xl border border-indigo-200/80 bg-gradient-to-r from-indigo-50/90 via-white to-sky-50/90 p-4 shadow-xs dark:border-indigo-900/60 dark:from-indigo-950/40 dark:via-slate-900 dark:to-sky-950/30"
        >
          <div className="mb-3 flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Recommended for {activeMember.name}
            </h2>
            <span className="text-xs text-slate-600 dark:text-slate-400">
              Based on categories you booked previously
            </span>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            {recommendedOffers.map((offer) => (
              <div
                key={offer.id}
                className="flex flex-col justify-between rounded-xl border border-indigo-100 bg-white p-3 dark:border-slate-800 dark:bg-slate-900/90"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs text-indigo-600 dark:text-indigo-400">
                    <span className="font-medium">{offer.category}</span>
                    <span className="font-semibold">{offer.creditCost} cr</span>
                  </div>
                  <p className="mt-1 font-semibold text-slate-900 dark:text-slate-100">
                    {offer.title}
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    with {offer.mentorName} · {offer.openSlotsCount} open slot
                    {offer.openSlotsCount === 1 ? "" : "s"}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => openModalForOffer(offer)}
                  className="mt-3 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-700"
                >
                  View Slots
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Search, Filters & Sort Bar */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="grid gap-3 md:grid-cols-12">
          <div className="md:col-span-5">
            <label
              htmlFor="market-search"
              className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400"
            >
              Search by skill or mentor
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
              <input
                id="market-search"
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="e.g. React, Guitar, Meera..."
                className="w-full rounded-xl border border-slate-300 bg-white py-2 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="md:col-span-3">
            <label
              htmlFor="market-category"
              className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400"
            >
              Category
            </label>
            <div className="relative">
              <Filter className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
              <select
                id="market-category"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white py-2 pr-3 pl-9 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                <option value="ALL">All Categories</option>
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="md:col-span-2">
            <label
              htmlFor="market-level"
              className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400"
            >
              Level
            </label>
            <select
              id="market-level"
              value={levelFilter}
              onChange={(e) => setLevelFilter(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              <option value="ALL">All Levels</option>
              <option value="Beginner">Beginner</option>
              <option value="Intermediate">Intermediate</option>
              <option value="Advanced">Advanced</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <label
              htmlFor="market-sort"
              className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400"
            >
              Sort by
            </label>
            <select
              id="market-sort"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              <option value="rating-desc">Rating: Highest</option>
              <option value="cost-asc">Credits: Low to High</option>
              <option value="cost-desc">Credits: High to Low</option>
              <option value="slots-desc">Open Slots: Most</option>
            </select>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
          <span>
            Showing <strong>{filteredOffers.length}</strong> of{" "}
            <strong>{offers.length}</strong> skill offers
          </span>
          {(search || categoryFilter !== "ALL" || levelFilter !== "ALL") && (
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setCategoryFilter("ALL");
                setLevelFilter("ALL");
              }}
              className="font-medium text-indigo-600 hover:underline dark:text-indigo-400"
            >
              Clear filters
            </button>
          )}
        </div>
      </section>

      {/* Main Content Grid + Mentor Leaderboard */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-9">
          {filteredOffers.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center dark:border-slate-700 dark:bg-slate-900">
              <p className="text-base font-semibold text-slate-800 dark:text-slate-200">
                No skill offers match your filters
              </p>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                Try clearing the search query or choosing another category/level.
              </p>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {filteredOffers.map((offer) => {
                const isOwnOffer = offer.mentorId === activeMember.id;
                const fullyBooked = offer.isFullyBooked;

                return (
                  <article
                    key={offer.id}
                    className={`flex flex-col justify-between rounded-2xl border p-4 shadow-xs transition ${
                      fullyBooked
                        ? "border-slate-200 bg-slate-50/90 opacity-90 dark:border-slate-800 dark:bg-slate-900/60"
                        : "border-slate-200 bg-white hover:border-indigo-300 hover:shadow-md dark:border-slate-800 dark:bg-slate-900 dark:hover:border-indigo-700"
                    }`}
                  >
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                          {offer.category}
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ${LEVEL_STYLES[offer.level]}`}
                        >
                          {offer.level}
                        </span>
                      </div>

                      <h3 className="mt-3 text-base font-bold text-slate-900 dark:text-slate-100">
                        {offer.title}
                      </h3>
                      {offer.description && (
                        <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                          {offer.description}
                        </p>
                      )}

                      <div className="mt-3 flex items-center gap-2">
                        <span
                          className="inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold text-white"
                          style={{ backgroundColor: offer.mentorAvatarColor }}
                        >
                          {offer.mentorName.charAt(0)}
                        </span>
                        <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                          {offer.mentorName}
                        </span>
                        {isOwnOffer && (
                          <span className="inline-flex items-center gap-1 rounded-md bg-amber-100 px-1.5 py-0.5 text-[11px] font-semibold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                            <UserCheck className="h-3 w-3" />
                            Your Offer
                          </span>
                        )}
                      </div>

                      <dl className="mt-4 grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-2.5 text-center dark:bg-slate-950/60">
                        <div>
                          <dt className="text-[11px] text-slate-500 dark:text-slate-400">
                            Duration
                          </dt>
                          <dd className="mt-0.5 flex items-center justify-center gap-1 text-xs font-semibold text-slate-800 dark:text-slate-200">
                            <Clock className="h-3.5 w-3.5 text-slate-400" />
                            {offer.durationMinutes}m
                          </dd>
                        </div>
                        <div>
                          <dt className="text-[11px] text-slate-500 dark:text-slate-400">
                            Cost
                          </dt>
                          <dd className="mt-0.5 flex items-center justify-center gap-1 text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                            <Coins className="h-3.5 w-3.5" />
                            {offer.creditCost} cr
                          </dd>
                        </div>
                        <div>
                          <dt className="text-[11px] text-slate-500 dark:text-slate-400">
                            Rating
                          </dt>
                          <dd className="mt-0.5 flex items-center justify-center gap-1 text-xs font-semibold text-amber-600 dark:text-amber-400">
                            <Star className="h-3.5 w-3.5 fill-current" />
                            {offer.averageRating !== null
                              ? `${offer.averageRating.toFixed(1)} (${offer.ratingCount})`
                              : "New"}
                          </dd>
                        </div>
                      </dl>
                    </div>

                    <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                      {fullyBooked ? (
                        <span className="rounded-full bg-rose-100 px-2.5 py-1 text-xs font-semibold text-rose-700 dark:bg-rose-950/70 dark:text-rose-300">
                          Fully Booked
                        </span>
                      ) : (
                        <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                          {offer.openSlotsCount} open slot
                          {offer.openSlotsCount === 1 ? "" : "s"}
                        </span>
                      )}

                      {fullyBooked ? (
                        <button
                          type="button"
                          disabled
                          className="cursor-not-allowed rounded-xl bg-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-500 dark:bg-slate-800 dark:text-slate-500"
                        >
                          Fully Booked
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => openModalForOffer(offer)}
                          className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
                            isOwnOffer
                              ? "border border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-300"
                              : "bg-indigo-600 text-white hover:bg-indigo-700"
                          }`}
                        >
                          {isOwnOffer ? "Inspect Slots" : "Book Slot"}
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>

        {/* Mentor Leaderboard (Optional Enhancement) */}
        <aside className="lg:col-span-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-2">
              <Award className="h-4 w-4 text-amber-500" />
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Top Mentors Leaderboard
              </h2>
            </div>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Ranked by completed sessions
            </p>
            <ol className="mt-3 space-y-2.5">
              {leaderboard.map((entry, idx) => (
                <li
                  key={entry.mentorId}
                  className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 dark:bg-slate-950/60"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="w-4 text-xs font-bold text-slate-400">
                      #{idx + 1}
                    </span>
                    <span
                      className="inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold text-white"
                      style={{ backgroundColor: entry.avatarColor }}
                    >
                      {entry.mentorName.charAt(0)}
                    </span>
                    <div>
                      <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                        {entry.mentorName}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {entry.averageRating !== null
                          ? `★ ${entry.averageRating.toFixed(1)}`
                          : "No ratings"}{" "}
                        · {entry.totalCreditsEarned} cr earned
                      </p>
                    </div>
                  </div>
                  <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-xs font-bold text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300">
                    {entry.completedSessions}
                  </span>
                </li>
              ))}
            </ol>
          </div>
        </aside>
      </div>

      {/* Slot Selection & Booking Modal */}
      {activeOffer && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="booking-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-700 dark:bg-slate-900">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold tracking-wide text-indigo-600 uppercase dark:text-indigo-400">
                  {activeOffer.category} · {activeOffer.level} ·{" "}
                  {activeOffer.durationMinutes} min
                </p>
                <h3
                  id="booking-modal-title"
                  className="mt-1 text-lg font-bold text-slate-900 dark:text-slate-100"
                >
                  {activeOffer.title}
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Mentor: <strong>{activeOffer.mentorName}</strong> · Cost:{" "}
                  <strong>{activeOffer.creditCost} credits</strong> · Your
                  balance: <strong>{activeMember.balance} credits</strong>
                </p>
              </div>
              <button
                type="button"
                aria-label="Close booking dialog"
                onClick={() => setSelectedOfferId(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {activeOffer.mentorId === activeMember.id && (
              <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs font-medium text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-300">
                This is your own skill offer. Attempting to book it will be
                blocked by the server.
              </div>
            )}

            <div className="mt-4">
              <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
                <CalendarClock className="h-4 w-4 text-indigo-500" />
                Select a time slot (next 7 days)
              </p>
              <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
                {activeOffer.slots.map((slot) => {
                  const unavailable = slot.isBooked || slot.isPast;
                  const isSelected = selectedSlotId === slot.id;
                  return (
                    <label
                      key={slot.id}
                      className={`flex cursor-pointer items-center justify-between rounded-xl border px-3 py-2.5 text-xs transition ${
                        isSelected
                          ? "border-indigo-500 bg-indigo-50/70 ring-1 ring-indigo-500 dark:border-indigo-400 dark:bg-indigo-950/40"
                          : unavailable
                            ? "border-slate-200 bg-slate-50 text-slate-500 dark:border-slate-800 dark:bg-slate-950/40 dark:text-slate-500"
                            : "border-slate-200 hover:border-indigo-300 dark:border-slate-800 dark:hover:border-indigo-700"
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <input
                          type="radio"
                          name="slotId"
                          value={slot.id}
                          checked={isSelected}
                          onChange={() => setSelectedSlotId(slot.id)}
                          className="accent-indigo-600"
                        />
                        <div>
                          <p className="font-semibold text-slate-800 dark:text-slate-200">
                            {formatDateTime(slot.startTime)}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            {formatRelativeDiff(slot.startTime, serverNow)}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                          slot.isPast
                            ? "bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
                            : slot.isBooked
                              ? "bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300"
                              : "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                        }`}
                      >
                        {slot.isPast
                          ? "Past"
                          : slot.isBooked
                            ? "Taken"
                            : "Open"}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="mt-5 flex items-center justify-end gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setSelectedOfferId(null)}
                className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!selectedSlotId || busyAction === "book"}
                onClick={handleConfirmBooking}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <CheckCircle2 className="h-4 w-4" />
                {busyAction === "book"
                  ? "Booking..."
                  : `Confirm Booking (${activeOffer.creditCost} cr)`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
