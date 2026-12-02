"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  PRESET_SYMBOLS,
  calculateRangePercent,
  usdFormatter,
} from "./helpers";
import type { MarketStatus, QuoteItem, SearchAsset } from "./types";

export function LiveMarketPreview() {
  const baseUrl = process.env.NEXT_PUBLIC_REALTIME_URL;

  const [selectedSymbol, setSelectedSymbol] = useState<string>("AAPL");
  const [quotes, setQuotes] = useState<Record<string, QuoteItem>>({});
  const [marketStatus, setMarketStatus] = useState<MarketStatus | null>(null);
  const [loading, setLoading] = useState<boolean>(() => Boolean(baseUrl));

  const [query, setQuery] = useState<string>("");
  const [searchResults, setSearchResults] = useState<SearchAsset[]>([]);
  const [searching, setSearching] = useState<boolean>(false);

  // Fetch preset quotes + US market status
  useEffect(() => {
    if (!baseUrl) return;

    const controller = new AbortController();

    async function loadInitial() {
      try {
        const [quotesRes, statusRes] = await Promise.all([
          fetch(`${baseUrl}/quotes?symbols=${PRESET_SYMBOLS.join(",")}`, {
            signal: controller.signal,
          }),
          fetch(`${baseUrl}/market-status?exchange=US`, {
            signal: controller.signal,
          }),
        ]);

        if (quotesRes.ok) {
          const data = (await quotesRes.json()) as { quotes?: QuoteItem[] };
          const map: Record<string, QuoteItem> = {};
          for (const item of data.quotes ?? []) {
            map[item.symbol] = item;
          }
          setQuotes((prev) => ({ ...prev, ...map }));
        }

        if (statusRes.ok) {
          const status = (await statusRes.json()) as MarketStatus;
          setMarketStatus(status);
        }
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          console.error("Failed to load live market preview:", err);
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    loadInitial();
    return () => controller.abort();
  }, [baseUrl]);

  // Fetch quote on demand when a searched symbol is selected
  useEffect(() => {
    if (!baseUrl || quotes[selectedSymbol]) return;

    const controller = new AbortController();

    async function loadSelectedQuote() {
      setLoading(true);
      try {
        const res = await fetch(
          `${baseUrl}/quotes?symbols=${encodeURIComponent(selectedSymbol)}`,
          { signal: controller.signal }
        );
        if (res.ok) {
          const data = (await res.json()) as { quotes?: QuoteItem[] };
          const item = data.quotes?.[0];
          if (item) {
            setQuotes((prev) => ({ ...prev, [item.symbol]: item }));
          }
        }
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          console.error(err);
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    loadSelectedQuote();
    return () => controller.abort();
  }, [baseUrl, selectedSymbol, quotes]);

  // Debounced live symbol search
  useEffect(() => {
    const trimmed = query.trim();
    if (!baseUrl || !trimmed) return;

    const controller = new AbortController();

    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await fetch(
          `${baseUrl}/search?q=${encodeURIComponent(trimmed)}`,
          { signal: controller.signal }
        );
        if (res.ok) {
          const data = (await res.json()) as { assets?: SearchAsset[] };
          setSearchResults((data.assets ?? []).slice(0, 5));
        }
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          console.error(err);
        }
      } finally {
        if (!controller.signal.aborted) {
          setSearching(false);
        }
      }
    }, 300);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [baseUrl, query]);

  const handleQueryChange = (value: string) => {
    setQuery(value);
    if (!value.trim()) {
      setSearchResults([]);
      setSearching(false);
    }
  };

  const activeQuote = quotes[selectedSymbol];
  const isPositive =
    typeof activeQuote?.percentChange === "number" &&
    activeQuote.percentChange >= 0;
  const rangePercent = calculateRangePercent(activeQuote);
  const hasQuery = query.trim().length > 0;

  return (
    <section className="rounded-3xl border border-border bg-surface p-6 lg:p-8">
      <div className="flex flex-col justify-between gap-4 border-b border-border pb-6 lg:flex-row lg:items-center">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">
              Live Sandbox
            </span>
            {marketStatus && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-2 px-2.5 py-0.5 text-[11px] font-medium text-muted">
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    marketStatus.isOpen ? "bg-success" : "bg-warning"
                  }`}
                />
                US Market {marketStatus.isOpen ? "Open" : "Closed"}
              </span>
            )}
          </div>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight text-foreground">
            Test live quotes and symbol search
          </h2>
        </div>

        {/* Live Search Box */}
        <div className="relative w-full lg:w-72">
          <input
            type="text"
            value={query}
            onChange={(e) => handleQueryChange(e.target.value)}
            placeholder="Search any ticker (e.g. AMD, BTC)..."
            aria-label="Search market symbols"
            className="w-full rounded-xl border border-border bg-surface-2 px-3.5 py-2 text-sm text-foreground placeholder:text-muted focus:border-primary focus:outline-none"
          />

          {hasQuery && (searching || searchResults.length > 0) && (
            <div className="absolute right-0 top-full z-30 mt-2 w-full overflow-hidden rounded-2xl border border-border bg-surface-2 shadow-2xl">
              {searching ? (
                <div className="px-4 py-3 text-xs text-muted">
                  Searching symbols...
                </div>
              ) : (
                searchResults.map((item) => (
                  <button
                    key={item.symbol}
                    type="button"
                    onClick={() => {
                      setSelectedSymbol(item.symbol);
                      setQuery("");
                      setSearchResults([]);
                      setSearching(false);
                    }}
                    className="flex w-full items-center justify-between gap-3 border-b border-border/60 px-4 py-2.5 text-left transition last:border-b-0 hover:bg-primary/10"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-foreground">
                        {item.displaySymbol || item.symbol}
                      </div>
                      <div className="truncate text-[11px] text-muted">
                        {item.description}
                      </div>
                    </div>
                    <span className="shrink-0 rounded-md border border-border px-1.5 py-0.5 text-[10px] text-muted">
                      {item.type || "Equity"}
                    </span>
                  </button>
                ))
              )}
            </div>
          )}
        </div>
      </div>

      {/* Preset Ticker Tabs */}
      <div className="mt-6 flex flex-wrap items-center gap-2">
        {PRESET_SYMBOLS.map((sym) => {
          const item = quotes[sym];
          const up =
            typeof item?.percentChange === "number" && item.percentChange >= 0;
          const active = selectedSymbol === sym;

          return (
            <button
              key={sym}
              type="button"
              onClick={() => setSelectedSymbol(sym)}
              className={`flex items-center gap-2.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                active
                  ? "border-primary/50 bg-primary/15 text-foreground"
                  : "border-border bg-surface-2 text-muted hover:text-foreground"
              }`}
            >
              <span>{sym}</span>
              {typeof item?.percentChange === "number" && (
                <span className={up ? "text-success" : "text-danger"}>
                  {up ? "+" : ""}
                  {item.percentChange.toFixed(2)}%
                </span>
              )}
            </button>
          );
        })}

        {!PRESET_SYMBOLS.includes(selectedSymbol) && (
          <span className="inline-flex items-center gap-2 rounded-xl border border-primary/50 bg-primary/15 px-3.5 py-2 text-xs font-semibold text-foreground">
            {selectedSymbol}
          </span>
        )}
      </div>

      {/* Active Quote Card */}
      <div className="mt-6 grid gap-6 rounded-2xl border border-border/80 bg-surface-2 p-6 lg:grid-cols-[1.2fr_1fr]">
        <div>
          <div className="text-xs font-semibold uppercase tracking-[0.18em] text-muted">
            {selectedSymbol} · Live Snapshot
          </div>

          <div className="mt-3 flex flex-wrap items-baseline gap-3">
            <span className="text-4xl font-semibold tracking-tight text-foreground tabular-nums">
              {loading && !activeQuote
                ? "Loading..."
                : activeQuote?.price != null
                  ? usdFormatter.format(activeQuote.price)
                  : "—"}
            </span>

            {activeQuote?.percentChange != null && (
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-semibold tabular-nums ${
                  isPositive
                    ? "bg-success/15 text-success"
                    : "bg-danger/15 text-danger"
                }`}
              >
                {isPositive ? "+" : ""}
                {activeQuote.change != null
                  ? `${usdFormatter.format(activeQuote.change)} · `
                  : ""}
                {isPositive ? "+" : ""}
                {activeQuote.percentChange.toFixed(2)}%
              </span>
            )}
          </div>

          {/* Intraday Low - High Range Bar */}
          <div className="mt-6">
            <div className="flex justify-between text-xs tabular-nums text-muted">
              <span>
                Day Low:{" "}
                <strong className="text-foreground">
                  {activeQuote?.low != null
                    ? usdFormatter.format(activeQuote.low)
                    : "—"}
                </strong>
              </span>
              <span>
                Day High:{" "}
                <strong className="text-foreground">
                  {activeQuote?.high != null
                    ? usdFormatter.format(activeQuote.high)
                    : "—"}
                </strong>
              </span>
            </div>

            <div className="relative mt-2 h-2 w-full rounded-full bg-background">
              <div
                className="h-2 rounded-full bg-primary transition-all duration-300"
                style={{ width: `${rangePercent}%` }}
              />
            </div>
          </div>
        </div>

        <div className="flex flex-col justify-between gap-4 border-t border-border pt-4 lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
          <div className="grid grid-cols-2 gap-3 text-sm">
            <div className="rounded-xl border border-border/70 bg-surface p-3">
              <div className="text-xs text-muted">Open</div>
              <div className="mt-1 font-semibold tabular-nums text-foreground">
                {activeQuote?.open != null
                  ? usdFormatter.format(activeQuote.open)
                  : "—"}
              </div>
            </div>

            <div className="rounded-xl border border-border/70 bg-surface p-3">
              <div className="text-xs text-muted">Prev Close</div>
              <div className="mt-1 font-semibold tabular-nums text-foreground">
                {activeQuote?.previousClose != null
                  ? usdFormatter.format(activeQuote.previousClose)
                  : "—"}
              </div>
            </div>
          </div>

          <Link
            href="/auth/sign-up"
            className="inline-flex items-center justify-center rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition hover:opacity-90"
          >
            Open full charts &amp; financials for {selectedSymbol}
          </Link>
        </div>
      </div>
    </section>
  );
}