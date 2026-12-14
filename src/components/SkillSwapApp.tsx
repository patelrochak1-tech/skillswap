"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  CalendarCheck2,
  CheckCircle2,
  Coins,
  GraduationCap,
  Moon,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Store,
  Sun,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { MarketplaceView } from "./MarketplaceView";
import { MemberAvatar } from "./MemberAvatar";
import { MentorDeskView } from "./MentorDeskView";
import { MySessionsView } from "./MySessionsView";
import { SkillSwapLogo } from "./SkillSwapLogo";
import { WalletView } from "./WalletView";
import type { AppStatePayload, SkillLevel } from "@/lib/types";

type ActiveTab = "marketplace" | "wallet" | "sessions" | "mentor";

interface BannerMessage {
  kind: "success" | "error";
  text: string;
}

const CONFETTI_COLORS = [
  "#6366F1",
  "#EC4899",
  "#10B981",
  "#F59E0B",
  "#06B6D4",
  "#8B5CF6",
];

const CONFETTI_PARTICLES = Array.from({ length: 14 }, (_, i) => {
  const angle = (i / 14) * Math.PI * 2;
  const dist = 48 + (i % 3) * 22;
  return {
    id: i,
    tx: `${Math.round(Math.cos(angle) * dist)}px`,
    ty: `${Math.round(Math.sin(angle) * dist)}px`,
    color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
  };
});

export function SkillSwapApp() {
  const [state, setState] = useState<AppStatePayload | null>(null);
  const [memberId, setMemberId] = useState<string>("aarav");
  const [activeTab, setActiveTab] = useState<ActiveTab>("marketplace");
  const [loading, setLoading] = useState<boolean>(true);
  const [dbError, setDbError] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [banner, setBanner] = useState<BannerMessage | null>(null);
  const [darkMode, setDarkMode] = useState<boolean>(false);
  const [balanceFlashKey, setBalanceFlashKey] = useState<number>(0);
  const [burstKey, setBurstKey] = useState<number>(0);
  const prevBalanceRef = useRef<number | null>(null);

  const applyStateUpdate = useCallback(
    (nextState: AppStatePayload, celebrate = false) => {
      if (
        prevBalanceRef.current !== null &&
        prevBalanceRef.current !== nextState.activeMember.balance
      ) {
        setBalanceFlashKey((k) => k + 1);
      }
      prevBalanceRef.current = nextState.activeMember.balance;
      if (celebrate) {
        setBurstKey((k) => k + 1);
      }
      setState(nextState);
    },
    []
  );

  const fetchState = useCallback(
    async (targetMemberId: string, showSpinner = true) => {
      if (showSpinner) setLoading(true);
      setDbError(null);
      try {
        const res = await fetch(
          `/api/state?memberId=${encodeURIComponent(targetMemberId)}`,
          { cache: "no-store" }
        );
        const data = await res.json();
        if (!res.ok) {
          if (data?.code === "DB_NOT_CONFIGURED") {
            setDbError(data.error);
          } else {
            setBanner({
              kind: "error",
              text: data?.error ?? "Failed to load SkillSwap data.",
            });
          }
          return;
        }
        applyStateUpdate(data as AppStatePayload);
      } catch {
        setBanner({
          kind: "error",
          text: "Network error while loading SkillSwap data.",
        });
      } finally {
        setLoading(false);
      }
    },
    [applyStateUpdate]
  );

  useEffect(() => {
    let active = true;
    const savedTheme = window.localStorage.getItem("skillswap_theme");
    const isDark = savedTheme === "dark";
    if (isDark) {
      document.documentElement.classList.add("dark");
    }
    const savedMember =
      window.localStorage.getItem("skillswap_member") ?? "aarav";

    async function loadInitial() {
      try {
        const res = await fetch(
          `/api/state?memberId=${encodeURIComponent(savedMember)}`,
          { cache: "no-store" }
        );
        const data = await res.json();
        if (!active) return;
        setDarkMode(isDark);
        setMemberId(savedMember);
        if (!res.ok) {
          if (data?.code === "DB_NOT_CONFIGURED") {
            setDbError(data.error);
          } else {
            setBanner({
              kind: "error",
              text: data?.error ?? "Failed to load SkillSwap data.",
            });
          }
          return;
        }
        applyStateUpdate(data as AppStatePayload);
      } catch {
        if (!active) return;
        setBanner({
          kind: "error",
          text: "Network error while loading SkillSwap data.",
        });
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadInitial();
    return () => {
      active = false;
    };
  }, [applyStateUpdate]);

  const toggleDarkMode = () => {
    setDarkMode((prev) => {
      const next = !prev;
      if (next) {
        document.documentElement.classList.add("dark");
        window.localStorage.setItem("skillswap_theme", "dark");
      } else {
        document.documentElement.classList.remove("dark");
        window.localStorage.setItem("skillswap_theme", "light");
      }
      return next;
    });
  };

  const handleMemberSwitch = async (nextMemberId: string) => {
    setMemberId(nextMemberId);
    window.localStorage.setItem("skillswap_member", nextMemberId);
    setBanner(null);
    await fetchState(nextMemberId, false);
  };

  const handleBookSlot = async (slotId: string): Promise<boolean> => {
    if (!state) return false;
    setBusyAction("book");
    setBanner(null);
    try {
      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          learnerId: state.activeMember.id,
          slotId,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBanner({
          kind: "error",
          text: data?.error ?? "Booking could not be completed.",
        });
        return false;
      }
      applyStateUpdate(data.state, true);
      setBanner({
        kind: "success",
        text: `Booked "${data.booking.offerTitle}"! Booking ID: ${data.booking.bookingId}. ${data.booking.creditsPaid} credits deducted (New balance: ${data.booking.newBalance} cr).`,
      });
      return true;
    } catch {
      setBanner({
        kind: "error",
        text: "Network error while booking session.",
      });
      return false;
    } finally {
      setBusyAction(null);
    }
  };

  const handleCancelBooking = async (bookingId: string) => {
    if (!state) return;
    setBusyAction(`cancel-${bookingId}`);
    setBanner(null);
    try {
      const res = await fetch(`/api/bookings/${bookingId}/cancel`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ memberId: state.activeMember.id }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBanner({
          kind: "error",
          text: data?.error ?? "Failed to cancel session.",
        });
        return;
      }
      applyStateUpdate(data.state);
      const c = data.cancellation;
      setBanner({
        kind: "success",
        text: `Cancelled ${c.bookingId}. ${
          c.fullRefund ? "Full refund (2h+ notice)" : "50% refund (<2h notice)"
        }: +${c.refundCredits} credit${c.refundCredits === 1 ? "" : "s"} returned. Slot reopened.`,
      });
    } catch {
      setBanner({
        kind: "error",
        text: "Network error while cancelling session.",
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleRateBooking = async (bookingId: string, rating: number) => {
    if (!state) return;
    setBusyAction(`rate-${bookingId}`);
    setBanner(null);
    try {
      const res = await fetch(`/api/bookings/${bookingId}/rate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          learnerId: state.activeMember.id,
          rating,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBanner({
          kind: "error",
          text: data?.error ?? "Failed to submit rating.",
        });
        return;
      }
      applyStateUpdate(data.state, true);
      setBanner({
        kind: "success",
        text: `Rated ${bookingId} (${data.ratingResult.rating}/5). Offer average rating is now ${data.ratingResult.averageRating.toFixed(1)}★.`,
      });
    } catch {
      setBanner({
        kind: "error",
        text: "Network error while saving rating.",
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleCompleteBooking = async (bookingId: string) => {
    if (!state) return;
    setBusyAction(`complete-${bookingId}`);
    setBanner(null);
    try {
      const res = await fetch(`/api/bookings/${bookingId}/complete`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mentorId: state.activeMember.id }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBanner({
          kind: "error",
          text: data?.error ?? "Failed to mark session completed.",
        });
        return;
      }
      applyStateUpdate(data.state, true);
      setBanner({
        kind: "success",
        text: `Session ${data.completion.bookingId} marked Completed! +${data.completion.creditsEarned} credits added to your wallet (Balance: ${data.completion.newMentorBalance} cr).`,
      });
    } catch {
      setBanner({
        kind: "error",
        text: "Network error while completing session.",
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleCreateOffer = async (payload: {
    title: string;
    description: string;
    category: string;
    level: SkillLevel;
    durationMinutes: 30 | 60;
    creditCost: number;
    slotStarts: string[];
  }): Promise<boolean> => {
    if (!state) return false;
    setBusyAction("create-offer");
    setBanner(null);
    try {
      const res = await fetch("/api/offers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mentorId: state.activeMember.id,
          ...payload,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBanner({
          kind: "error",
          text: data?.error ?? "Could not create skill offer.",
        });
        return false;
      }
      applyStateUpdate(data.state, true);
      setBanner({
        kind: "success",
        text: `Published "${payload.title}" with ${data.offer.slotCount} available time slot${data.offer.slotCount === 1 ? "" : "s"}.`,
      });
      return true;
    } catch {
      setBanner({
        kind: "error",
        text: "Network error while creating skill offer.",
      });
      return false;
    } finally {
      setBusyAction(null);
    }
  };

  const handleResetDemo = async () => {
    setBusyAction("reset");
    setBanner(null);
    try {
      const res = await fetch("/api/reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ memberId }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBanner({
          kind: "error",
          text: data?.error ?? "Failed to reset demo data.",
        });
        return;
      }
      applyStateUpdate(data.state);
      setBanner({
        kind: "success",
        text: "Demo data reset to starting state with fresh upcoming slots.",
      });
    } catch {
      setBanner({
        kind: "error",
        text: "Network error while resetting demo data.",
      });
    } finally {
      setBusyAction(null);
    }
  };

  const navItems: {
    id: ActiveTab;
    label: string;
    icon: typeof Store;
    badge?: number | string;
  }[] = [
    {
      id: "marketplace",
      label: "Marketplace",
      icon: Store,
      badge: state?.offers.length,
    },
    {
      id: "wallet",
      label: "Wallet",
      icon: Wallet,
      badge: state ? `${state.activeMember.balance} cr` : undefined,
    },
    {
      id: "sessions",
      label: "My Sessions",
      icon: CalendarCheck2,
      badge: state?.mySessions.length,
    },
    {
      id: "mentor",
      label: "Mentor Desk",
      icon: GraduationCap,
      badge: state?.mentorBookings.filter((b) => b.status === "Booked").length,
    },
  ];

  const readyToCompleteCount =
    state?.mentorBookings.filter((b) => b.canComplete).length ?? 0;

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-gradient-to-br from-slate-50 via-indigo-50/40 to-fuchsia-50/40 pb-14 text-slate-900 dark:from-slate-950 dark:via-indigo-950/25 dark:to-slate-950 dark:text-slate-100">
      {/* Ambient Animated Background Glows */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="animate-float-slow absolute -top-24 -left-24 h-80 w-80 rounded-full bg-indigo-400/15 blur-3xl dark:bg-indigo-600/15" />
        <div
          className="animate-float-slow absolute top-1/3 -right-28 h-96 w-96 rounded-full bg-fuchsia-400/15 blur-3xl dark:bg-fuchsia-600/15"
          style={{ animationDelay: "-4s" }}
        />
      </div>

      {/* Top Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/85 backdrop-blur-lg dark:border-slate-800/80 dark:bg-slate-900/85">
        <div className="mx-auto max-w-7xl px-4 py-3 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            {/* Brand */}
            <div className="flex items-center gap-3">
              <SkillSwapLogo className="h-10 w-10 shrink-0 drop-shadow-sm" />
              <div>
                <h1 className="bg-gradient-to-r from-indigo-600 via-violet-600 to-fuchsia-600 bg-clip-text text-xl font-extrabold tracking-tight text-transparent dark:from-indigo-400 dark:via-violet-400 dark:to-fuchsia-400">
                  SkillSwap
                </h1>
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Teach one hour. Learn one hour. Keep every credit honest.
                </p>
              </div>
            </div>

            {/* Member Switcher & Utilities */}
            <div className="flex flex-wrap items-center gap-2">
              {state && (
                <>
                  {/* Accessible Member Dropdown */}
                  <div className="flex items-center gap-2 rounded-xl border border-indigo-200/80 bg-indigo-50/70 px-2.5 py-1.5 dark:border-indigo-800/60 dark:bg-slate-950">
                    <Users className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                    <label htmlFor="member-switcher" className="sr-only">
                      Switch active demo member
                    </label>
                    <select
                      id="member-switcher"
                      value={state.activeMember.id}
                      onChange={(e) => handleMemberSwitch(e.target.value)}
                      className="bg-transparent text-xs font-bold text-slate-900 focus:outline-none dark:text-slate-100"
                    >
                      {state.members.map((m) => (
                        <option
                          key={m.id}
                          value={m.id}
                          className="bg-white text-slate-900 dark:bg-slate-900 dark:text-slate-100"
                        >
                          {m.name} ({m.balance} cr)
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Animated Balance Pill + Confetti Anchor */}
                  <div className="relative">
                    {burstKey > 0 && (
                      <div
                        key={burstKey}
                        aria-hidden="true"
                        className="pointer-events-none absolute top-1/2 left-1/2 z-50"
                      >
                        {CONFETTI_PARTICLES.map((p) => (
                          <span
                            key={p.id}
                            className="animate-confetti absolute h-2 w-2 rounded-full"
                            style={
                              {
                                backgroundColor: p.color,
                                "--tx": p.tx,
                                "--ty": p.ty,
                              } as React.CSSProperties
                            }
                          />
                        ))}
                      </div>
                    )}
                    <button
                      key={balanceFlashKey}
                      type="button"
                      onClick={() => setActiveTab("wallet")}
                      className="animate-credit-flash hidden items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-3 py-1.5 text-xs font-bold text-white shadow-sm transition hover:brightness-110 sm:inline-flex"
                    >
                      <Coins className="h-3.5 w-3.5 text-amber-300" />
                      {state.activeMember.balance} cr ·{" "}
                      {state.activeMember.activeBookingsCount}/3 active
                    </button>
                  </div>
                </>
              )}

              <button
                type="button"
                onClick={handleResetDemo}
                disabled={busyAction === "reset" || Boolean(dbError)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 active:scale-95 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <RotateCcw
                  className={`h-3.5 w-3.5 ${
                    busyAction === "reset" ? "animate-spin" : ""
                  }`}
                />
                Reset Demo
              </button>

              <button
                type="button"
                onClick={toggleDarkMode}
                aria-label="Toggle dark mode"
                className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-slate-300 bg-white text-slate-700 transition hover:bg-slate-100 active:scale-95 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                {darkMode ? (
                  <Sun className="h-4 w-4 text-amber-400" />
                ) : (
                  <Moon className="h-4 w-4 text-indigo-600" />
                )}
              </button>
            </div>
          </div>

          {/* Primary Navigation Tabs + 1-Click Quick Member Switch Pills */}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <nav
              aria-label="Primary modules"
              className="flex gap-1.5 overflow-x-auto pb-0.5"
            >
              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition active:scale-95 ${
                      isActive
                        ? "bg-gradient-to-r from-indigo-600 via-violet-600 to-fuchsia-600 text-white shadow-sm shadow-indigo-500/20"
                        : "bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800/80 dark:text-slate-300 dark:hover:bg-slate-800"
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    {item.label}
                    {item.badge !== undefined && (
                      <span
                        className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                          isActive
                            ? "bg-white/25 text-white"
                            : "bg-white text-slate-700 dark:bg-slate-900 dark:text-slate-300"
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>

            {/* Quick 1-click Member Pills */}
            {state && (
              <div className="hidden items-center gap-1 lg:flex">
                <span className="mr-1 text-[11px] font-semibold text-slate-400">
                  Quick switch:
                </span>
                {state.members.map((m) => {
                  const selected = m.id === state.activeMember.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => handleMemberSwitch(m.id)}
                      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold transition active:scale-95 ${
                        selected
                          ? "bg-slate-900 text-white shadow-xs dark:bg-white dark:text-slate-900"
                          : "bg-white/80 text-slate-600 ring-1 ring-slate-200 hover:bg-slate-100 dark:bg-slate-900 dark:text-slate-300 dark:ring-slate-700"
                      }`}
                    >
                      <span
                        className="inline-block h-2 w-2 rounded-full"
                        style={{ backgroundColor: m.avatarColor }}
                      />
                      {m.name.split(" ")[0]} · {m.balance}c
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-7xl space-y-5 px-4 pt-5 sm:px-6">
        {/* Creator Credit Card (home page, near the top) */}
        <section
          aria-label="Creator credit"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-indigo-200/80 bg-white/90 px-4 py-3 shadow-xs backdrop-blur-sm dark:border-indigo-900/50 dark:bg-slate-900/90"
        >
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs">
            <span className="inline-flex items-center gap-1.5 font-extrabold text-indigo-700 dark:text-indigo-400">
              <Sparkles className="h-3.5 w-3.5 text-fuchsia-500" />
              Made by: Rochak Patle
            </span>
            <span className="text-slate-600 dark:text-slate-300">
              Roll / Enrollment No:{" "}
              <strong className="rounded-md bg-indigo-50 px-1.5 py-0.5 font-mono text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300">
                2601040020
              </strong>
            </span>
            <span className="text-slate-600 dark:text-slate-300">
              Email:{" "}
              <a
                href="mailto:rochak.patle.sot26@pwioi.com"
                className="font-semibold text-indigo-600 underline-offset-2 hover:underline dark:text-indigo-400"
              >
                rochak.patle.sot26@pwioi.com
              </a>
            </span>
          </div>
          {state && (
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span>Viewing as:</span>
              <MemberAvatar
                memberId={state.activeMember.id}
                name={state.activeMember.name}
                color={state.activeMember.avatarColor}
                size="sm"
              />
              <strong className="text-slate-800 dark:text-slate-200">
                {state.activeMember.name}
              </strong>
              {readyToCompleteCount > 0 && activeTab !== "mentor" && (
                <button
                  type="button"
                  onClick={() => setActiveTab("mentor")}
                  className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700 transition hover:bg-emerald-200 dark:bg-emerald-950/70 dark:text-emerald-300"
                >
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" />
                  {readyToCompleteCount} session ready in Mentor Desk →
                </button>
              )}
            </div>
          )}
        </section>

        {/* Feedback Alert Banner */}
        {banner && (
          <div
            role={banner.kind === "error" ? "alert" : "status"}
            className={`animate-pop-in flex items-start justify-between gap-3 rounded-2xl border px-4 py-3 text-sm font-medium shadow-sm ${
              banner.kind === "success"
                ? "border-emerald-300 bg-gradient-to-r from-emerald-50 to-teal-50 text-emerald-900 dark:border-emerald-800 dark:from-emerald-950/70 dark:to-teal-950/60 dark:text-emerald-200"
                : "border-rose-300 bg-gradient-to-r from-rose-50 to-orange-50 text-rose-900 dark:border-rose-800 dark:from-rose-950/70 dark:to-orange-950/60 dark:text-rose-200"
            }`}
          >
            <div className="flex items-start gap-2.5">
              {banner.kind === "success" ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
              )}
              <span>{banner.text}</span>
            </div>
            <button
              type="button"
              aria-label="Dismiss message"
              onClick={() => setBanner(null)}
              className="rounded-lg p-1 opacity-70 hover:opacity-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Database Not Configured Fallback */}
        {dbError ? (
          <div className="rounded-2xl border border-amber-300 bg-amber-50 p-6 text-amber-950 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
            <h2 className="text-base font-bold">
              PostgreSQL Database Connection Needed
            </h2>
            <p className="mt-1 text-sm">{dbError}</p>
            <button
              type="button"
              onClick={() => fetchState(memberId)}
              className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-700"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Retry Connection
            </button>
          </div>
        ) : loading && !state ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div
                key={n}
                className="h-52 animate-pulse rounded-2xl border border-slate-200 bg-white/80 p-4 dark:border-slate-800 dark:bg-slate-900/80"
              />
            ))}
          </div>
        ) : state ? (
          <>
            {activeTab === "marketplace" && (
              <>
                {/* Editorial Hero Overview & Active Member Snapshot */}
                <section className="animate-fade-up grid gap-4 rounded-2xl border border-slate-200/90 bg-white/90 p-5 shadow-sm backdrop-blur-md lg:grid-cols-12 dark:border-slate-800 dark:bg-slate-900/90">
                  <div className="flex flex-col justify-between lg:col-span-8">
                    <div>
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-[11px] font-bold text-indigo-700 ring-1 ring-indigo-600/15 dark:bg-indigo-950/70 dark:text-indigo-300">
                        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" />
                        {state.offers.filter((o) => !o.isFullyBooked).length}{" "}
                        open skill sessions · 100% credit-backed
                      </span>
                      <h2 className="mt-3 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
                        Swap an hour of what you know for a skill you want to
                        master.
                      </h2>
                      <p className="mt-1.5 max-w-2xl text-xs leading-relaxed text-slate-600 sm:text-sm dark:text-slate-400">
                        Book live 1-on-1 peer sessions with time credits instead
                        of money. Every booking, 2-hour cancellation refund, and
                        mentor payout is verified on the ledger.
                      </p>
                    </div>
                    <div className="mt-4 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setActiveTab("mentor")}
                        className="rounded-xl bg-gradient-to-r from-indigo-600 to-fuchsia-600 px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:brightness-110 active:scale-95"
                      >
                        + Teach a Skill
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveTab("sessions")}
                        className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-50 active:scale-95 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800"
                      >
                        My Sessions ({state.mySessions.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveTab("wallet")}
                        className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-50 active:scale-95 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800"
                      >
                        Credit Ledger ({state.ledger.length})
                      </button>
                    </div>
                  </div>

                  {/* Active Member Snapshot Card */}
                  <div className="flex flex-col justify-between rounded-xl border border-indigo-200/70 bg-gradient-to-br from-indigo-50/80 via-white to-fuchsia-50/60 p-4 lg:col-span-4 dark:border-indigo-900/50 dark:from-indigo-950/50 dark:via-slate-900 dark:to-fuchsia-950/30">
                    <div className="flex items-center gap-3">
                      <MemberAvatar
                        memberId={state.activeMember.id}
                        name={state.activeMember.name}
                        color={state.activeMember.avatarColor}
                        size="lg"
                      />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-extrabold text-slate-900 dark:text-white">
                          {state.activeMember.name}
                        </p>
                        <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                          {state.activeMember.tagline}
                        </p>
                      </div>
                    </div>

                    <div className="mt-4 grid grid-cols-2 gap-2.5">
                      <div className="rounded-lg bg-white/90 p-2.5 shadow-2xs dark:bg-slate-950/60">
                        <p className="text-[10px] font-bold text-slate-400 uppercase">
                          Available Credits
                        </p>
                        <p className="mt-0.5 text-lg font-extrabold text-indigo-600 dark:text-indigo-400">
                          {state.activeMember.balance} cr
                        </p>
                      </div>
                      <div className="rounded-lg bg-white/90 p-2.5 shadow-2xs dark:bg-slate-950/60">
                        <p className="text-[10px] font-bold text-slate-400 uppercase">
                          Active Bookings
                        </p>
                        <p className="mt-0.5 text-lg font-extrabold text-slate-900 dark:text-white">
                          {state.activeMember.activeBookingsCount} / 3
                        </p>
                      </div>
                    </div>

                    <div className="mt-3 flex items-center justify-between border-t border-indigo-100 pt-2.5 text-[11px] font-medium text-slate-500 dark:border-indigo-900/40 dark:text-slate-400">
                      <span>Sessions taught: {state.activeMember.completedTaughtCount}</span>
                      <span>Zero platform fees</span>
                    </div>
                  </div>
                </section>

                <MarketplaceView
                  offers={state.offers}
                  members={state.members}
                  categories={state.categories}
                  activeMember={state.activeMember}
                  mySessions={state.mySessions}
                  serverNow={state.serverNow}
                  recommendedOfferIds={state.recommendedOfferIds}
                  leaderboard={state.leaderboard}
                  busyAction={busyAction}
                  onBookSlot={handleBookSlot}
                />
              </>
            )}

            {activeTab === "wallet" && (
              <WalletView
                activeMember={state.activeMember}
                ledger={state.ledger}
              />
            )}

            {activeTab === "sessions" && (
              <MySessionsView
                sessions={state.mySessions}
                mentorBookings={state.mentorBookings}
                serverNow={state.serverNow}
                busyAction={busyAction}
                onCancelBooking={handleCancelBooking}
                onRateBooking={handleRateBooking}
              />
            )}

            {activeTab === "mentor" && (
              <MentorDeskView
                activeMember={state.activeMember}
                mentorBookings={state.mentorBookings}
                serverNow={state.serverNow}
                busyAction={busyAction}
                onCreateOffer={handleCreateOffer}
                onCompleteBooking={handleCompleteBooking}
              />
            )}
          </>
        ) : null}
      </main>

      <footer className="relative z-10 mx-auto mt-14 max-w-7xl border-t border-slate-200/80 px-4 pt-6 sm:px-6 dark:border-slate-800/80">
        <div className="flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
          <div className="flex items-center gap-2.5">
            <SkillSwapLogo className="h-7 w-7" />
            <div>
              <p className="font-bold text-slate-800 dark:text-slate-200">
                SkillSwap — Peer Skill Exchange
              </p>
              <p className="text-[11px]">
                Teach one hour. Learn one hour. Every credit reconciled on the
                ledger.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-4 font-semibold">
            <button
              type="button"
              onClick={() => setActiveTab("marketplace")}
              className="hover:text-indigo-600 dark:hover:text-indigo-400"
            >
              Marketplace
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("wallet")}
              className="hover:text-indigo-600 dark:hover:text-indigo-400"
            >
              Wallet
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("sessions")}
              className="hover:text-indigo-600 dark:hover:text-indigo-400"
            >
              My Sessions
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("mentor")}
              className="hover:text-indigo-600 dark:hover:text-indigo-400"
            >
              Mentor Desk
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
