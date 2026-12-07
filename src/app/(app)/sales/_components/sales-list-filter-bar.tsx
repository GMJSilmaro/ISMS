"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SearchableSelect } from "@/components/ui/searchable-select";
import {
  hasSalesDateFilter,
  matchSalesPeriodPreset,
  salesPeriodRange,
  type SalesListFilters,
  type SalesPeriodPreset,
} from "@/features/sales/utils/sales-list-filters";

type PeriodChoice = "ALL" | SalesPeriodPreset | "CUSTOM";

/** Typing a date passes through partial values (year 0002…); wait for a pause. */
const DATE_INPUT_DEBOUNCE_MS = 500;

const PERIOD_CHOICES: ReadonlyArray<{ value: PeriodChoice; label: string }> = [
  { value: "ALL", label: "All dates" },
  { value: "THIS_MONTH", label: "This month" },
  { value: "LAST_MONTH", label: "Last month" },
  { value: "CUSTOM", label: "Custom" },
];

function periodChoiceFor(filters: SalesListFilters): PeriodChoice {
  if (!hasSalesDateFilter(filters)) return "ALL";
  return matchSalesPeriodPreset(filters) ?? "CUSTOM";
}

interface SalesListFilterBarProps {
  /** Applied filters, already parsed from the address bar. */
  filters: SalesListFilters;
  /** Branch choices; null hides the Branch filter (Service Center tab). */
  branches: ReadonlyArray<{ id: string; name: string }> | null;
}

/**
 * Period, date range, and branch filters above the Sales cards. They narrow the cards and
 * the table together; page resets to 1 and status, search, sort, and page size are kept.
 */
export function SalesListFilterBar({ filters, branches }: SalesListFilterBarProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();
  const appliedChoice = periodChoiceFor(filters);
  const [customOpen, setCustomOpen] = useState(appliedChoice === "CUSTOM");
  // "Custom" opens the date boxes before any date is applied, and keeps them open over a preset.
  const activeChoice: PeriodChoice = customOpen ? "CUSTOM" : appliedChoice;
  const showBranch = branches != null && branches.length > 1;
  const anyFilter = hasSalesDateFilter(filters) || Boolean(filters.branch);

  const appliedFrom = filters.from ?? "";
  const appliedTo = filters.to ?? "";
  const appliedDatesKey = `${appliedFrom}|${appliedTo}`;
  const [draftDates, setDraftDates] = useState({ from: appliedFrom, to: appliedTo });
  const [draftDatesKey, setDraftDatesKey] = useState(appliedDatesKey);
  if (draftDatesKey !== appliedDatesKey) {
    // The address changed (preset, clear, back): show the applied dates.
    setDraftDatesKey(appliedDatesKey);
    setDraftDates({ from: appliedFrom, to: appliedTo });
  }

  const apply = useCallback(
    (next: SalesListFilters) => {
      const params = new URLSearchParams(searchParams.toString());
      params.delete("page");
      for (const key of ["branch", "from", "to"] as const) {
        const value = next[key];
        if (value) params.set(key, value);
        else params.delete(key);
      }
      const query = params.toString();
      startTransition(() => {
        router.push(query ? `${pathname}?${query}` : pathname, { scroll: false });
      });
    },
    [pathname, router, searchParams],
  );

  useEffect(() => {
    if (draftDates.from === appliedFrom && draftDates.to === appliedTo) return;
    const handle = window.setTimeout(() => {
      apply({
        branch: filters.branch,
        from: draftDates.from || undefined,
        to: draftDates.to || undefined,
      });
    }, DATE_INPUT_DEBOUNCE_MS);
    return () => window.clearTimeout(handle);
  }, [apply, appliedFrom, appliedTo, draftDates, filters.branch]);

  function choosePeriod(choice: PeriodChoice) {
    if (choice === "CUSTOM") {
      setCustomOpen(true);
      return;
    }
    setCustomOpen(false);
    if (choice === "ALL") {
      apply({ branch: filters.branch });
      return;
    }
    apply({ branch: filters.branch, ...salesPeriodRange(choice) });
  }

  return (
    <section
      aria-label="Sales filters"
      aria-busy={pending}
      className="flex flex-col gap-4 rounded-xl border bg-card p-4 shadow-sm lg:flex-row lg:flex-wrap lg:items-end"
    >
      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">Transaction date</legend>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Date period">
          {PERIOD_CHOICES.map((choice) => (
            <Button
              key={choice.value}
              type="button"
              size="sm"
              variant={activeChoice === choice.value ? "default" : "outline"}
              aria-pressed={activeChoice === choice.value}
              className="max-sm:h-11"
              disabled={pending}
              onClick={() => choosePeriod(choice.value)}
            >
              {choice.label}
            </Button>
          ))}
        </div>
      </fieldset>

      {activeChoice === "CUSTOM" ? (
        <div className="grid grid-cols-2 gap-3 sm:max-w-sm">
          <div className="space-y-2">
            <Label htmlFor="sales-filter-from">From</Label>
            <Input
              id="sales-filter-from"
              type="date"
              className="max-sm:h-11"
              value={draftDates.from}
              max={draftDates.to || undefined}
              onChange={(event) => {
                const from = event.target.value;
                setDraftDates((current) => ({ ...current, from }));
              }}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="sales-filter-to">To</Label>
            <Input
              id="sales-filter-to"
              type="date"
              className="max-sm:h-11"
              value={draftDates.to}
              min={draftDates.from || undefined}
              onChange={(event) => {
                const to = event.target.value;
                setDraftDates((current) => ({ ...current, to }));
              }}
            />
          </div>
        </div>
      ) : null}

      {showBranch ? (
        <div className="w-full sm:max-w-xs">
          <SearchableSelect
            id="sales-filter-branch"
            label="Branch"
            options={branches.map((branch) => ({ id: branch.id, label: branch.name }))}
            value={filters.branch ?? ""}
            onChange={(branch) => apply({ ...filters, branch: branch || undefined })}
            placeholder="All branches"
            searchPlaceholder="Search branch…"
            emptyMessage="No branches in your area."
            allowClear
            disabled={pending}
          />
        </div>
      ) : null}

      {anyFilter ? (
        <Button
          type="button"
          variant="ghost"
          className="self-start max-sm:h-11 lg:self-end"
          disabled={pending}
          onClick={() => {
            setCustomOpen(false);
            apply({});
          }}
        >
          Clear filters
        </Button>
      ) : null}
    </section>
  );
}
