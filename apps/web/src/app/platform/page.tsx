import Link from "next/link";
import { getPlatformTelemetry } from "@/components/marketing/helpers";

export default async function PlatformPage() {
  const telemetry = await getPlatformTelemetry();

  const dataPipelines = [
    {
      stream: "Real-Time Quotes & Trades",
      source: "Finnhub + Edge Streaming",
      cadence: "Live stream / 15s snapshot sync",
      coverage: "Active session prices, daily range & volume",
    },
    {
      stream: "Intraday Candles",
      source: "Twelve Data",
      cadence: "1m, 5m, 15m · 60s refresh",
      coverage: "1D & 5D day-trading sessions",
    },
    {
      stream: "Historical Price Series",
      source: "Twelve Data",
      cadence: "Daily & weekly bars · 1h refresh",
      coverage: "1M, 6M, 1Y, 5Y & MAX ranges",
    },
    {
      stream: "Fundamentals & Consensus",
      source: "Finnhub",
      cadence: "6h financial metrics · 1h ratings",
      coverage: "Valuation ratios, 52W range & analyst consensus",
    },
    {
      stream: "Company Profiles & News",
      source: "Finnhub",
      cadence: "24h profile · 2m news feed",
      coverage: "Exchange metadata, sector & latest headlines",
    },
  ];

  return (
    <main className="min-h-full bg-background">
      <div className="mx-auto w-full max-w-6xl px-6 py-14 lg:px-8 lg:py-20">
        {/* Header */}
        <div className="max-w-2xl">
          <h1 className="text-3xl font-semibold tracking-tight text-foreground sm:text-5xl">
            Platform &amp; Data Architecture
          </h1>
          <p className="mt-4 text-base leading-7 text-muted">
            How Stocklib ingests market feeds, streams updates at the edge, and
            keeps watchlists synchronized.
          </p>
        </div>

        {/* Live Status Strip */}
        <section className="mt-10 grid divide-y divide-border overflow-hidden rounded-2xl border border-border bg-surface sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          <div className="p-6">
            <div className="text-xs font-medium uppercase tracking-wider text-muted">
              Market Data Service
            </div>
            <div className="mt-2 flex items-center gap-2 text-lg font-semibold text-foreground">
              <span
                className={`h-2.5 w-2.5 rounded-full ${
                  telemetry.apiOnline ? "bg-success" : "bg-danger"
                }`}
              />
              {telemetry.apiOnline ? "Operational" : "Offline"}
            </div>
          </div>

          <div className="p-6">
            <div className="text-xs font-medium uppercase tracking-wider text-muted">
              {telemetry.exchange} Market Session
            </div>
            <div className="mt-2 text-lg font-semibold text-foreground">
              {telemetry.marketOpen === null
                ? "Unavailable"
                : telemetry.marketOpen
                  ? "Open"
                  : "Closed"}
              {telemetry.holiday ? ` (${telemetry.holiday})` : ""}
            </div>
          </div>

          <div className="p-6">
            <div className="text-xs font-medium uppercase tracking-wider text-muted">
              Infrastructure
            </div>
            <div className="mt-2 text-lg font-semibold text-foreground">
              Cloudflare Edge + Supabase
            </div>
          </div>
        </section>

        {/* Data Feeds & Refresh Cadence Table */}
        <section className="mt-14">
          <h2 className="text-xl font-semibold tracking-tight text-foreground">
            Data Feeds &amp; Refresh Cadence
          </h2>
          <p className="mt-1.5 text-sm text-muted">
            Every data stream is cached at the edge to balance live accuracy
            with consistent performance.
          </p>

          <div className="mt-6 overflow-x-auto rounded-2xl border border-border bg-surface">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-border bg-surface-2 text-xs uppercase tracking-wider text-muted">
                  <th className="px-5 py-3.5 font-semibold">Data Stream</th>
                  <th className="px-5 py-3.5 font-semibold">Provider</th>
                  <th className="px-5 py-3.5 font-semibold">Refresh Cadence</th>
                  <th className="px-5 py-3.5 font-semibold">Coverage</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
                {dataPipelines.map((row) => (
                  <tr key={row.stream} className="hover:bg-surface-2/50">
                    <td className="px-5 py-4 font-medium text-foreground">
                      {row.stream}
                    </td>
                    <td className="px-5 py-4 text-muted">{row.source}</td>
                    <td className="px-5 py-4 text-muted">{row.cadence}</td>
                    <td className="px-5 py-4 text-muted">{row.coverage}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* System Architecture Breakdown */}
        <section className="mt-14 grid gap-6 md:grid-cols-2">
          <div className="rounded-2xl border border-border bg-surface p-6">
            <h3 className="text-base font-semibold text-foreground">
              Low-Latency Edge Streaming
            </h3>
            <p className="mt-2.5 text-sm leading-6 text-muted">
              Live price updates are multiplexed at the edge over persistent
              WebSocket rooms so active watchlists update in real time without
              polling overhead.
            </p>
          </div>

          <div className="rounded-2xl border border-border bg-surface p-6">
            <h3 className="text-base font-semibold text-foreground">
              Synced Personal Watchlists
            </h3>
            <p className="mt-2.5 text-sm leading-6 text-muted">
              Your tracked tickers and cached snapshots are isolated per account
              with row-level security and automatically reconciled whenever
              quotes become stale.
            </p>
          </div>
        </section>

        {/* Single Clean Footer Link */}
        <div className="mt-16 flex flex-col items-start justify-between gap-4 border-t border-border pt-8 sm:flex-row sm:items-center">
          <p className="text-sm text-muted">
            Want to test live quotes and search before signing up?
          </p>
          <div className="flex gap-3">
            <Link
              href="/features"
              className="inline-flex items-center justify-center rounded-xl border border-border bg-surface px-4 py-2 text-sm font-semibold text-foreground transition hover:bg-surface-2"
            >
              Interactive preview
            </Link>
            <Link
              href="/auth/sign-up"
              className="inline-flex items-center justify-center rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition hover:opacity-90"
            >
              Sign up
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}