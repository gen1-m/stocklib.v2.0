import Link from "next/link";
import { LiveMarketPreview } from "@/components/marketing/live-market-preview";
import {
  WATCHLIST_PREVIEW_ASSETS,
  buildCandleBars,
  getFeaturesShowcaseData,
  usdFormatter,
} from "@/components/marketing/helpers";

export default async function FeaturesPage() {
  const showcase = await getFeaturesShowcaseData();

  const latestCandle =
    showcase.nvdaCandles[showcase.nvdaCandles.length - 1] ?? null;
  const latestCandleUp = latestCandle
    ? latestCandle.close >= latestCandle.open
    : true;
  const candleBars = buildCandleBars(showcase.nvdaCandles);

  const consensus = showcase.aaplConsensus ?? {
    strongBuy: 18,
    buy: 12,
    hold: 7,
    sell: 3,
    label: "Strong Buy",
  };
  const consensusTotal = Math.max(
    consensus.strongBuy + consensus.buy + consensus.hold + consensus.sell,
    1
  );

  return (
    <main className="min-h-full bg-background">
      <div className="mx-auto w-full max-w-6xl px-6 py-14 lg:px-8 lg:py-20">
        {/* Header */}
        <div className="max-w-2xl">
          <h1 className="text-3xl font-semibold tracking-tight text-foreground sm:text-5xl">
            Built for active market tracking.
          </h1>
          <p className="mt-4 text-base leading-7 text-muted">
            Real-time quotes, intraday candlestick charts, and fundamental
            snapshots in one fast workspace.
          </p>
        </div>

        {/* Interactive Live Widget */}
        <div className="mt-10">
          <LiveMarketPreview />
        </div>

        {/* Live Product Previews */}
        <div className="mt-20 space-y-20">
          {/* Section 1: Dual Charting */}
          <section className="grid items-center gap-10 lg:grid-cols-[1fr_1.15fr]">
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-primary">
                Charting
              </span>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
                Switch between long-term trends and intraday candles.
              </h2>
              <p className="mt-4 text-sm leading-6 text-muted">
                Inspect multi-year performance on an area curve or switch to
                Day Trading mode for 1m, 5m, and 15m candlesticks with previous
                close, session high, and session low levels plotted
                automatically.
              </p>
              <ul className="mt-6 space-y-2.5 text-sm text-foreground">
                <li className="flex items-center gap-2.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-primary" />
                  1D, 5D, 1M, 6M, 1Y, 5Y, and MAX timeframes
                </li>
                <li className="flex items-center gap-2.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-primary" />
                  Color-coded OHLCV crosshair readout and volume histogram
                </li>
              </ul>
            </div>

            {/* Live NVDA Chart UI Preview */}
            <div className="rounded-2xl border border-border bg-surface p-5">
              <div className="flex items-center justify-between border-b border-border pb-4">
                <div className="flex items-center gap-2.5">
                  <span className="text-sm font-semibold text-foreground">
                    NVDA
                  </span>
                  {showcase.nvdaPercentChange != null && (
                    <span
                      className={`rounded-md px-2 py-0.5 text-xs font-medium tabular-nums ${
                        showcase.nvdaPercentChange >= 0
                          ? "bg-success/15 text-success"
                          : "bg-danger/15 text-danger"
                      }`}
                    >
                      {showcase.nvdaPercentChange >= 0 ? "+" : ""}
                      {showcase.nvdaPercentChange.toFixed(2)}%
                    </span>
                  )}
                </div>
                <div className="inline-flex rounded-lg border border-border bg-surface-2 p-0.5 text-xs">
                  <span className="rounded-md px-2.5 py-1 text-muted">
                    General
                  </span>
                  <span className="rounded-md bg-primary px-2.5 py-1 font-medium text-primary-foreground">
                    Day trading
                  </span>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums text-muted">
                {latestCandle ? (
                  <div className="flex flex-wrap gap-3">
                    <span>
                      O{" "}
                      <strong
                        className={
                          latestCandleUp ? "text-success" : "text-danger"
                        }
                      >
                        {usdFormatter.format(latestCandle.open)}
                      </strong>
                    </span>
                    <span>
                      H{" "}
                      <strong
                        className={
                          latestCandleUp ? "text-success" : "text-danger"
                        }
                      >
                        {usdFormatter.format(latestCandle.high)}
                      </strong>
                    </span>
                    <span>
                      L{" "}
                      <strong
                        className={
                          latestCandleUp ? "text-success" : "text-danger"
                        }
                      >
                        {usdFormatter.format(latestCandle.low)}
                      </strong>
                    </span>
                    <span>
                      C{" "}
                      <strong
                        className={
                          latestCandleUp ? "text-success" : "text-danger"
                        }
                      >
                        {usdFormatter.format(latestCandle.close)}
                      </strong>
                    </span>
                  </div>
                ) : (
                  <span>Latest session candles</span>
                )}
                <span className="rounded bg-surface-2 px-2 py-0.5 text-[11px]">
                  {showcase.nvdaIntervalLabel}
                </span>
              </div>

              {/* Live Candlestick Bars */}
              <div className="mt-5 flex h-44 items-end justify-between gap-2 rounded-xl border border-border/70 bg-surface-2/60 px-4 pb-4 pt-6">
                {candleBars.map((bar, idx) => (
                  <div
                    key={idx}
                    className="flex h-full flex-1 flex-col items-center justify-end"
                  >
                    <div
                      style={{ height: bar.h, marginBottom: bar.mb }}
                      className={`w-full max-w-3.5 rounded-sm ${
                        bar.up ? "bg-success" : "bg-danger"
                      }`}
                    />
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* Section 2: Watchlists & Streaming */}
          <section className="grid items-center gap-10 lg:grid-cols-[1.15fr_1fr]">
            {/* Live Watchlist Table Preview */}
            <div className="order-2 rounded-2xl border border-border bg-surface p-5 lg:order-1">
              <div className="flex items-center justify-between border-b border-border pb-4">
                <span className="text-sm font-semibold text-foreground">
                  Default Watchlist
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 text-xs ${
                    showcase.marketOpen ? "text-success" : "text-muted"
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      showcase.marketOpen ? "bg-success" : "bg-warning"
                    }`}
                  />
                  {showcase.marketOpen ? "Live stream" : "Market closed"}
                </span>
              </div>

              <div className="mt-3 divide-y divide-border/70 text-sm">
                {WATCHLIST_PREVIEW_ASSETS.map((asset) => {
                  const quote = showcase.watchlistQuotes[asset.symbol];
                  const up =
                    typeof quote?.percentChange === "number" &&
                    quote.percentChange >= 0;

                  return (
                    <div
                      key={asset.symbol}
                      className="flex items-center justify-between py-3"
                    >
                      <div>
                        <div className="font-semibold text-foreground">
                          {asset.symbol}
                        </div>
                        <div className="text-xs text-muted">{asset.name}</div>
                      </div>
                      <div className="text-right tabular-nums">
                        <div className="font-medium text-foreground">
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
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="order-1 lg:order-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-primary">
                Watchlists &amp; Streaming
              </span>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
                Keep your core tickers synced and live.
              </h2>
              <p className="mt-4 text-sm leading-6 text-muted">
                Build a personal watchlist stored in your account. Prices stay
                fresh through WebSocket rooms during market hours and
                automatically reconcile stale entries on load.
              </p>
              <ul className="mt-6 space-y-2.5 text-sm text-foreground">
                <li className="flex items-center gap-2.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-primary" />
                  Instant search and one-click symbol tracking
                </li>
                <li className="flex items-center gap-2.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-primary" />
                  Automatic stale-price refresh when markets reopen
                </li>
              </ul>
            </div>
          </section>

          {/* Section 3: Fundamentals & News */}
          <section className="grid items-center gap-10 lg:grid-cols-[1fr_1.15fr]">
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-primary">
                Company Context
              </span>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
                Financial ratios, analyst ratings, and headlines side by side.
              </h2>
              <p className="mt-4 text-sm leading-6 text-muted">
                Every symbol page pairs price action with 52-week ranges, P/E
                ratios, dividend yield, analyst buy/sell consensus, SEC filing
                metadata, and recent company news.
              </p>
            </div>

            {/* Live AAPL Metrics & Consensus Preview */}
            <div className="rounded-2xl border border-border bg-surface p-5">
              <div className="mb-3 flex items-center justify-between text-xs text-muted">
                <span className="font-semibold text-foreground">
                  AAPL · Fundamentals
                </span>
                <span>Live provider metrics</span>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[
                  {
                    label: "52W High",
                    value:
                      showcase.aaplMetrics.high52W != null
                        ? usdFormatter.format(showcase.aaplMetrics.high52W)
                        : "—",
                  },
                  {
                    label: "52W Low",
                    value:
                      showcase.aaplMetrics.low52W != null
                        ? usdFormatter.format(showcase.aaplMetrics.low52W)
                        : "—",
                  },
                  {
                    label: "P/E Ratio",
                    value:
                      showcase.aaplMetrics.peRatio != null
                        ? showcase.aaplMetrics.peRatio.toFixed(1)
                        : "—",
                  },
                  {
                    label: "Div Yield",
                    value:
                      showcase.aaplMetrics.divYield != null
                        ? `${showcase.aaplMetrics.divYield.toFixed(2)}%`
                        : "—",
                  },
                ].map((metric) => (
                  <div
                    key={metric.label}
                    className="rounded-xl border border-border/80 bg-surface-2 p-3.5"
                  >
                    <div className="text-[11px] uppercase tracking-wider text-muted">
                      {metric.label}
                    </div>
                    <div className="mt-1.5 text-lg font-semibold tabular-nums text-foreground">
                      {metric.value}
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-4 rounded-xl border border-border/80 bg-surface-2 p-4">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-foreground">
                    Analyst Consensus (AAPL)
                  </span>
                  <span className="font-semibold text-success">
                    {consensus.label}
                  </span>
                </div>
                <div className="mt-3 flex h-2 overflow-hidden rounded-full bg-background">
                  <div
                    style={{
                      width: `${(consensus.strongBuy / consensusTotal) * 100}%`,
                    }}
                    className="bg-success"
                  />
                  <div
                    style={{
                      width: `${(consensus.buy / consensusTotal) * 100}%`,
                    }}
                    className="bg-success/60"
                  />
                  <div
                    style={{
                      width: `${(consensus.hold / consensusTotal) * 100}%`,
                    }}
                    className="bg-warning"
                  />
                  <div
                    style={{
                      width: `${(consensus.sell / consensusTotal) * 100}%`,
                    }}
                    className="bg-danger"
                  />
                </div>
                <div className="mt-2 flex justify-between text-[11px] text-muted tabular-nums">
                  <span>Strong Buy {consensus.strongBuy}</span>
                  <span>Buy {consensus.buy}</span>
                  <span>Hold {consensus.hold}</span>
                  <span>Sell {consensus.sell}</span>
                </div>
              </div>
            </div>
          </section>
        </div>

        {/* Single Clean Footer CTA */}
        <div className="mt-20 flex flex-col items-start justify-between gap-6 border-t border-border pt-10 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-xl font-semibold text-foreground">
              Start tracking your watchlist.
            </h2>
            <p className="mt-1 text-sm text-muted">
              Free account with real-time quotes, intraday charts, and company
              fundamentals.
            </p>
          </div>
          <Link
            href="/auth/sign-up"
            className="inline-flex shrink-0 items-center justify-center rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground transition hover:opacity-90"
          >
            Create free account
          </Link>
        </div>
      </div>
    </main>
  );
}