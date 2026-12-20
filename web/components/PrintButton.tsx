"use client";

export function PrintButton({ label = "Save as PDF / Print" }: { label?: string }) {
  return (
    <button type="button" className="btn small ghost no-print" onClick={() => window.print()}>
      {label}
    </button>
  );
}
