'use client';

import { Lock } from 'lucide-react';
import { useFormState, useFormStatus } from 'react-dom';
import type { UnlockState } from '@/app/blog/actions';

type Action = (prev: UnlockState, form: FormData) => Promise<UnlockState>;

// Password form for a private post or the hidden list. Works without JavaScript too:
// the server action runs on a plain form submit.
export function UnlockForm({ action, title, hint }: { action: Action; title: string; hint: string }) {
  const [state, formAction] = useFormState(action, {});
  return (
    <div className="mx-auto max-w-page px-5 pb-24 pt-16 sm:px-8 md:pt-24">
      <div className="max-w-md">
        <Lock aria-hidden className="h-8 w-8 text-signal" />
        <h1 className="display mt-6 text-[clamp(1.75rem,4vw,2.5rem)] leading-tight">{title}</h1>
        <p className="mt-3 text-muted">{hint}</p>
        <form action={formAction} className="mt-8">
          <label htmlFor="password" className="block text-sm font-medium text-fg">
            Password
          </label>
          <div className="mt-2 flex gap-3">
            <input
              id="password"
              name="password"
              type="password"
              required
              autoFocus
              autoComplete="current-password"
              aria-invalid={state.error ? true : undefined}
              aria-describedby={state.error ? 'password-error' : undefined}
              className="min-h-11 w-full min-w-0 rounded-md border border-field bg-surface px-3 py-2 text-fg focus:border-signal focus:outline-none"
            />
            <Submit />
          </div>
          <p id="password-error" role="alert" className="mt-3 min-h-5 text-sm text-redteam">
            {state.error}
          </p>
        </form>
      </div>
    </div>
  );
}

function Submit() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="min-h-11 shrink-0 rounded-md bg-signal px-4 py-2 font-medium text-bg transition-opacity hover:opacity-90 disabled:opacity-60"
    >
      {pending ? 'Checking…' : 'Unlock'}
    </button>
  );
}
