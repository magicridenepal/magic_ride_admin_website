"use client";

import { forwardRef, useEffect, useState, type InputHTMLAttributes } from "react";
import { Input } from "./primitives";

/** Drop leading zeros while typing ("040" → "40", "00.5" → "0.5"); keep "0", "0." and "-0.". */
export function stripLeadingZeros(text: string): string {
  return text.replace(/^(-?)0+(?=\d)/, "$1");
}

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "type"> & {
  value: number | null | undefined;
  /** Called with the parsed number; an empty field reports `emptyValue` (default 0). */
  onValueChange: (value: number) => void;
  emptyValue?: number;
};

/**
 * Number field that keeps what the user types as text. A plain controlled
 * `<input type="number" value={n}>` can't be cleared (it snaps back to 0) and
 * typing after that 0 gives "040"; this keeps a draft and only re-syncs from
 * `value` when it changes from outside.
 */
export const NumberInput = forwardRef<HTMLInputElement, Props>(function NumberInput(
  { value, onValueChange, emptyValue = 0, onBlur, ...rest },
  ref,
) {
  const shown = value == null || Number.isNaN(value) ? "" : String(value);
  const [draft, setDraft] = useState(shown);

  // Follow outside changes (reset, clamping) but not our own keystrokes
  useEffect(() => {
    setDraft((d) => (d === "" && value === emptyValue) || Number(d) === value ? d : shown);
  }, [shown, value, emptyValue]);

  return (
    <Input
      ref={ref}
      type="number"
      inputMode="decimal"
      value={draft}
      onChange={(e) => {
        const text = stripLeadingZeros(e.target.value);
        setDraft(text);
        if (text === "" || text === "-") onValueChange(emptyValue);
        else if (Number.isFinite(Number(text))) onValueChange(Number(text));
      }}
      onBlur={(e) => {
        setDraft(shown); // show the stored value (after any clamping) once editing ends
        onBlur?.(e);
      }}
      {...rest}
    />
  );
});
