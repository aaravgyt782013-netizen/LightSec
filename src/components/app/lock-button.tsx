'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { LogOut } from 'lucide-react';

export function LockButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        try {
          await fetch('/api/auth/logout', { method: 'POST' });
          router.replace('/app/login');
          router.refresh();
        } finally {
          setBusy(false);
        }
      }}
      className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-ink-600 bg-ink-900/70 px-2.5 py-1.5 text-[11px] font-medium text-mist-300 transition-colors hover:border-ink-500 hover:text-mist-100"
    >
      <LogOut className="h-3 w-3" />
      Lock dashboard
    </button>
  );
}
