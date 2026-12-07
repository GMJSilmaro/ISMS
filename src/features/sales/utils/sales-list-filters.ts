import {
  manilaDayWindow,
  manilaMonthWindow,
} from "@/features/orders/utils/manila-calendar";

/**
 * Sales list filters from the address bar (`?branch=&from=&to=`). They narrow the
 * table and the status cards together. Dates are Manila calendar days, inclusive.
 */
export interface SalesListFilters {
  /** Sold branch id. Branch tab only; the server checks it against the viewer's AOR. */
  branch?: string;
  /** YYYY-MM-DD, inclusive. */
  from?: string;
  /** YYYY-MM-DD, inclusive. */
  to?: string;
}

export const SALES_PERIOD_PRESETS = ["THIS_MONTH", "LAST_MONTH"] as const;

export type SalesPeriodPreset = (typeof SALES_PERIOD_PRESETS)[number];

function isoDateOrUndefined(value: string | null | undefined): string | undefined {
  const trimmed = value?.trim() ?? "";
  if (!trimmed) return undefined;
  return manilaDayWindow(trimmed)?.date;
}

/** Keeps only a non-empty branch id and real YYYY-MM-DD dates; anything else is dropped. */
export function parseSalesListFilters(input: {
  branch?: string | null;
  from?: string | null;
  to?: string | null;
}): SalesListFilters {
  const branch = input.branch?.trim() || undefined;
  const from = isoDateOrUndefined(input.from);
  const to = isoDateOrUndefined(input.to);
  return {
    ...(branch ? { branch } : {}),
    ...(from ? { from } : {}),
    ...(to ? { to } : {}),
  };
}

export function hasSalesDateFilter(filters: SalesListFilters): boolean {
  return Boolean(filters.from || filters.to);
}

function isoDay(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/** First and last Manila calendar day of this month or last month. */
export function salesPeriodRange(
  preset: SalesPeriodPreset,
  now: Date = new Date(),
): { from: string; to: string } {
  const { year, month } = manilaMonthWindow(now);
  const target =
    preset === "THIS_MONTH"
      ? { year, month }
      : month === 1
        ? { year: year - 1, month: 12 }
        : { year, month: month - 1 };
  // Day 0 of the next month is the last day of the target month.
  const lastDay = new Date(Date.UTC(target.year, target.month, 0)).getUTCDate();
  return {
    from: isoDay(target.year, target.month, 1),
    to: isoDay(target.year, target.month, lastDay),
  };
}

/** The preset whose exact range is selected, if any. */
export function matchSalesPeriodPreset(
  filters: SalesListFilters,
  now: Date = new Date(),
): SalesPeriodPreset | null {
  for (const preset of SALES_PERIOD_PRESETS) {
    const range = salesPeriodRange(preset, now);
    if (filters.from === range.from && filters.to === range.to) return preset;
  }
  return null;
}
