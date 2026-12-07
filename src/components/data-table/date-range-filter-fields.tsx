"use client";

import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  datePeriodRange,
  hasDateRangeFilter,
  matchDatePeriodPreset,
  type DatePeriodPreset,
  type DateRangeFilter,
} from "@/utils/date-range-filter";

type PeriodChoice = "ALL" | DatePeriodPreset | "CUSTOM";

/** Typing a date passes through partial values (year 0002…); wait for a pause. */
const DATE_INPUT_DEBOUNCE_MS = 500;

const PERIOD_CHOICES: ReadonlyArray<{ value: PeriodChoice; label: string }> = [
  { value: "ALL", label: "All dates" },
  { value: "THIS_MONTH", label: "This month" },
  { value: "LAST_MONTH", label: "Last month" },
  { value: "CUSTOM", label: "Custom" },
];

function periodChoiceFor(range: DateRangeFilter): PeriodChoice {
  if (!hasDateRangeFilter(range)) return "ALL";
  return matchDatePeriodPreset(range) ?? "CUSTOM";
}

interface DateRangeFilterFieldsProps {
  /** Fieldset legend, e.g. "Transaction date". */
  legend: string;
  /** Prefix for the From / To input ids. */
  idPrefix: string;
  /** Applied range, already parsed from the address bar. */
  value: DateRangeFilter;
  /** Called with the next range; the caller writes it to the address bar. */
  onChange: (next: DateRangeFilter) => void;
  disabled?: boolean;
}

/**
 * Period presets (All, This month, Last month, Custom) with From / To boxes for Custom.
 * Typed dates apply after a short pause; presets apply at once.
 */
export function DateRangeFilterFields({
  legend,
  idPrefix,
  value,
  onChange,
  disabled = false,
}: DateRangeFilterFieldsProps) {
  const appliedChoice = periodChoiceFor(value);
  const appliedFrom = value.from ?? "";
  const appliedTo = value.to ?? "";
  const appliedKey = `${appliedFrom}|${appliedTo}`;

  const [customOpen, setCustomOpen] = useState(appliedChoice === "CUSTOM");
  const [draft, setDraft] = useState({ from: appliedFrom, to: appliedTo });
  const [draftKey, setDraftKey] = useState(appliedKey);
  if (draftKey !== appliedKey) {
    // The address changed (preset, clear, back): show the applied dates.
    setDraftKey(appliedKey);
    setDraft({ from: appliedFrom, to: appliedTo });
    // Cleared from outside (Clear filters, back): close the Custom boxes.
    if (!appliedFrom && !appliedTo) setCustomOpen(false);
  }
  // "Custom" opens the date boxes before any date is applied, and keeps them open over a preset.
  const activeChoice: PeriodChoice = customOpen ? "CUSTOM" : appliedChoice;

  useEffect(() => {
    if (draft.from === appliedFrom && draft.to === appliedTo) return;
    const handle = window.setTimeout(() => {
      onChange({ from: draft.from || undefined, to: draft.to || undefined });
    }, DATE_INPUT_DEBOUNCE_MS);
    return () => window.clearTimeout(handle);
  }, [appliedFrom, appliedTo, draft, onChange]);

  function choosePeriod(choice: PeriodChoice) {
    if (choice === "CUSTOM") {
      setCustomOpen(true);
      return;
    }
    setCustomOpen(false);
    onChange(choice === "ALL" ? {} : datePeriodRange(choice));
  }

  return (
    <>
      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">{legend}</legend>
        <div className="flex flex-wrap gap-2" role="group" aria-label={`${legend} period`}>
          {PERIOD_CHOICES.map((choice) => (
            <Button
              key={choice.value}
              type="button"
              size="sm"
              variant={activeChoice === choice.value ? "default" : "outline"}
              aria-pressed={activeChoice === choice.value}
              className="max-sm:h-11"
              disabled={disabled}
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
            <Label htmlFor={`${idPrefix}-from`}>From</Label>
            <Input
              id={`${idPrefix}-from`}
              type="date"
              className="max-sm:h-11"
              value={draft.from}
              max={draft.to || undefined}
              onChange={(event) => {
                const from = event.target.value;
                setDraft((current) => ({ ...current, from }));
              }}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor={`${idPrefix}-to`}>To</Label>
            <Input
              id={`${idPrefix}-to`}
              type="date"
              className="max-sm:h-11"
              value={draft.to}
              min={draft.from || undefined}
              onChange={(event) => {
                const to = event.target.value;
                setDraft((current) => ({ ...current, to }));
              }}
            />
          </div>
        </div>
      ) : null}
    </>
  );
}
