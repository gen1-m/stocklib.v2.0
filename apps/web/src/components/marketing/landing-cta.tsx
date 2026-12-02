import Link from "next/link";

export function LandingCta() {
  return (
    <section className="mx-auto max-w-6xl px-6 py-16 lg:px-8 lg:py-20">
      <div className="flex flex-col items-start justify-between gap-6 rounded-3xl border border-border bg-surface p-8 sm:flex-row sm:items-center lg:p-10">
        <div className="max-w-xl">
          <h2 className="text-2xl font-semibold tracking-tight text-foreground">
            Ready to build your watchlist?
          </h2>
          <p className="mt-2 text-sm leading-6 text-muted">
            Create a free account to save tracked symbols, stream live prices,
            and inspect full historical and intraday charts.
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap gap-3">
          <Link
            href="/auth/sign-up"
            className="rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground transition hover:opacity-90"
          >
            Create account
          </Link>
          <Link
            href="/platform"
            className="rounded-xl border border-border bg-surface-2 px-5 py-2.5 text-sm font-semibold text-foreground transition hover:border-primary/40"
          >
            Data &amp; architecture
          </Link>
        </div>
      </div>
    </section>
  );
}