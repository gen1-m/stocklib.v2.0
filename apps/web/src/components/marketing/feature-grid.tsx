import Link from "next/link";

const capabilities = [
  {
    label: "Charting",
    title: "General & day-trading charts",
    description:
      "Switch between multi-year area curves and 1m, 5m, or 15m intraday candlesticks with previous close, day high, and day low levels.",
    href: "/features",
    linkText: "Explore charting",
  },
  {
    label: "Streaming",
    title: "Real-time watchlist sync",
    description:
      "Follow your core symbols with edge WebSocket price updates during market hours and automatic stale-quote reconciliation.",
    href: "/platform",
    linkText: "See how data updates",
  },
  {
    label: "Research",
    title: "Fundamentals & consensus",
    description:
      "Review 52-week ranges, P/E ratios, dividend yield, analyst buy/sell breakdowns, and recent company headlines on every ticker.",
    href: "/features",
    linkText: "View live preview",
  },
];

export function FeatureGrid() {
  return (
    <section className="mx-auto max-w-6xl px-6 py-16 lg:px-8">
      <div className="max-w-2xl">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">
          Capabilities
        </p>
        <h2 className="mt-2.5 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
          Everything needed to follow a ticker, nothing in the way.
        </h2>
      </div>

      <div className="mt-8 grid gap-6 md:grid-cols-3">
        {capabilities.map((item) => (
          <article
            key={item.title}
            className="flex flex-col justify-between rounded-2xl border border-border bg-surface p-6"
          >
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-muted">
                {item.label}
              </span>
              <h3 className="mt-3 text-lg font-semibold text-foreground">
                {item.title}
              </h3>
              <p className="mt-2.5 text-sm leading-6 text-muted">
                {item.description}
              </p>
            </div>

            <div className="mt-6 pt-4 border-t border-border/70">
              <Link
                href={item.href}
                className="text-xs font-semibold text-primary transition hover:opacity-80"
              >
                {item.linkText} →
              </Link>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}