'use client';

import { Download } from 'lucide-react';

export default function PrintButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="inline-flex min-h-11 items-center gap-2 rounded-md bg-signal px-5 py-2.5 text-sm font-semibold text-bg hover:bg-fg"
    >
      <Download aria-hidden className="h-4 w-4" />
      Save as PDF
    </button>
  );
}
