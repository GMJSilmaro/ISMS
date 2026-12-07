"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useTransition } from "react";

import { DateRangeFilterFields } from "@/components/data-table/date-range-filter-fields";
import { Button } from "@/components/ui/button";
import { SearchableSelect } from "@/components/ui/searchable-select";
import type { WorkflowStatusOption } from "@/features/logistics/constants/workflow-codes";
import { KPI_STATUS_PARAM } from "@/lib/kpi-cards";
import { hasDateRangeFilter, type DateRangeFilter } from "@/utils/date-range-filter";

interface DeliveriesFilterBarProps {
  /** Applied SP approval date range, already parsed from the address bar. */
  spApproved: DateRangeFilter;
  /** Applied status code (`?status=`, shared with the status cards). */
  status: string | undefined;
  workflowStatuses: readonly WorkflowStatusOption[];
}

/**
 * SP approval date range and status above the Deliveries cards. They narrow the cards
 * and the table together; page resets to 1 and sort and page size are kept.
 */
export function DeliveriesFilterBar({
  spApproved,
  status,
  workflowStatuses,
}: DeliveriesFilterBarProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();
  const anyFilter = hasDateRangeFilter(spApproved) || Boolean(status);

  const apply = useCallback(
    (next: Partial<Record<"from" | "to" | typeof KPI_STATUS_PARAM, string | undefined>>) => {
      const params = new URLSearchParams(searchParams.toString());
      params.delete("page");
      for (const [key, value] of Object.entries(next)) {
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

  const applyDates = useCallback(
    (range: DateRangeFilter) => apply({ from: range.from, to: range.to }),
    [apply],
  );

  return (
    <section
      aria-label="Delivery filters"
      aria-busy={pending}
      className="flex flex-col gap-4 rounded-xl border bg-card p-4 shadow-sm lg:flex-row lg:flex-wrap lg:items-end"
    >
      <DateRangeFilterFields
        legend="SP approval date"
        idPrefix="deliveries-filter"
        value={spApproved}
        onChange={applyDates}
        disabled={pending}
      />

      <div className="w-full sm:max-w-xs">
        <SearchableSelect
          id="deliveries-filter-status"
          label="Status"
          options={workflowStatuses.map((option) => ({ id: option.code, label: option.name }))}
          value={status ?? ""}
          onChange={(code) => apply({ [KPI_STATUS_PARAM]: code || undefined })}
          placeholder="All statuses"
          searchPlaceholder="Search status…"
          emptyMessage="No statuses."
          allowClear
          disabled={pending}
        />
      </div>

      {anyFilter ? (
        <Button
          type="button"
          variant="ghost"
          className="self-start max-sm:h-11 lg:self-end"
          disabled={pending}
          onClick={() => apply({ from: undefined, to: undefined, [KPI_STATUS_PARAM]: undefined })}
        >
          Clear filters
        </Button>
      ) : null}
    </section>
  );
}
