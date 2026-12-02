import type {
  CandleBar,
  HistoricalCandle,
  QuoteItem,
  RecommendationTrendItem,
  ShowcaseData,
  TelemetrySnapshot,
} from "./types";

export const PRESET_SYMBOLS = ["AAPL", "NVDA", "MSFT", "TSLA"];

export const WATCHLIST_PREVIEW_ASSETS = [
  { symbol: "AAPL", name: "Apple Inc." },
  { symbol: "MSFT", name: "Microsoft Corp." },
  { symbol: "TSLA", name: "Tesla, Inc." },
  { symbol: "AMZN", name: "Amazon.com, Inc." },
];

export const usdFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function pickMetricNumber(
  metric: Record<string, unknown> | undefined,
  keys: string[]
): number | null {
  if (!metric) return null;
  for (const key of keys) {
    const val = metric[key];
    if (typeof val === "number" && Number.isFinite(val)) {
      return val;
    }
  }
  return null;
}

export function buildCandleBars(candles: HistoricalCandle[]): CandleBar[] {
  if (candles.length === 0) {
    return [
      { h: "38%", mb: "14%", up: false },
      { h: "46%", mb: "10%", up: true },
      { h: "32%", mb: "24%", up: false },
      { h: "54%", mb: "22%", up: true },
      { h: "48%", mb: "34%", up: true },
      { h: "28%", mb: "40%", up: false },
      { h: "62%", mb: "36%", up: true },
      { h: "52%", mb: "48%", up: true },
      { h: "34%", mb: "44%", up: false },
      { h: "68%", mb: "46%", up: true },
      { h: "58%", mb: "56%", up: true },
      { h: "74%", mb: "54%", up: true },
    ];
  }

  const minPrice = Math.min(...candles.map((c) => Math.min(c.open, c.close)));
  const maxPrice = Math.max(...candles.map((c) => Math.max(c.open, c.close)));
  const span = Math.max(maxPrice - minPrice, 0.01);

  return candles.map((c) => {
    const bodyLow = Math.min(c.open, c.close);
    const bodyHigh = Math.max(c.open, c.close);
    const bottomPct = ((bodyLow - minPrice) / span) * 75;
    const heightPct = Math.max(((bodyHigh - bodyLow) / span) * 75, 8);
    return {
      h: `${heightPct.toFixed(1)}%`,
      mb: `${bottomPct.toFixed(1)}%`,
      up: c.close >= c.open,
    };
  });
}

export function calculateRangePercent(quote?: QuoteItem): number {
  if (
    quote?.price == null ||
    quote?.low == null ||
    quote?.high == null ||
    quote.high <= quote.low
  ) {
    return 50;
  }
  const raw = ((quote.price - quote.low) / (quote.high - quote.low)) * 100;
  return Math.min(100, Math.max(0, raw));
}

export async function getFeaturesShowcaseData(): Promise<ShowcaseData> {
  const baseUrl = process.env.NEXT_PUBLIC_REALTIME_URL;

  const fallback: ShowcaseData = {
    nvdaPercentChange: null,
    nvdaCandles: [],
    nvdaIntervalLabel: "5m",
    watchlistQuotes: {},
    marketOpen: null,
    aaplMetrics: {
      high52W: null,
      low52W: null,
      peRatio: null,
      divYield: null,
    },
    aaplConsensus: null,
  };

  if (!baseUrl) return fallback;

  const symbols = Array.from(
    new Set(["NVDA", ...WATCHLIST_PREVIEW_ASSETS.map((a) => a.symbol)])
  );

  const [
    quotesRes,
    statusRes,
    intradayRes,
    financialsRes,
    recommendationsRes,
  ] = await Promise.allSettled([
    fetch(`${baseUrl}/quotes?symbols=${symbols.join(",")}`, {
      next: { revalidate: 60 },
    }),
    fetch(`${baseUrl}/market-status?exchange=US`, {
      next: { revalidate: 60 },
    }),
    fetch(`${baseUrl}/historical?symbol=NVDA&range=1D&interval=5min`, {
      next: { revalidate: 120 },
    }),
    fetch(`${baseUrl}/financials?symbol=AAPL`, {
      next: { revalidate: 3600 },
    }),
    fetch(`${baseUrl}/recommendations?symbol=AAPL`, {
      next: { revalidate: 3600 },
    }),
  ]);

  if (quotesRes.status === "fulfilled" && quotesRes.value.ok) {
    const json = (await quotesRes.value.json()) as { quotes?: QuoteItem[] };
    for (const q of json.quotes ?? []) {
      fallback.watchlistQuotes[q.symbol] = q;
    }
    fallback.nvdaPercentChange =
      fallback.watchlistQuotes["NVDA"]?.percentChange ?? null;
  }

  if (statusRes.status === "fulfilled" && statusRes.value.ok) {
    const json = (await statusRes.value.json()) as { isOpen?: boolean };
    fallback.marketOpen =
      typeof json.isOpen === "boolean" ? json.isOpen : null;
  }

  let candles: HistoricalCandle[] = [];
  if (intradayRes.status === "fulfilled" && intradayRes.value.ok) {
    const json = (await intradayRes.value.json()) as {
      data?: HistoricalCandle[];
    };
    candles = Array.isArray(json.data) ? json.data : [];
  }

  if (candles.length === 0) {
    try {
      const dailyRes = await fetch(
        `${baseUrl}/historical?symbol=NVDA&range=1M`,
        { next: { revalidate: 3600 } }
      );
      if (dailyRes.ok) {
        const json = (await dailyRes.json()) as {
          data?: HistoricalCandle[];
        };
        candles = Array.isArray(json.data) ? json.data : [];
        fallback.nvdaIntervalLabel = "1D";
      }
    } catch {
      // Ignore fallback error
    }
  }

  fallback.nvdaCandles = candles.slice(-12);

  if (financialsRes.status === "fulfilled" && financialsRes.value.ok) {
    const json = (await financialsRes.value.json()) as {
      basicFinancials?: { metric?: Record<string, unknown> };
    };
    const metric = json.basicFinancials?.metric;
    fallback.aaplMetrics = {
      high52W: pickMetricNumber(metric, ["52WeekHigh"]),
      low52W: pickMetricNumber(metric, ["52WeekLow"]),
      peRatio: pickMetricNumber(metric, [
        "peBasicExclExtraTTM",
        "peExclExtraTTM",
        "peTTM",
        "peNormalizedAnnual",
      ]),
      divYield: pickMetricNumber(metric, [
        "dividendYieldIndicatedAnnual",
        "currentDividendYieldTTM",
      ]),
    };
  }

  if (
    recommendationsRes.status === "fulfilled" &&
    recommendationsRes.value.ok
  ) {
    const json = (await recommendationsRes.value.json()) as {
      recommendations?: RecommendationTrendItem[];
    };
    const latest = json.recommendations?.[0];
    if (latest) {
      const strongBuy = latest.strongBuy ?? 0;
      const buy = latest.buy ?? 0;
      const hold = latest.hold ?? 0;
      const sell = (latest.sell ?? 0) + (latest.strongSell ?? 0);
      const total = strongBuy + buy + hold + sell;

      if (total > 0) {
        const bullishRatio = (strongBuy + buy) / total;
        const bearishRatio = sell / total;
        const label =
          bullishRatio >= 0.65
            ? "Strong Buy"
            : bullishRatio >= 0.45
              ? "Buy"
              : bearishRatio >= 0.4
                ? "Sell"
                : "Hold";

        fallback.aaplConsensus = {
          strongBuy,
          buy,
          hold,
          sell,
          label,
        };
      }
    }
  }

  return fallback;
}

export async function getPlatformTelemetry(): Promise<TelemetrySnapshot> {
  const realtimeBase = process.env.NEXT_PUBLIC_REALTIME_URL;

  if (!realtimeBase) {
    return {
      apiOnline: false,
      marketOpen: null,
      exchange: "US",
      holiday: "",
    };
  }

  const [healthRes, statusRes] = await Promise.allSettled([
    fetch(`${realtimeBase}/health`, { next: { revalidate: 30 } }),
    fetch(`${realtimeBase}/market-status?exchange=US`, {
      next: { revalidate: 30 },
    }),
  ]);

  const apiOnline = healthRes.status === "fulfilled" && healthRes.value.ok;

  let marketOpen: boolean | null = null;
  let exchange = "US";
  let holiday = "";

  if (statusRes.status === "fulfilled" && statusRes.value.ok) {
    const data = (await statusRes.value.json()) as {
      isOpen?: boolean;
      exchange?: string;
      holiday?: string;
    };
    marketOpen = typeof data.isOpen === "boolean" ? data.isOpen : null;
    exchange = data.exchange ?? "US";
    holiday = data.holiday ?? "";
  }

  return {
    apiOnline,
    marketOpen,
    exchange,
    holiday,
  };
}