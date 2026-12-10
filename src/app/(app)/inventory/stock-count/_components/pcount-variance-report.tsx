"use client";

import { useMemo, useState } from "react";
import { createColumnHelper, type RowSelectionState } from "@tanstack/react-table";

import {
  STOCK_VARIANCE_STATUS_LABELS,
} from "@/features/stock-audit/constants/stock-count-workflow";
import type { StockCountSessionDetailDto } from "@/features/stock-audit/services/stock-count-session-detail";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  DataTable,
  useClientTableSort,
  type DataTableColumn,
  type DataTableFeatures,
} from "@/lib/data-table";

import { PCOUNT_RECOUNT_SESSION_STATUSES } from "./pcount-display";

type VarianceRow = StockCountSessionDetailDto["variances"][number];

const varianceColumn = createColumnHelper<DataTableFeatures, VarianceRow>();

interface PcountVarianceReportProps {
  variances: VarianceRow[];
  sessionStatus: StockCountSessionDetailDto["status"];
  pending: boolean;
  canRecount: boolean;
  onInvestigate: (varianceId: string, notes: string) => void;
  onReject: (varianceId: string, notes: string | undefined) => void;
  onRecount: (lineId: string) => void;
}

function sapReference(
  variance: VarianceRow,
  sessionStatus: StockCountSessionDetailDto["status"],
): string {
  const documentNo = variance.sapDocRef?.trim();
  if (documentNo) return documentNo;
  if (variance.status === "sap_handoff" || sessionStatus === "adjustment_requested") {
    return "Pending SAP";
  }
  return "—";
}

export function PcountVarianceReport({
  variances,
  sessionStatus,
  pending,
  canRecount,
  onInvestigate,
  onReject,
  onRecount,
}: PcountVarianceReportProps) {
  const [investigationNotes, setInvestigationNotes] = useState<Record<string, string>>({});
  const [varianceSelection, setVarianceSelection] = useState<RowSelectionState>({});
  const recountAllowed = PCOUNT_RECOUNT_SESSION_STATUSES.includes(
    sessionStatus as (typeof PCOUNT_RECOUNT_SESSION_STATUSES)[number],
  );

  const varianceSort = useClientTableSort(variances, {
    serial: (variance) => variance.line?.serialNumber.serialNo ?? null,
    type: (variance) => variance.varianceType,
    status: (variance) => variance.status,
    sapRef: (variance) => variance.sapDocRef,
  });

  const columns = useMemo(() => {
    const cols: DataTableColumn<VarianceRow>[] = [
      varianceColumn.display({
        id: "serial",
        header: "Serial / SKU",
        enableSorting: true,
        cell: ({ row }) => {
          const variance = row.original;
          if (!variance.line) return "—";
          return (
            <>
              <div className="font-mono text-sm">{variance.line.serialNumber.serialNo}</div>
              <div className="text-xs text-muted-foreground">{variance.line.model.skuCode}</div>
            </>
          );
        },
        meta: { wrap: true },
      }),
      varianceColumn.display({
        id: "type",
        header: "Variance type",
        enableSorting: true,
        cell: ({ row }) => row.original.varianceType,
      }),
      varianceColumn.display({
        id: "description",
        header: "Description",
        enableSorting: false,
        cell: ({ row }) => row.original.description?.trim() || "—",
        meta: { wrap: true, className: "max-w-64 whitespace-normal" },
      }),
      varianceColumn.display({
        id: "status",
        header: "Status",
        enableSorting: true,
        cell: ({ row }) => (
          <Badge variant="outline">{STOCK_VARIANCE_STATUS_LABELS[row.original.status]}</Badge>
        ),
      }),
      varianceColumn.display({
        id: "sapRef",
        header: "SAP reference",
        enableSorting: true,
        cell: ({ row }) => (
          <span className="font-mono text-xs">
            {sapReference(row.original, sessionStatus)}
          </span>
        ),
      }),
      varianceColumn.display({
        id: "actions",
        header: "Actions",
        enableSorting: false,
        cell: ({ row }) => {
          const variance = row.original;
          const notes = investigationNotes[variance.id];
          return (
            <div className="flex flex-col gap-2">
              {["open", "investigating"].includes(variance.status) ? (
                <>
                  <Input
                    placeholder="Investigation notes"
                    value={notes ?? ""}
                    onChange={(event) =>
                      setInvestigationNotes((prev) => ({
                        ...prev,
                        [variance.id]: event.target.value,
                      }))
                    }
                  />
                  {variance.status === "open" ? (
                    <Button
                      size="sm"
                      disabled={pending}
                      onClick={() => onInvestigate(variance.id, notes ?? "")}
                    >
                      Start investigation
                    </Button>
                  ) : null}
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={pending}
                    onClick={() => onReject(variance.id, notes)}
                  >
                    Reject
                  </Button>
                  {variance.line && recountAllowed && canRecount ? (
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={pending}
                      onClick={() => onRecount(variance.line!.id)}
                    >
                      Recount
                    </Button>
                  ) : null}
                </>
              ) : null}
              {variance.investigationNotes ? (
                <p className="text-xs text-muted-foreground">{variance.investigationNotes}</p>
              ) : null}
            </div>
          );
        },
        meta: { wrap: true },
      }),
    ];
    return cols;
  }, [
    investigationNotes,
    onInvestigate,
    onRecount,
    canRecount,
    onReject,
    pending,
    recountAllowed,
    sessionStatus,
  ]);

  return (
    <Card id="pcount-variance" className="min-w-0 scroll-mt-24 rounded-2xl border-slate-200/80 bg-white shadow-sm">
      <CardHeader>
        <CardTitle>Variance report</CardTitle>
        <CardDescription>
          Investigate or reject differences, then post differences to correct local stock and
          send an inventory posting to SAP when connected.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <DataTable
          chrome="plain"
          data={varianceSort.sorted}
          columns={columns}
          getRowId={(row) => row.id}
          manualSorting
          enableSorting
          sorting={{
            sortKey: varianceSort.sortKey,
            sortDir: varianceSort.sortDir,
            onSort: varianceSort.toggleSort,
          }}
          enableRowSelection
          rowSelection={varianceSelection}
          onRowSelectionChange={setVarianceSelection}
          selectAllLabel="Select all variances"
          getSelectionLabel={(row) => `Select variance ${row.id}`}
          stickyHeader
          empty={varianceSort.sorted.length === 0}
          emptyMessage="No variances yet."
        />
      </CardContent>
    </Card>
  );
}
