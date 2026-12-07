"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useTransition } from "react";

import { DateRangeFilterFields } from "@/components/data-table/date-range-filter-fields";
import { Button } from "@/components/ui/button";
import { SearchableSelect } from "@/components/ui/searchable-select";
import {
  hasSalesDateFilter,
  type SalesListFilters,
} from "@/features/sales/utils/sales-list-filters";
import type { DateRangeFilter } from "@/utils/date-range-filter";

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
  const showBranch = branches != null && branches.length > 1;
  const anyFilter = hasSalesDateFilter(filters) || Boolean(filters.branch);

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

  const branch = filters.branch;
  const applyDates = useCallback(
    (range: DateRangeFilter) => apply({ branch, ...range }),
    [apply, branch],
  );

  return (
    <section
      aria-label="Sales filters"
      aria-busy={pending}
      className="flex flex-col gap-4 rounded-xl border bg-card p-4 shadow-sm lg:flex-row lg:flex-wrap lg:items-end"
    >
      <DateRangeFilterFields
        legend="Transaction date"
        idPrefix="sales-filter"
        value={{ from: filters.from, to: filters.to }}
        onChange={applyDates}
        disabled={pending}
      />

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
          onClick={() => apply({})}
        >
          Clear filters
        </Button>
      ) : null}
    </section>
  );
}
