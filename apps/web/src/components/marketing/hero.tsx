import Link from "next/link";
import { WATCHLIST_PREVIEW_ASSETS, usdFormatter } from "./helpers";
import type { QuoteItem } from "./types";

type HeroProps = {
  quotes: Record<string, QuoteItem>;
  marketOpen: boolean | null;
};

export function Hero({ quotes, marketOpen }: HeroProps) {
  return (
    <section className="mx-auto grid max-w-6xl gap-12 px-6 py-16 lg:grid-cols-[1.15fr_0.85fr] lg:items-center lg:px-8 lg:py-24">
      <div>
        <div className="inline-flex items-center gap-2 rounded-full border border-border bg-surface px-3 py-1 text-xs font-medium text-muted">
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              marketOpen ? "bg-success" : "bg-warning"
            }`}
          />
          {marketOpen === null
            ? "Real-time market intelligence"
            : marketOpen
              ? "US Markets Open · Live Feed"
              : "US Markets Closed · After-Hours Data"}
        </div>

        <h1 className="mt-6 text-4xl font-semibold tracking-tight text-foreground sm:text-5xl lg:text-6xl">
          Track the market with clarity.
        </h1>

        <p className="mt-5 max-w-xl text-base leading-7 text-muted sm:text-lg">
          Live quotes, intraday and multi-year charts, company financials, and
          synced watchlists in one fast workspace.
        </p>

        <div className="mt-8 flex flex-wrap items-center gap-3">
          <Link
            href="/auth/sign-up"
            className="rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground transition hover:opacity-90"
          >
            Start tracking free
          </Link>
          <Link
            href="/dashboard"
            className="rounded-xl border border-border bg-surface px-5 py-3 text-sm font-semibold text-foreground transition hover:bg-surface-2"
          >
            Open dashboard
          </Link>
        </div>
      </div>

      {/* Live Market Snapshot Panel */}
      <div className="rounded-3xl border border-border bg-surface p-5 shadow-2xl shadow-black/20">
        <div className="flex items-center justify-between border-b border-border pb-3.5">
          <span className="text-xs font-semibold uppercase tracking-wider text-muted">
            Market Pulse
          </span>
          <Link
            href="/features"
            className="text-xs font-medium text-primary transition hover:opacity-80"
          >
            Search all tickers →
          </Link>
        </div>

        <div className="mt-2 divide-y divide-border/70">
          {WATCHLIST_PREVIEW_ASSETS.map((asset) => {
            const quote = quotes[asset.symbol];
            const up =
              typeof quote?.percentChange === "number" &&
              quote.percentChange >= 0;

            return (
              <Link
                key={asset.symbol}
                href={`/dashboard/tracking/${asset.symbol}`}
                className="flex items-center justify-between py-3.5 transition hover:opacity-80"
              >
                <div>
                  <div className="text-sm font-semibold text-foreground">
                    {asset.symbol}
                  </div>
                  <div className="text-xs text-muted">{asset.name}</div>
                </div>

                <div className="text-right tabular-nums">
                  <div className="text-sm font-semibold text-foreground">
                    {quote?.price != null
                      ? usdFormatter.format(quote.price)
                      : "—"}
                  </div>
                  <div
                    className={`text-xs font-medium ${
                      quote?.percentChange == null
                        ? "text-muted"
                        : up
                          ? "text-success"
                          : "text-danger"
                    }`}
                  >
                    {quote?.percentChange != null
                      ? `${up ? "+" : ""}${quote.percentChange.toFixed(2)}%`
                      : "—"}
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}