"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Award,
  BadgeCheck,
  CalendarClock,
  CheckCircle2,
  Coins,
  Filter,
  Flame,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  UserCheck,
  Video,
  X,
} from "lucide-react";
import { MemberAvatar } from "./MemberAvatar";
import {
  formatDateTime,
  formatDayHeader,
  formatRelativeDiff,
  formatShortTime,
} from "@/lib/format";
import type {
  LeaderboardEntry,
  LearnerSession,
  MemberSummary,
  OfferWithSlots,
  SkillLevel,
  SlotInfo,
} from "@/lib/types";

interface MarketplaceViewProps {
  offers: OfferWithSlots[];
  members: MemberSummary[];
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
    "bg-emerald-50 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-950/70 dark:text-emerald-300 dark:ring-emerald-400/25",
  Intermediate:
    "bg-sky-50 text-sky-700 ring-sky-600/20 dark:bg-sky-950/70 dark:text-sky-300 dark:ring-sky-400/25",
  Advanced:
    "bg-fuchsia-50 text-fuchsia-700 ring-fuchsia-600/20 dark:bg-fuchsia-950/70 dark:text-fuchsia-300 dark:ring-fuchsia-400/25",
};

const CATEGORY_THEMES: Record<
  string,
  { bar: string; badge: string; glow: string }
> = {
  Programming: {
    bar: "from-blue-600 via-indigo-500 to-cyan-500",
    badge:
      "bg-blue-50 text-blue-700 ring-blue-600/15 dark:bg-blue-950/60 dark:text-blue-300",
    glow: "hover:border-blue-400/70 dark:hover:border-blue-500/60",
  },
  Design: {
    bar: "from-rose-500 via-fuchsia-500 to-pink-500",
    badge:
      "bg-fuchsia-50 text-fuchsia-700 ring-fuchsia-600/15 dark:bg-fuchsia-950/60 dark:text-fuchsia-300",
    glow: "hover:border-fuchsia-400/70 dark:hover:border-fuchsia-500/60",
  },
  Music: {
    bar: "from-emerald-500 via-teal-500 to-cyan-500",
    badge:
      "bg-emerald-50 text-emerald-700 ring-emerald-600/15 dark:bg-emerald-950/60 dark:text-emerald-300",
    glow: "hover:border-emerald-400/70 dark:hover:border-emerald-500/60",
  },
  Languages: {
    bar: "from-violet-600 via-purple-500 to-indigo-500",
    badge:
      "bg-violet-50 text-violet-700 ring-violet-600/15 dark:bg-violet-950/60 dark:text-violet-300",
    glow: "hover:border-violet-400/70 dark:hover:border-violet-500/60",
  },
  Academics: {
    bar: "from-amber-500 via-orange-500 to-rose-500",
    badge:
      "bg-amber-50 text-amber-800 ring-amber-600/15 dark:bg-amber-950/60 dark:text-amber-300",
    glow: "hover:border-amber-400/70 dark:hover:border-amber-500/60",
  },
};

const SUBJECT_TILE_GRADIENTS: Record<string, string> = {
  Programming: "from-sky-500 to-blue-600",
  Design: "from-rose-500 to-pink-600",
  Music: "from-emerald-400 to-teal-600",
  Languages: "from-fuchsia-500 to-purple-600",
  Academics: "from-amber-400 to-orange-500",
};

function getCategoryTheme(category: string) {
  return (
    CATEGORY_THEMES[category] ?? {
      bar: "from-indigo-600 via-violet-500 to-fuchsia-500",
      badge:
        "bg-indigo-50 text-indigo-700 ring-indigo-600/15 dark:bg-indigo-950/60 dark:text-indigo-300",
      glow: "hover:border-indigo-400/70 dark:hover:border-indigo-500/60",
    }
  );
}

export function MarketplaceView({
  offers,
  members,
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

  const mentorBioMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const m of members) {
      map.set(m.id, m.tagline);
    }
    return map;
  }, [members]);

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

  // Group slots by day inside the Calendly-style modal
  const groupedModalSlots = useMemo(() => {
    if (!activeOffer) return [];
    const groups = new Map<string, { label: string; slots: SlotInfo[] }>();
    for (const slot of activeOffer.slots) {
      const dayKey = new Date(slot.startTime).toISOString().slice(0, 10);
      const bucket = groups.get(dayKey) ?? {
        label: formatDayHeader(slot.startTime),
        slots: [],
      };
      bucket.slots.push(slot);
      groups.set(dayKey, bucket);
    }
    return Array.from(groups.entries()).map(([key, val]) => ({
      key,
      ...val,
    }));
  }, [activeOffer]);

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
      {/* Byju's-style Colorful Subject Tiles ("Browse by Subject") */}
      <section
        aria-label="Browse by subject"
        className="animate-fade-up rounded-3xl border border-purple-100 bg-white p-5 shadow-[0_8px_24px_rgba(109,40,217,0.06)] dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="mb-3.5 flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
              Popular Skill Subjects
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Tap any subject tile to filter live peer offers
            </p>
          </div>
          {categoryFilter !== "ALL" && (
            <button
              type="button"
              onClick={() => setCategoryFilter("ALL")}
              className="text-xs font-bold text-purple-700 hover:underline dark:text-purple-400"
            >
              Show All Subjects
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {categories.map((cat) => {
            const isSelected = categoryFilter === cat;
            const grad =
              SUBJECT_TILE_GRADIENTS[cat] ?? "from-indigo-500 to-purple-600";
            return (
              <button
                key={cat}
                type="button"
                onClick={() =>
                  setCategoryFilter((prev) => (prev === cat ? "ALL" : cat))
                }
                className={`group relative overflow-hidden rounded-2xl bg-gradient-to-br ${grad} p-4 text-left text-white shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-md active:scale-95 ${
                  isSelected
                    ? "ring-4 ring-purple-500/40 ring-offset-2 dark:ring-offset-slate-950"
                    : ""
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold tracking-wide text-white/80 uppercase">
                    Subject
                  </span>
                  <span className="rounded-full bg-white/25 px-2 py-0.5 text-[11px] font-extrabold backdrop-blur-xs">
                    {categoryCounts[cat] ?? 0}
                  </span>
                </div>
                <p className="mt-3 text-sm font-extrabold tracking-tight">
                  {cat}
                </p>
                <p className="mt-0.5 text-[11px] text-white/85">
                  {isSelected ? "Filtered ✓" : "Explore offers →"}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Recommended for You */}
      {recommendedOffers.length > 0 && (
        <section
          aria-label="Recommended offers"
          className="animate-fade-up rounded-2xl border border-indigo-200/70 bg-gradient-to-r from-indigo-500/10 via-fuchsia-500/8 to-cyan-500/10 p-5 shadow-xs backdrop-blur-sm dark:border-indigo-800/40 dark:from-indigo-950/60 dark:via-fuchsia-950/40 dark:to-cyan-950/40"
        >
          <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-xl bg-gradient-to-br from-fuchsia-500 to-indigo-600 text-white shadow-xs">
                <Sparkles className="h-4 w-4" />
              </span>
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  Picked for {activeMember.name}
                </h2>
                <p className="text-[11px] text-slate-600 dark:text-slate-400">
                  Personalized from categories you have booked before
                </p>
              </div>
            </div>
          </div>

          <div className="grid gap-3.5 sm:grid-cols-3">
            {recommendedOffers.map((offer) => {
              const nextOpen = offer.slots.find((s) => !s.isBooked && !s.isPast);
              return (
                <div
                  key={offer.id}
                  className="group flex flex-col justify-between rounded-xl border border-white/90 bg-white/95 p-4 shadow-xs transition duration-200 hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-900/95"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-bold text-fuchsia-600 dark:text-fuchsia-400">
                        {offer.category} · {offer.level}
                      </span>
                      <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 font-bold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                        {offer.creditCost} cr
                      </span>
                    </div>
                    <p className="mt-2 font-bold text-slate-900 dark:text-slate-100">
                      {offer.title}
                    </p>
                    <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                      with <strong>{offer.mentorName}</strong>
                      {nextOpen
                        ? ` · Next ${formatRelativeDiff(nextOpen.startTime, serverNow)}`
                        : ""}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => openModalForOffer(offer)}
                    className="mt-3.5 inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-fuchsia-600 px-3 py-2 text-xs font-semibold text-white shadow-xs transition hover:brightness-110 active:scale-[0.98]"
                  >
                    Reserve 1-on-1 Slot
                    <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Search, Filters & Category Pills */}
      <section className="rounded-2xl border border-slate-200/90 bg-white/95 p-5 shadow-sm backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/95">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-base font-extrabold tracking-tight text-slate-900 dark:text-white">
              Explore Peer Mentoring Sessions
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Live 1-on-1 sessions over the next 7 days. Every credit stays
              locked until completion.
            </p>
          </div>
          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
            Showing <strong>{filteredOffers.length}</strong> of{" "}
            <strong>{offers.length}</strong> offers
          </span>
        </div>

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
                placeholder="Try React, Figma, Guitar, Meera..."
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

        {/* Interactive Category & Quick Filter Chips */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3.5 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setCategoryFilter("ALL")}
              className={`rounded-full px-3 py-1 text-xs font-semibold transition active:scale-95 ${
                categoryFilter === "ALL"
                  ? "bg-slate-900 text-white shadow-xs dark:bg-white dark:text-slate-900"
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
                    ? "bg-gradient-to-r from-indigo-600 to-fuchsia-600 text-white shadow-xs"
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
              Within Budget ({activeMember.balance} cr)
            </button>
          </div>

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
              className="text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
            >
              Clear filters
            </button>
          )}
        </div>
      </section>

      {/* Main Offer Grid + Sidebar */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-9">
          {filteredOffers.length === 0 ? (
            <div className="animate-fade-up rounded-2xl border border-dashed border-slate-300 bg-white/95 p-12 text-center dark:border-slate-700 dark:bg-slate-900/95">
              <p className="text-base font-bold text-slate-800 dark:text-slate-200">
                No sessions match your current filters
              </p>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                Try clearing search or toggling off the budget / open-slots
                filters.
              </p>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {filteredOffers.map((offer, index) => {
                const isOwnOffer = offer.mentorId === activeMember.id;
                const fullyBooked = offer.isFullyBooked;
                const theme = getCategoryTheme(offer.category);
                const overBudget = offer.creditCost > activeMember.balance;
                const nextOpenSlot = offer.slots.find(
                  (s) => !s.isBooked && !s.isPast
                );
                const mentorTagline =
                  mentorBioMap.get(offer.mentorId) ?? "Verified peer mentor";

                return (
                  <article
                    key={offer.id}
                    style={{ animationDelay: `${Math.min(index * 30, 300)}ms` }}
                    className={`animate-fade-up group relative flex flex-col justify-between overflow-hidden rounded-2xl border bg-white shadow-xs transition duration-200 dark:bg-slate-900 ${
                      fullyBooked
                        ? "border-slate-200 opacity-85 dark:border-slate-800"
                        : `border-slate-200/90 hover:-translate-y-1 hover:shadow-xl dark:border-slate-800 ${theme.glow}`
                    }`}
                  >
                    <div
                      className={`h-1.5 w-full bg-gradient-to-r ${
                        fullyBooked
                          ? "from-slate-300 to-slate-400 dark:from-slate-700 dark:to-slate-600"
                          : theme.bar
                      }`}
                    />

                    <div className="flex flex-1 flex-col justify-between p-4.5">
                      <div>
                        {/* Category, Level & Next Slot Tag */}
                        <div className="flex flex-wrap items-center justify-between gap-1.5">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ring-1 ${theme.badge}`}
                          >
                            {offer.category}
                          </span>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ${LEVEL_STYLES[offer.level]}`}
                          >
                            {offer.level}
                          </span>
                        </div>

                        {/* Title & Description */}
                        <h3 className="mt-3 text-[15px] leading-snug font-extrabold text-slate-900 transition-colors group-hover:text-indigo-600 dark:text-slate-100 dark:group-hover:text-indigo-400">
                          {offer.title}
                        </h3>
                        {offer.description && (
                          <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                            {offer.description}
                          </p>
                        )}

                        {/* Human Mentor Profile Strip */}
                        <div className="mt-3.5 flex items-center gap-2.5 rounded-xl bg-slate-50/90 p-2.5 dark:bg-slate-950/60">
                          <div className="relative shrink-0">
                            <MemberAvatar
                              memberId={offer.mentorId}
                              name={offer.mentorName}
                              color={offer.mentorAvatarColor}
                              size="md"
                            />
                            <BadgeCheck className="absolute -right-0.5 -bottom-0.5 h-3.5 w-3.5 fill-indigo-600 text-white" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <p className="truncate text-xs font-bold text-slate-800 dark:text-slate-200">
                                {offer.mentorName}
                              </p>
                              {isOwnOffer && (
                                <span className="inline-flex shrink-0 items-center gap-0.5 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800 dark:bg-amber-950/70 dark:text-amber-300">
                                  <UserCheck className="h-2.5 w-2.5" />
                                  You
                                </span>
                              )}
                            </div>
                            <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                              {mentorTagline}
                            </p>
                          </div>
                        </div>

                        {/* Metadata Grid */}
                        <dl className="mt-3 grid grid-cols-3 divide-x divide-slate-200/80 rounded-xl border border-slate-100 bg-white py-2 text-center dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-950/40">
                          <div className="px-1">
                            <dt className="text-[10px] font-medium text-slate-400 uppercase">
                              Live 1:1
                            </dt>
                            <dd className="mt-0.5 flex items-center justify-center gap-1 text-xs font-bold text-slate-800 dark:text-slate-200">
                              <Video className="h-3 w-3 text-sky-500" />
                              {offer.durationMinutes}m
                            </dd>
                          </div>
                          <div className="px-1">
                            <dt className="text-[10px] font-medium text-slate-400 uppercase">
                              Cost
                            </dt>
                            <dd
                              className={`mt-0.5 flex items-center justify-center gap-1 text-xs font-extrabold ${
                                overBudget && !isOwnOffer
                                  ? "text-rose-600 dark:text-rose-400"
                                  : "text-indigo-600 dark:text-indigo-400"
                              }`}
                            >
                              <Coins className="h-3 w-3" />
                              {offer.creditCost} cr
                            </dd>
                          </div>
                          <div className="px-1">
                            <dt className="text-[10px] font-medium text-slate-400 uppercase">
                              Rating
                            </dt>
                            <dd className="mt-0.5 flex items-center justify-center gap-0.5 text-xs font-bold text-amber-600 dark:text-amber-400">
                              <Star className="h-3 w-3 fill-current" />
                              {offer.averageRating !== null
                                ? `${offer.averageRating.toFixed(1)} (${offer.ratingCount})`
                                : "New"}
                            </dd>
                          </div>
                        </dl>
                      </div>

                      {/* Footer: Availability + CTA */}
                      <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                        {fullyBooked ? (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-100 px-2.5 py-1 text-[11px] font-bold text-rose-700 dark:bg-rose-950/70 dark:text-rose-300">
                            <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
                            Fully Booked
                          </span>
                        ) : (
                          <div className="min-w-0">
                            <p className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-400">
                              <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
                              {offer.openSlotsCount} open slot
                              {offer.openSlotsCount === 1 ? "" : "s"}
                            </p>
                            {nextOpenSlot && (
                              <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                                Next:{" "}
                                {formatRelativeDiff(
                                  nextOpenSlot.startTime,
                                  serverNow
                                )}
                              </p>
                            )}
                          </div>
                        )}

                        {fullyBooked ? (
                          <button
                            type="button"
                            disabled
                            className="cursor-not-allowed rounded-xl bg-slate-200 px-3 py-2 text-xs font-bold text-slate-500 dark:bg-slate-800 dark:text-slate-500"
                          >
                            Fully Booked
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => openModalForOffer(offer)}
                            className={`inline-flex shrink-0 items-center gap-1 rounded-xl px-3.5 py-2 text-xs font-bold transition active:scale-95 ${
                              isOwnOffer
                                ? "border border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-300"
                                : "bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-xs hover:brightness-110"
                            }`}
                          >
                            {isOwnOffer ? "Your Offer" : "Book Session"}
                            <ArrowRight className="h-3.5 w-3.5" />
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

        {/* Right Column: Byju's-style Leaderboard & Fair-Credit Rules */}
        <aside className="space-y-4 lg:col-span-3">
          <div className="rounded-3xl border border-purple-100 bg-white p-4 shadow-[0_8px_24px_rgba(109,40,217,0.06)] dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 text-white shadow-xs">
                <Award className="h-4 w-4" />
              </span>
              <div>
                <h2 className="text-sm font-extrabold text-slate-900 dark:text-slate-100">
                  Mentor Leaderboard
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Ranked by completed sessions
                </p>
              </div>
            </div>

            {/* Byju's-style Cyan Rank Summary Card */}
            <div className="mt-3 grid grid-cols-3 gap-1.5 rounded-2xl bg-gradient-to-r from-sky-50 to-cyan-50 p-2.5 text-center dark:from-sky-950/50 dark:to-cyan-950/40">
              <div>
                <p className="text-[9px] font-bold tracking-wide text-sky-700 uppercase dark:text-sky-300">
                  Your Rank
                </p>
                <p className="text-sm font-extrabold text-slate-900 dark:text-white">
                  #
                  {Math.max(
                    1,
                    leaderboard.findIndex(
                      (e) => e.mentorId === activeMember.id
                    ) + 1
                  )}
                </p>
              </div>
              <div>
                <p className="text-[9px] font-bold tracking-wide text-sky-700 uppercase dark:text-sky-300">
                  Balance
                </p>
                <p className="text-sm font-extrabold text-purple-700 dark:text-purple-400">
                  {activeMember.balance} cr
                </p>
              </div>
              <div>
                <p className="text-[9px] font-bold tracking-wide text-sky-700 uppercase dark:text-sky-300">
                  Taught
                </p>
                <p className="text-sm font-extrabold text-emerald-600 dark:text-emerald-400">
                  {activeMember.completedTaughtCount}
                </p>
              </div>
            </div>
            <ol className="mt-3.5 space-y-2">
              {leaderboard.map((entry, idx) => (
                <li
                  key={entry.mentorId}
                  className={`flex items-center justify-between rounded-xl px-3 py-2 transition hover:scale-[1.01] ${
                    idx === 0
                      ? "border border-amber-200 bg-gradient-to-r from-amber-50 to-orange-50/70 dark:border-amber-800/50 dark:from-amber-950/40 dark:to-orange-950/20"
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
                    <MemberAvatar
                      memberId={entry.mentorId}
                      name={entry.mentorName}
                      color={entry.avatarColor}
                      size="sm"
                    />
                    <div>
                      <p className="text-xs font-bold text-slate-800 dark:text-slate-200">
                        {entry.mentorName}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {entry.averageRating !== null
                          ? `★ ${entry.averageRating.toFixed(1)}`
                          : "New"}{" "}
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

          {/* How Time Credits Work Card */}
          <div className="rounded-2xl border border-slate-200/90 bg-white/95 p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900/95">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              <h2 className="text-xs font-extrabold tracking-wide text-slate-800 uppercase dark:text-slate-200">
                Fair-Credit Rules
              </h2>
            </div>
            <ul className="mt-3 space-y-2.5 text-xs text-slate-600 dark:text-slate-400">
              <li className="flex gap-2">
                <span className="font-extrabold text-indigo-600 dark:text-indigo-400">
                  1.
                </span>
                <span>
                  Every member begins with <strong>10 credits</strong> and can
                  hold up to <strong>3 active bookings</strong>.
                </span>
              </li>
              <li className="flex gap-2">
                <span className="font-extrabold text-indigo-600 dark:text-indigo-400">
                  2.
                </span>
                <span>
                  Cancel <strong>2+ hours</strong> ahead for a{" "}
                  <strong>100% refund</strong>, or <strong>50%</strong>{" "}
                  (rounded down) under 2 hours.
                </span>
              </li>
              <li className="flex gap-2">
                <span className="font-extrabold text-indigo-600 dark:text-indigo-400">
                  3.
                </span>
                <span>
                  Mentors receive credits only after the session starts and is
                  marked <strong>Completed</strong>.
                </span>
              </li>
            </ul>
          </div>
        </aside>
      </div>

      {/* Calendly-Style Interactive Slot Selection Modal */}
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
                    {activeOffer.durationMinutes} min 1-on-1
                  </p>
                  <h3
                    id="booking-modal-title"
                    className="mt-1 text-lg font-extrabold text-slate-900 dark:text-slate-100"
                  >
                    {activeOffer.title}
                  </h3>
                  <div className="mt-1.5 flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
                    <span
                      className="inline-flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold text-white"
                      style={{ backgroundColor: activeOffer.mentorAvatarColor }}
                    >
                      {activeOffer.mentorName.charAt(0)}
                    </span>
                    <span>
                      with <strong>{activeOffer.mentorName}</strong>
                    </span>
                  </div>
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

              {/* Balance Impact Preview */}
              <div className="mt-4 flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs dark:border-slate-800 dark:bg-slate-950/60">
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
                      Short by {activeOffer.creditCost - activeMember.balance}{" "}
                      cr
                    </strong>
                  )}
                </div>
              </div>

              {activeOffer.mentorId === activeMember.id && (
                <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs font-medium text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-300">
                  This is your own skill offer. Clicking Confirm will verify
                  the server-side self-booking block.
                </div>
              )}

              {/* Day-grouped slot list */}
              <div className="mt-4">
                <p className="mb-2 flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-300">
                  <CalendarClock className="h-4 w-4 text-indigo-500" />
                  Choose an available time slot (next 7 days)
                </p>
                <div className="max-h-64 space-y-3 overflow-y-auto pr-1">
                  {groupedModalSlots.map((group) => (
                    <div key={group.key}>
                      <p className="mb-1.5 text-[11px] font-bold tracking-wide text-slate-500 uppercase dark:text-slate-400">
                        {group.label}
                      </p>
                      <div className="space-y-1.5">
                        {group.slots.map((slot) => {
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
                                  ? "border-indigo-500 bg-indigo-50/80 ring-2 ring-indigo-500/25 dark:border-indigo-400 dark:bg-indigo-950/50"
                                  : unavailable
                                    ? "border-slate-200 bg-slate-50 text-slate-500 dark:border-slate-800 dark:bg-slate-950/40 dark:text-slate-500"
                                    : "border-slate-200 hover:border-indigo-300 hover:bg-slate-50/70 dark:border-slate-800 dark:hover:border-indigo-700"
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
                                  <p className="font-bold text-slate-800 dark:text-slate-200">
                                    {formatShortTime(slot.startTime)} –{" "}
                                    {formatShortTime(slot.endTime)}
                                  </p>
                                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                                    <span>
                                      {formatRelativeDiff(
                                        slot.startTime,
                                        serverNow
                                      )}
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
                  ))}
                </div>
              </div>

              <div className="mt-5 flex items-center justify-between gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  {activeOffer.slots.find((s) => s.id === selectedSlotId)
                    ? formatDateTime(
                        activeOffer.slots.find((s) => s.id === selectedSlotId)!
                          .startTime
                      )
                    : ""}
                </span>
                <div className="flex items-center gap-2">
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
                    className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-fuchsia-600 px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:brightness-110 active:scale-95 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    {busyAction === "book"
                      ? "Booking..."
                      : `Confirm (${activeOffer.creditCost} cr)`}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
