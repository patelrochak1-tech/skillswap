"use client";

import { useMemo, useState } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Download,
  RotateCcw,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import { formatDateTime } from "@/lib/format";
import type { LedgerEntry, LedgerEntryType, MemberSummary } from "@/lib/types";

interface WalletViewProps {
  activeMember: MemberSummary;
  ledger: LedgerEntry[];
}

const TYPE_STYLES: Record<LedgerEntryType, string> = {
  booking:
    "bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300",
  refund:
    "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300",
  earning:
    "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300",
};

function escapeCsv(val: string | number | null): string {
  const s = val === null ? "" : String(val);
  if (s.includes(",") || s.includes('"') || s.includes("\n")) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function WalletView({ activeMember, ledger }: WalletViewProps) {
  const [typeFilter, setTypeFilter] = useState<"ALL" | LedgerEntryType>("ALL");

  const ledgerNet = ledger.reduce((acc, row) => acc + row.amount, 0);
  const reconciled =
    activeMember.startingCredits + ledgerNet === activeMember.balance;

  const filteredLedger = useMemo(() => {
    if (typeFilter === "ALL") return ledger;
    return ledger.filter((e) => e.entryType === typeFilter);
  }, [ledger, typeFilter]);

  const handleExportCsv = () => {
    const header = [
      "Entry ID",
      "Date",
      "Type",
      "Amount",
      "Booking ID",
      "Skill",
      "Description",
    ];
    const rows = ledger.map((e) => [
      e.id,
      new Date(e.createdAt).toISOString(),
      e.entryType,
      e.amount,
      e.bookingId ?? "",
      e.skillTitle ?? "",
      e.description,
    ]);
    const csv = [header, ...rows]
      .map((line) => line.map(escapeCsv).join(","))
      .join("\n");

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `skillswap-ledger-${activeMember.id}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="animate-fade-up space-y-6">
      {/* Wallet Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-indigo-600 via-violet-600 to-fuchsia-600 p-5 text-white shadow-md">
          <div className="pointer-events-none absolute -top-8 -right-8 h-28 w-28 rounded-full bg-white/15 blur-xl" />
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold tracking-wide text-indigo-100 uppercase">
              Current Balance
            </span>
            <Wallet className="h-5 w-5 text-white/80" />
          </div>
          <p className="mt-2 text-3xl font-extrabold tracking-tight">
            {activeMember.balance} credits
          </p>
          <div className="mt-2 flex items-center gap-2">
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/25">
              <div
                className="h-full rounded-full bg-white transition-all duration-500"
                style={{
                  width: `${Math.min(
                    (activeMember.activeBookingsCount / 3) * 100,
                    100
                  )}%`,
                }}
              />
            </div>
            <span className="text-xs font-semibold text-indigo-100">
              {activeMember.activeBookingsCount}/3 active
            </span>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white/95 p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900/95">
          <span className="text-xs font-bold tracking-wide text-slate-500 uppercase dark:text-slate-400">
            Starting Credits
          </span>
          <p className="mt-2 text-2xl font-extrabold text-slate-900 dark:text-slate-100">
            {activeMember.startingCredits} credits
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Granted to every member
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white/95 p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900/95">
          <span className="text-xs font-bold tracking-wide text-slate-500 uppercase dark:text-slate-400">
            Net Ledger Sum
          </span>
          <p
            className={`mt-2 text-2xl font-extrabold ${
              ledgerNet >= 0
                ? "text-emerald-600 dark:text-emerald-400"
                : "text-rose-600 dark:text-rose-400"
            }`}
          >
            {ledgerNet >= 0 ? `+${ledgerNet}` : ledgerNet} credits
          </p>
          <p className="mt-1 flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
            <ShieldCheck className="h-3.5 w-3.5" />
            {reconciled
              ? `${activeMember.startingCredits} + (${ledgerNet}) = ${activeMember.balance} Verified`
              : "Ledger check mismatch"}
          </p>
        </div>
      </div>

      {/* Ledger Table */}
      <section className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white/95 shadow-sm dark:border-slate-800 dark:bg-slate-900/95">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Credit Ledger ({filteredLedger.length})
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Every booking, cancellation refund, and completed teaching earning
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-950">
              {(["ALL", "booking", "refund", "earning"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTypeFilter(t)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold capitalize transition ${
                    typeFilter === t
                      ? "bg-white text-indigo-700 shadow-xs dark:bg-slate-800 dark:text-indigo-300"
                      : "text-slate-600 hover:text-slate-900 dark:text-slate-400"
                  }`}
                >
                  {t === "ALL" ? "All" : t}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleExportCsv}
              disabled={ledger.length === 0}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-cyan-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:brightness-110 active:scale-95 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </button>
          </div>
        </div>

        {filteredLedger.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
              {ledger.length === 0
                ? "No ledger transactions yet"
                : `No ${typeFilter} entries`}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {ledger.length === 0
                ? "Your starting 10 credits are ready. Book a session or teach one to see transactions here."
                : "Switch the type filter above to view all ledger transactions."}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold text-slate-600 uppercase dark:bg-slate-950/60 dark:text-slate-400">
                <tr>
                  <th className="px-5 py-3">Date & Time</th>
                  <th className="px-5 py-3">Type</th>
                  <th className="px-5 py-3">Session</th>
                  <th className="px-5 py-3">Description</th>
                  <th className="px-5 py-3 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredLedger.map((entry) => (
                  <tr
                    key={entry.id}
                    className="transition hover:bg-indigo-50/40 dark:hover:bg-slate-800/40"
                  >
                    <td className="px-5 py-3 text-xs whitespace-nowrap text-slate-600 dark:text-slate-400">
                      {formatDateTime(entry.createdAt)}
                    </td>
                    <td className="px-5 py-3">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${TYPE_STYLES[entry.entryType]}`}
                      >
                        {entry.entryType === "booking" && (
                          <ArrowUpRight className="h-3 w-3" />
                        )}
                        {entry.entryType === "refund" && (
                          <RotateCcw className="h-3 w-3" />
                        )}
                        {entry.entryType === "earning" && (
                          <ArrowDownLeft className="h-3 w-3" />
                        )}
                        {entry.entryType}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-xs">
                      {entry.bookingId ? (
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                          {entry.bookingId}
                        </span>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-5 py-3 text-xs text-slate-700 dark:text-slate-300">
                      {entry.description}
                    </td>
                    <td
                      className={`px-5 py-3 text-right text-sm font-extrabold whitespace-nowrap ${
                        entry.amount > 0
                          ? "text-emerald-600 dark:text-emerald-400"
                          : entry.amount < 0
                            ? "text-rose-600 dark:text-rose-400"
                            : "text-slate-500"
                      }`}
                    >
                      {entry.amount > 0 ? `+${entry.amount}` : entry.amount} cr
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
