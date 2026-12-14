"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  BookOpen,
  CalendarCheck2,
  CheckCircle2,
  Coins,
  GraduationCap,
  Moon,
  RefreshCw,
  RotateCcw,
  Store,
  Sun,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { MarketplaceView } from "./MarketplaceView";
import { MentorDeskView } from "./MentorDeskView";
import { MySessionsView } from "./MySessionsView";
import { WalletView } from "./WalletView";
import type { AppStatePayload, SkillLevel } from "@/lib/types";

type ActiveTab = "marketplace" | "wallet" | "sessions" | "mentor";

interface BannerMessage {
  kind: "success" | "error";
  text: string;
}

export function SkillSwapApp() {
  const [state, setState] = useState<AppStatePayload | null>(null);
  const [memberId, setMemberId] = useState<string>("aarav");
  const [activeTab, setActiveTab] = useState<ActiveTab>("marketplace");
  const [loading, setLoading] = useState<boolean>(true);
  const [dbError, setDbError] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [banner, setBanner] = useState<BannerMessage | null>(null);
  const [darkMode, setDarkMode] = useState<boolean>(false);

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
        setState(data as AppStatePayload);
      } catch {
        setBanner({
          kind: "error",
          text: "Network error while loading SkillSwap data.",
        });
      } finally {
        setLoading(false);
      }
    },
    []
  );

  // Sync theme & initial state on mount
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
        setState(data as AppStatePayload);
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
  }, []);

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
    await fetchState(nextMemberId);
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
      setState(data.state);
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
      setState(data.state);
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
      setState(data.state);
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
      setState(data.state);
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
      setState(data.state);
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
      setState(data.state);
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

  return (
    <div className="min-h-screen bg-slate-50 pb-14 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Top Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/90">
        <div className="mx-auto max-w-7xl px-4 py-3 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            {/* Brand */}
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-xs">
                <BookOpen className="h-5 w-5" />
              </div>
              <div>
                <h1 className="text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">
                  SkillSwap
                </h1>
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Teach one hour. Learn one hour. Keep every credit honest.
                </p>
              </div>
            </div>

            {/* Member Switcher & Utilities */}
            <div className="flex flex-wrap items-center gap-2.5">
              {state && (
                <>
                  <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-950">
                    <Users className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                    <label
                      htmlFor="member-switcher"
                      className="sr-only"
                    >
                      Switch active demo member
                    </label>
                    <select
                      id="member-switcher"
                      value={state.activeMember.id}
                      onChange={(e) => handleMemberSwitch(e.target.value)}
                      className="bg-transparent text-xs font-semibold text-slate-900 focus:outline-none dark:text-slate-100"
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

                  <div className="hidden items-center gap-1.5 rounded-xl bg-indigo-50 px-3 py-1.5 text-xs font-bold text-indigo-700 sm:inline-flex dark:bg-indigo-950/70 dark:text-indigo-300">
                    <Coins className="h-3.5 w-3.5" />
                    {state.activeMember.balance} cr ·{" "}
                    {state.activeMember.activeBookingsCount}/3 active
                  </div>
                </>
              )}

              <button
                type="button"
                onClick={handleResetDemo}
                disabled={busyAction === "reset" || Boolean(dbError)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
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
                className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-slate-300 bg-white text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                {darkMode ? (
                  <Sun className="h-4 w-4 text-amber-400" />
                ) : (
                  <Moon className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          {/* Primary Navigation Tabs */}
          <nav
            aria-label="Primary modules"
            className="mt-3 flex gap-1.5 overflow-x-auto pb-0.5"
          >
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                    isActive
                      ? "bg-indigo-600 text-white shadow-xs"
                      : "bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800/80 dark:text-slate-300 dark:hover:bg-slate-800"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                  {item.badge !== undefined && (
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                        isActive
                          ? "bg-white/20 text-white"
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
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-5 px-4 pt-5 sm:px-6">
        {/* Creator Credit Card (home page, near the top) */}
        <section
          aria-label="Creator credit"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-indigo-200/70 bg-white px-4 py-3 shadow-xs dark:border-indigo-900/50 dark:bg-slate-900"
        >
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs">
            <span className="font-bold text-indigo-700 dark:text-indigo-400">
              Made by: Rochak Patle
            </span>
            <span className="text-slate-600 dark:text-slate-300">
              Roll / Enrollment No:{" "}
              <strong className="font-mono text-slate-900 dark:text-white">
                2601040020
              </strong>
            </span>
            <span className="text-slate-600 dark:text-slate-300">
              Email:{" "}
              <a
                href="mailto:rochak.patle.sot26@pwioi.com"
                className="font-medium text-indigo-600 underline-offset-2 hover:underline dark:text-indigo-400"
              >
                rochak.patle.sot26@pwioi.com
              </a>
            </span>
          </div>
          {state && (
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span>Viewing as:</span>
              <span
                className="inline-flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-bold text-white"
                style={{ backgroundColor: state.activeMember.avatarColor }}
              >
                {state.activeMember.name.charAt(0)}
              </span>
              <strong className="text-slate-800 dark:text-slate-200">
                {state.activeMember.name}
              </strong>
              <span className="hidden md:inline">
                — {state.activeMember.tagline}
              </span>
            </div>
          )}
        </section>

        {/* Feedback Alert Banner */}
        {banner && (
          <div
            role={banner.kind === "error" ? "alert" : "status"}
            className={`flex items-start justify-between gap-3 rounded-2xl border px-4 py-3 text-sm font-medium shadow-xs ${
              banner.kind === "success"
                ? "border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200"
                : "border-rose-300 bg-rose-50 text-rose-900 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-200"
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
                className="h-52 animate-pulse rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
              />
            ))}
          </div>
        ) : state ? (
          <>
            {activeTab === "marketplace" && (
              <MarketplaceView
                offers={state.offers}
                categories={state.categories}
                activeMember={state.activeMember}
                serverNow={state.serverNow}
                recommendedOfferIds={state.recommendedOfferIds}
                leaderboard={state.leaderboard}
                busyAction={busyAction}
                onBookSlot={handleBookSlot}
              />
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
    </div>
  );
}
