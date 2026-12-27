"use client";

import { useState, type InputHTMLAttributes } from "react";
import { cx, Input } from "./primitives";

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "type"> & {
  /** Paisa. Empty means "no price", which is not the same as Rs 0. */
  value: number | null | undefined;
  onChange: (paisa: number | null) => void;
};

/** Whole rupees, because these orders are paid in cash. */
export function RupeeInput({ value, onChange, className, ...rest }: Props) {
  const [text, setText] = useState(value == null ? "" : String(Math.round(value / 100)));
  return (
    <div className="relative">
      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs text-subtle">Rs</span>
      <Input
        inputMode="numeric"
        maxLength={6}
        value={text}
        onChange={(e) => {
          const digits = e.target.value.replace(/\D/g, "").replace(/^0+(?=\d)/, "");
          setText(digits);
          onChange(digits === "" ? null : Number(digits) * 100);
        }}
        className={cx("tabular pl-8", className)}
        {...rest}
      />
    </div>
  );
}
