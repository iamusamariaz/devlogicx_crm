"use client";

export default function PortalError({ reset }: { error: Error; reset: () => void }) {
  const isLinkIssue = true;
  return (
    <div className="mx-auto max-w-md rounded-xl border border-border bg-surface p-6 text-center shadow-sm">
      <h2 className="text-sm font-semibold">{isLinkIssue ? "Portal unavailable" : "Something went wrong"}</h2>
      <p className="mt-2 text-xs text-muted">
        Your account may not be linked to a client record yet. Please contact your account manager at Devlogicx.
      </p>
      <button onClick={reset} className="mt-4 rounded-lg bg-primary px-4 py-1.5 text-xs font-medium text-white hover:bg-primary-hover">
        Try again
      </button>
    </div>
  );
}
