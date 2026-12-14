"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Award,
  CalendarClock,
  CheckCircle2,
  Clock,
  Coins,
  Filter,
  Flame,
  Search,
  Sparkles,
  Star,
  UserCheck,
  X,
} from "lucide-react";
import { formatDateTime, formatRelativeDiff } from "@/lib/format";
import type {
  LeaderboardEntry,
  LearnerSession,
  MemberSummary,
  OfferWithSlots,
  SkillLevel,
} from "@/lib/types";

interface MarketplaceViewProps {
  offers: OfferWithSlots[];
  categories: string[];
  activeMember: MemberSummary;
  mySessions: LearnerSession[];
  serverNow: string;
  recommendedOfferIds: string[];
  leaderboard: LeaderboardEntry[];
  busyAction: string | null;
  onBookSlot: (slotId: string) => Promise<boolean>;
}

type SortOption = "rating-desc" | "cost-asc" | "cost-desc" | "slots-desc";

const LEVEL_STYLES: Record<SkillLevel, string> = {
  Beginner:
    "bg-emerald-100/90 text-emerald-800 ring-emerald-500/30 dark:bg-emerald-950/70 dark:text-emerald-300 dark:ring-emerald-400/30",
  Intermediate:
    "bg-sky-100/90 text-sky-800 ring-sky-500/30 dark:bg-sky-950/70 dark:text-sky-300 dark:ring-sky-400/30",
  Advanced:
    "bg-fuchsia-100/90 text-fuchsia-800 ring-fuchsia-500/30 dark:bg-fuchsia-950/70 dark:text-fuchsia-300 dark:ring-fuchsia-400/30",
};

const CATEGORY_THEMES: Record<
  string,
  { bar: string; badge: string; glow: string }
> = {
  Programming: {
    bar: "from-blue-500 via-indigo-500 to-cyan-500",
    badge:
      "bg-blue-50 text-blue-700 ring-blue-500/20 dark:bg-blue-950/60 dark:text-blue-300",
    glow: "hover:border-blue-400/70 dark:hover:border-blue-500/60",
  },
  Design: {
    bar: "from-pink-500 via-fuchsia-500 to-rose-500",
    badge:
      "bg-fuchsia-50 text-fuchsia-700 ring-fuchsia-500/20 dark:bg-fuchsia-950/60 dark:text-fuchsia-300",
    glow: "hover:border-fuchsia-400/70 dark:hover:border-fuchsia-500/60",
  },
  Music: {
    bar: "from-emerald-500 via-teal-500 to-cyan-500",
    badge:
      "bg-emerald-50 text-emerald-700 ring-emerald-500/20 dark:bg-emerald-950/60 dark:text-emerald-300",
    glow: "hover:border-emerald-400/70 dark:hover:border-emerald-500/60",
  },
  Languages: {
    bar: "from-violet-500 via-purple-500 to-indigo-500",
    badge:
      "bg-violet-50 text-violet-700 ring-violet-500/20 dark:bg-violet-950/60 dark:text-violet-300",
    glow: "hover:border-violet-400/70 dark:hover:border-violet-500/60",
  },
  Academics: {
    bar: "from-amber-500 via-orange-500 to-rose-500",
    badge:
      "bg-amber-50 text-amber-800 ring-amber-500/20 dark:bg-amber-950/60 dark:text-amber-300",
    glow: "hover:border-amber-400/70 dark:hover:border-amber-500/60",
  },
};

function getCategoryTheme(category: string) {
  return (
    CATEGORY_THEMES[category] ?? {
      bar: "from-indigo-500 via-purple-500 to-pink-500",
      badge:
        "bg-indigo-50 text-indigo-700 ring-indigo-500/20 dark:bg-indigo-950/60 dark:text-indigo-300",
      glow: "hover:border-indigo-400/70 dark:hover:border-indigo-500/60",
    }
  );
}

export function MarketplaceView({
  offers,
  categories,
  activeMember,
  mySessions,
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
  const [openOnly, setOpenOnly] = useState(false);
  const [withinBudget, setWithinBudget] = useState(false);
  const [selectedOfferId, setSelectedOfferId] = useState<string | null>(null);
  const [selectedSlotId, setSelectedSlotId] = useState<string>("");

  const recommendedOffers = useMemo(() => {
    const idSet = new Set(recommendedOfferIds);
    return offers.filter((o) => idSet.has(o.id));
  }, [offers, recommendedOfferIds]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const o of offers) {
      counts[o.category] = (counts[o.category] ?? 0) + 1;
    }
    return counts;
  }, [offers]);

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
      if (openOnly && offer.isFullyBooked) {
        return false;
      }
      if (withinBudget && offer.creditCost > activeMember.balance) {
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
  }, [
    offers,
    search,
    categoryFilter,
    levelFilter,
    openOnly,
    withinBudget,
    activeMember.balance,
    sortBy,
  ]);

  const activeOffer = useMemo(
    () => offers.find((o) => o.id === selectedOfferId) ?? null,
    [offers, selectedOfferId]
  );

  const activeBookedIntervals = useMemo(
    () =>
      mySessions
        .filter((s) => s.status === "Booked")
        .map((s) => ({
          id: s.id,
          title: s.skillTitle,
          startMs: new Date(s.startTime).getTime(),
          endMs: new Date(s.endTime).getTime(),
        })),
    [mySessions]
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
      {/* Recommended for You */}
      {recommendedOffers.length > 0 && (
        <section
          aria-label="Recommended offers"
          className="animate-fade-up rounded-2xl border border-fuchsia-200/80 bg-gradient-to-r from-indigo-500/10 via-fuchsia-500/10 to-cyan-500/10 p-4 shadow-sm backdrop-blur-sm dark:border-fuchsia-800/40 dark:from-indigo-950/60 dark:via-fuchsia-950/40 dark:to-cyan-950/40"
        >
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-gradient-to-br from-fuchsia-500 to-indigo-600 text-white shadow-xs">
              <Sparkles className="h-3.5 w-3.5" />
            </span>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Recommended for {activeMember.name}
            </h2>
            <span className="rounded-full bg-white/80 px-2.5 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-slate-900/80 dark:text-slate-300">
              Matched to your past booking categories
            </span>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            {recommendedOffers.map((offer) => (
              <div
                key={offer.id}
                className="group flex flex-col justify-between rounded-xl border border-white/80 bg-white/90 p-3.5 shadow-xs transition duration-200 hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-900/90"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-fuchsia-600 dark:text-fuchsia-400">
                      {offer.category}
                    </span>
                    <span className="rounded-full bg-indigo-50 px-2 py-0.5 font-bold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                      {offer.creditCost} cr
                    </span>
                  </div>
                  <p className="mt-1.5 font-bold text-slate-900 dark:text-slate-100">
                    {offer.title}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                    with {offer.mentorName} · {offer.openSlotsCount} open slot
                    {offer.openSlotsCount === 1 ? "" : "s"}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => openModalForOffer(offer)}
                  className="mt-3 inline-flex items-center justify-center gap-1 rounded-xl bg-gradient-to-r from-indigo-600 to-fuchsia-600 px-3 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:brightness-110 active:scale-[0.98]"
                >
                  Pick a Slot
                  <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Search, Filters & Interactive Chips Bar */}
      <section className="rounded-2xl border border-slate-200/90 bg-white/90 p-4 shadow-sm backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/90">
        <div className="grid gap-3 md:grid-cols-12">
          <div className="md:col-span-5">
            <label
              htmlFor="market-search"
              className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400"
            >
              Search by skill or mentor
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-indigo-500" />
              <input
                id="market-search"
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="e.g. React, Guitar, Meera..."
                className="w-full rounded-xl border border-slate-300 bg-white py-2 pr-3 pl-9 text-sm text-slate-900 transition placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="md:col-span-3">
            <label
              htmlFor="market-category"
              className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400"
            >
              Category
            </label>
            <div className="relative">
              <Filter className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-fuchsia-500" />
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
              className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400"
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
              className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400"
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

        {/* Interactive Quick Filter Chips */}
        <div className="mt-3.5 flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-3 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setCategoryFilter("ALL")}
            className={`rounded-full px-3 py-1 text-xs font-semibold transition active:scale-95 ${
              categoryFilter === "ALL"
                ? "bg-gradient-to-r from-indigo-600 to-fuchsia-600 text-white shadow-xs"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
            }`}
          >
            All ({offers.length})
          </button>
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() =>
                setCategoryFilter((prev) => (prev === cat ? "ALL" : cat))
              }
              className={`rounded-full px-3 py-1 text-xs font-semibold transition active:scale-95 ${
                categoryFilter === cat
                  ? "bg-gradient-to-r from-indigo-600 to-cyan-600 text-white shadow-xs"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
              }`}
            >
              {cat} ({categoryCounts[cat] ?? 0})
            </button>
          ))}

          <div className="mx-1 hidden h-4 w-px bg-slate-200 sm:block dark:bg-slate-700" />

          <button
            type="button"
            onClick={() => setOpenOnly((v) => !v)}
            className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold transition active:scale-95 ${
              openOnly
                ? "bg-emerald-600 text-white shadow-xs"
                : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300"
            }`}
          >
            <Flame className="h-3 w-3" />
            Open Slots Only
          </button>

          <button
            type="button"
            onClick={() => setWithinBudget((v) => !v)}
            className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold transition active:scale-95 ${
              withinBudget
                ? "bg-amber-500 text-white shadow-xs"
                : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300"
            }`}
          >
            <Coins className="h-3 w-3" />
            Within My Budget ({activeMember.balance} cr)
          </button>
        </div>

        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
          <span>
            Showing <strong>{filteredOffers.length}</strong> of{" "}
            <strong>{offers.length}</strong> skill offers
          </span>
          {(search ||
            categoryFilter !== "ALL" ||
            levelFilter !== "ALL" ||
            openOnly ||
            withinBudget) && (
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setCategoryFilter("ALL");
                setLevelFilter("ALL");
                setOpenOnly(false);
                setWithinBudget(false);
              }}
              className="font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
            >
              Reset all filters
            </button>
          )}
        </div>
      </section>

      {/* Main Content Grid + Mentor Leaderboard */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-9">
          {filteredOffers.length === 0 ? (
            <div className="animate-fade-up rounded-2xl border border-dashed border-slate-300 bg-white/90 p-10 text-center dark:border-slate-700 dark:bg-slate-900/90">
              <p className="text-base font-bold text-slate-800 dark:text-slate-200">
                No skill offers match your filters
              </p>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                Try clearing the search query or toggling off budget/open filters.
              </p>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {filteredOffers.map((offer, index) => {
                const isOwnOffer = offer.mentorId === activeMember.id;
                const fullyBooked = offer.isFullyBooked;
                const theme = getCategoryTheme(offer.category);
                const overBudget = offer.creditCost > activeMember.balance;

                return (
                  <article
                    key={offer.id}
                    style={{ animationDelay: `${Math.min(index * 35, 350)}ms` }}
                    className={`animate-fade-up group relative flex flex-col justify-between overflow-hidden rounded-2xl border bg-white/95 shadow-xs transition duration-200 dark:bg-slate-900/95 ${
                      fullyBooked
                        ? "border-slate-200 opacity-85 dark:border-slate-800"
                        : `border-slate-200/90 hover:-translate-y-1 hover:shadow-lg dark:border-slate-800 ${theme.glow}`
                    }`}
                  >
                    {/* Top colorful gradient accent */}
                    <div
                      className={`h-1.5 w-full bg-gradient-to-r ${
                        fullyBooked
                          ? "from-slate-300 to-slate-400 dark:from-slate-700 dark:to-slate-600"
                          : theme.bar
                      }`}
                    />

                    <div className="flex flex-1 flex-col justify-between p-4">
                      <div>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ${theme.badge}`}
                          >
                            {offer.category}
                          </span>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ${LEVEL_STYLES[offer.level]}`}
                          >
                            {offer.level}
                          </span>
                        </div>

                        <h3 className="mt-3 text-base font-bold text-slate-900 transition-colors group-hover:text-indigo-600 dark:text-slate-100 dark:group-hover:text-indigo-400">
                          {offer.title}
                        </h3>
                        {offer.description && (
                          <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                            {offer.description}
                          </p>
                        )}

                        <div className="mt-3 flex flex-wrap items-center gap-2">
                          <span
                            className="inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold text-white shadow-xs"
                            style={{ backgroundColor: offer.mentorAvatarColor }}
                          >
                            {offer.mentorName.charAt(0)}
                          </span>
                          <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                            {offer.mentorName}
                          </span>
                          {isOwnOffer && (
                            <span className="inline-flex items-center gap-1 rounded-md bg-amber-100 px-1.5 py-0.5 text-[11px] font-semibold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                              <UserCheck className="h-3 w-3" />
                              Your Offer
                            </span>
                          )}
                        </div>

                        <dl className="mt-4 grid grid-cols-3 gap-2 rounded-xl bg-slate-50/90 p-2.5 text-center dark:bg-slate-950/70">
                          <div>
                            <dt className="text-[11px] text-slate-500 dark:text-slate-400">
                              Duration
                            </dt>
                            <dd className="mt-0.5 flex items-center justify-center gap-1 text-xs font-semibold text-slate-800 dark:text-slate-200">
                              <Clock className="h-3.5 w-3.5 text-sky-500" />
                              {offer.durationMinutes}m
                            </dd>
                          </div>
                          <div>
                            <dt className="text-[11px] text-slate-500 dark:text-slate-400">
                              Cost
                            </dt>
                            <dd
                              className={`mt-0.5 flex items-center justify-center gap-1 text-xs font-bold ${
                                overBudget && !isOwnOffer
                                  ? "text-rose-600 dark:text-rose-400"
                                  : "text-indigo-600 dark:text-indigo-400"
                              }`}
                            >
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
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-100 px-2.5 py-1 text-xs font-bold text-rose-700 dark:bg-rose-950/70 dark:text-rose-300">
                            <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
                            Fully Booked
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                            <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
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
                            className={`inline-flex items-center gap-1 rounded-xl px-3.5 py-1.5 text-xs font-semibold transition active:scale-95 ${
                              isOwnOffer
                                ? "border border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-300"
                                : "bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-xs hover:brightness-110"
                            }`}
                          >
                            {isOwnOffer ? "Inspect Slots" : "Book Slot"}
                            <ArrowRight className="h-3 w-3" />
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>

        {/* Top Mentors Leaderboard */}
        <aside className="lg:col-span-3">
          <div className="sticky top-32 rounded-2xl border border-slate-200/90 bg-white/95 p-4 shadow-sm backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/95">
            <div className="flex items-center gap-2">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 text-white shadow-xs">
                <Award className="h-4 w-4" />
              </span>
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Top Mentors
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Ranked by completed sessions
                </p>
              </div>
            </div>
            <ol className="mt-3.5 space-y-2.5">
              {leaderboard.map((entry, idx) => (
                <li
                  key={entry.mentorId}
                  className={`flex items-center justify-between rounded-xl px-3 py-2 transition hover:scale-[1.01] ${
                    idx === 0
                      ? "border border-amber-200 bg-gradient-to-r from-amber-50 to-orange-50/60 dark:border-amber-800/50 dark:from-amber-950/40 dark:to-orange-950/20"
                      : "bg-slate-50 dark:bg-slate-950/60"
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className={`w-4 text-xs font-extrabold ${
                        idx === 0
                          ? "text-amber-600 dark:text-amber-400"
                          : "text-slate-400"
                      }`}
                    >
                      #{idx + 1}
                    </span>
                    <span
                      className="inline-flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold text-white shadow-xs"
                      style={{ backgroundColor: entry.avatarColor }}
                    >
                      {entry.mentorName.charAt(0)}
                    </span>
                    <div>
                      <p className="text-xs font-bold text-slate-800 dark:text-slate-200">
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
                  <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-xs font-extrabold text-indigo-700 dark:bg-indigo-950/80 dark:text-indigo-300">
                    {entry.completedSessions}
                  </span>
                </li>
              ))}
            </ol>
          </div>
        </aside>
      </div>

      {/* Interactive Slot Selection & Booking Modal */}
      {activeOffer && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="booking-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-sm"
        >
          <div className="animate-pop-in w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900">
            <div
              className={`h-2 w-full bg-gradient-to-r ${getCategoryTheme(activeOffer.category).bar}`}
            />
            <div className="p-5">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-bold tracking-wide text-indigo-600 uppercase dark:text-indigo-400">
                    {activeOffer.category} · {activeOffer.level} ·{" "}
                    {activeOffer.durationMinutes} min
                  </p>
                  <h3
                    id="booking-modal-title"
                    className="mt-1 text-lg font-extrabold text-slate-900 dark:text-slate-100"
                  >
                    {activeOffer.title}
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                    Mentor: <strong>{activeOffer.mentorName}</strong>
                  </p>
                </div>
                <button
                  type="button"
                  aria-label="Close booking dialog"
                  onClick={() => setSelectedOfferId(null)}
                  className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* Interactive Credit Impact Preview */}
              <div className="mt-3.5 flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs dark:border-slate-800 dark:bg-slate-950/60">
                <div>
                  <span className="text-slate-500 dark:text-slate-400">
                    Your balance:{" "}
                  </span>
                  <strong className="text-slate-900 dark:text-white">
                    {activeMember.balance} cr
                  </strong>
                </div>
                <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                <div>
                  <span className="text-slate-500 dark:text-slate-400">
                    After booking:{" "}
                  </span>
                  {activeMember.balance >= activeOffer.creditCost ? (
                    <strong className="text-emerald-600 dark:text-emerald-400">
                      {activeMember.balance - activeOffer.creditCost} cr (-
                      {activeOffer.creditCost})
                    </strong>
                  ) : (
                    <strong className="text-rose-600 dark:text-rose-400">
                      Short by{" "}
                      {activeOffer.creditCost - activeMember.balance} cr
                    </strong>
                  )}
                </div>
              </div>

              {activeOffer.mentorId === activeMember.id && (
                <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs font-medium text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-300">
                  This is your own skill offer. Clicking Confirm will
                  demonstrate the server-side self-booking block.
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
                    const sStart = new Date(slot.startTime).getTime();
                    const sEnd = new Date(slot.endTime).getTime();
                    const overlap = activeBookedIntervals.find(
                      (b) => b.startMs < sEnd && sStart < b.endMs
                    );

                    return (
                      <label
                        key={slot.id}
                        className={`flex cursor-pointer items-center justify-between rounded-xl border px-3 py-2.5 text-xs transition ${
                          isSelected
                            ? "border-indigo-500 bg-indigo-50/80 ring-2 ring-indigo-500/30 dark:border-indigo-400 dark:bg-indigo-950/50"
                            : unavailable
                              ? "border-slate-200 bg-slate-50 text-slate-500 dark:border-slate-800 dark:bg-slate-950/40 dark:text-slate-500"
                              : "border-slate-200 hover:border-indigo-300 hover:bg-slate-50/60 dark:border-slate-800 dark:hover:border-indigo-700"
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
                            <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                              <span>
                                {formatRelativeDiff(slot.startTime, serverNow)}
                              </span>
                              {overlap && (
                                <span className="inline-flex items-center gap-0.5 font-semibold text-amber-600 dark:text-amber-400">
                                  <AlertTriangle className="h-3 w-3" />
                                  Overlaps {overlap.id}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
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
                  className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={!selectedSlotId || busyAction === "book"}
                  onClick={handleConfirmBooking}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-fuchsia-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:brightness-110 active:scale-95 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  {busyAction === "book"
                    ? "Booking..."
                    : `Confirm Booking (${activeOffer.creditCost} cr)`}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
