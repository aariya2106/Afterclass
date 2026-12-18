"use client";

import { deleteAccount, signOut } from "./actions";

export default function AccountActions() {
  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row">
        <form action={signOut}>
          <button
            type="submit"
            className="w-full rounded-lg border border-border-subtle bg-bg-olive px-5 py-2.5 text-xs font-bold text-text-primary transition hover:border-accent-mint"
          >
            Log out
          </button>
        </form>

        <form
          action={deleteAccount}
          onSubmit={(event) => {
            const confirmed = window.confirm(
              "Are you absolutely sure? This will permanently delete your account. This action cannot be undone."
            );

            if (!confirmed) event.preventDefault();
          }}
        >
          <button
            type="submit"
            className="w-full rounded-lg border border-red-400/40 bg-red-500/10 px-5 py-2.5 text-xs font-bold text-red-300 transition hover:bg-red-500/20"
          >
            Delete account permanently
          </button>
        </form>
      </div>

      <p className="text-[10px] leading-5 text-text-muted">
        Permanently deleting your account cannot be undone. Your associated
        study data will also be deleted where database cascading rules are configured.
      </p>
    </div>
  );
}
