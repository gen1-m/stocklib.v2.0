"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  AreaSeries,
  ColorType,
  CrosshairMode,
  LineSeries,
  LineStyle,
  createChart,
  type IChartApi,
  type ISeriesApi,
  type UTCTimestamp,
} from "lightweight-charts";
import { SectionCard } from "@/components/dashboard/section-card";
import { StatCard } from "@/components/dashboard/stat-card";

export type OverviewWatchlistItem = {
  id: string;
  symbol: string;
  name: string;
};

export type OverviewWatchlist = {
  id: string;
  name: string;
  isDefault: boolean;
  items: OverviewWatchlistItem[];
};

export type PriceSnapshot = {
  lastPrice: number | null;
  changePercent: number | null;
};

type HistoricalCandle = {
  timestamp: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number | null;
};

type NewsItem = {
  id: number | string;
  symbol: string;
  headline: string;
  summary: string;
  image: string;
  source: string;
  datetime: number | null;
  url: string;
};

type PortfolioRange = "1D" | "1M" | "1Y";
type ChartView = "combined" | "compare";

type PortfolioPoint = {
  timestamp: number;
  value: number;
};

type PointLookupMap = Map<number, PortfolioPoint>;

type TickerMetric = {
  symbol: string;
  name: string;
  startClose: number;
  endClose: number;
  returnPct: number;
  dollarContribution: number;
  color: string;
};

type SeriesFetchState = {
  requestKey: string;
  seriesBySymbol: Record<string, HistoricalCandle[]>;
  error: string | null;
};

type NewsFetchState = {
  requestKey: string;
  items: NewsItem[];
};

type Props = {
  watchlists: OverviewWatchlist[];
  prices: Record<string, PriceSnapshot>;
};

const RANGES: PortfolioRange[] = ["1D", "1M", "1Y"];
const INITIAL_CAPITAL = 10_000;
const NEWS_PAGE_SIZE = 5;
const MAX_NEWS_ITEMS = 25;

const SERIES_COLORS = [
  "#38bdf8",
  "#a78bfa",
  "#f59e0b",
  "#34d399",
  "#f472b6",
  "#fb7185",
  "#60a5fa",
  "#facc15",
  "#2dd4bf",
  "#c084fc",
];

const usdFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 2,
});

const dateFormatter = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
});

const dateTimeFormatter = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

function formatSignedCurrency(value: number): string {
  const prefix = value >= 0 ? "+" : "-";
  return `${prefix}${usdFormatter.format(Math.abs(value))}`;
}

function formatSignedPercent(value: number): string {
  const prefix = value >= 0 ? "+" : "";
  return `${prefix}${value.toFixed(2)}%`;
}

function formatRelativeTime(unixSeconds: number | null): string {
  if (!unixSeconds) return "Recent";
  const diffMs = Date.now() - unixSeconds * 1000;
  const diffMins = Math.max(1, Math.floor(diffMs / 60_000));
  if (diffMins < 60) return `${diffMins}m ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  return `${diffDays}d ago`;
}

function normalizeCandles(raw: HistoricalCandle[]): HistoricalCandle[] {
  const byTime = new Map<number, HistoricalCandle>();
  for (const item of raw) {
    if (
      Number.isFinite(item.timestamp) &&
      Number.isFinite(item.close) &&
      item.close > 0
    ) {
      byTime.set(item.timestamp, item);
    }
  }
  return Array.from(byTime.values()).sort((a, b) => a.timestamp - b.timestamp);
}

function NewsArticleCard({ article }: { article: NewsItem }) {
  const [imgFailed, setImgFailed] = useState(false);
  const showImage = Boolean(article.image) && !imgFailed;

  return (
    <a
      href={article.url}
      target="_blank"
      rel="noopener noreferrer"
      className="group flex flex-col gap-4 rounded-2xl border border-border bg-surface-2 p-4 transition hover:border-primary/50 sm:flex-row sm:items-stretch"
    >
      <div className="relative h-36 w-full shrink-0 overflow-hidden rounded-xl border border-border/80 bg-surface sm:h-auto sm:w-44">
        {showImage ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={article.image}
            alt={article.headline}
            loading="lazy"
            onError={() => setImgFailed(true)}
            className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="flex h-full min-h-28 w-full flex-col items-center justify-center bg-linear-to-br from-surface-2 via-surface to-primary/10 px-3 text-center">
            <span className="text-sm font-semibold tracking-tight text-foreground">
              StockLib
            </span>
            <span className="mt-1 rounded-full border border-border bg-surface-2 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider text-muted">
              {article.symbol} News
            </span>
          </div>
        )}
      </div>

      <div className="flex min-w-0 flex-1 flex-col justify-between gap-2">
        <div>
          <div className="flex items-center justify-between gap-2 text-xs text-muted">
            <div className="flex min-w-0 items-center gap-2">
              <span className="shrink-0 rounded-md bg-primary/15 px-2 py-0.5 font-semibold text-primary">
                {article.symbol}
              </span>
              <span className="truncate">{article.source}</span>
            </div>
            <span className="shrink-0 tabular-nums">
              {formatRelativeTime(article.datetime)}
            </span>
          </div>

          <h3 className="mt-2 line-clamp-2 text-base font-semibold leading-snug text-foreground transition group-hover:text-primary">
            {article.headline}
          </h3>

          {article.summary && (
            <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-muted">
              {article.summary}
            </p>
          )}
        </div>

        <span className="text-xs font-medium text-primary">
          Read article &rarr;
        </span>
      </div>
    </a>
  );
}

export default function DashboardOverviewClient({ watchlists, prices }: Props) {
  const [selectedListId, setSelectedListId] = useState<string>(
    () => watchlists[0]?.id ?? "",
  );
  const [range, setRange] = useState<PortfolioRange>("1M");
  const [chartView, setChartView] = useState<ChartView>("combined");

  const [seriesState, setSeriesState] = useState<SeriesFetchState>({
    requestKey: "",
    seriesBySymbol: {},
    error: null,
  });

  const [newsState, setNewsState] = useState<NewsFetchState>({
    requestKey: "",
    items: [],
  });

  const [newsPageState, setNewsPageState] = useState<{
    requestKey: string;
    page: number;
  }>({
    requestKey: "",
    page: 1,
  });

  const [hoveredState, setHoveredState] = useState<{
    requestKey: string;
    point: PortfolioPoint | null;
  }>({
    requestKey: "",
    point: null,
  });

  const chartContainerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const combinedSeriesRef = useRef<ISeriesApi<"Area"> | null>(null);
  const compareSeriesRefs = useRef<ISeriesApi<"Line">[]>([]);
  const pointLookupRef = useRef<PointLookupMap>(new Map());
  const activeSeriesKeyRef = useRef<string>("");

  const activeList = useMemo(
    () =>
      watchlists.find((list) => list.id === selectedListId) ??
      watchlists[0] ??
      null,
    [watchlists, selectedListId],
  );

  const activeItems = useMemo(() => activeList?.items ?? [], [activeList]);

  const symbolsKey = useMemo(
    () => activeItems.map((item) => item.symbol).join(","),
    [activeItems],
  );

  const seriesRequestKey = symbolsKey ? `${symbolsKey}:${range}` : "";
  const newsSymbolsKey = useMemo(
    () =>
      activeItems
        .slice(0, 5)
        .map((item) => item.symbol)
        .join(","),
    [activeItems],
  );

  useEffect(() => {
    activeSeriesKeyRef.current = seriesRequestKey;
  }, [seriesRequestKey]);

  const chartLoading =
    Boolean(seriesRequestKey) && seriesState.requestKey !== seriesRequestKey;
  const chartError =
    seriesState.requestKey === seriesRequestKey ? seriesState.error : null;
  const seriesBySymbol = useMemo(
    () =>
      seriesState.requestKey === seriesRequestKey
        ? seriesState.seriesBySymbol
        : {},
    [seriesState, seriesRequestKey],
  );

  const newsLoading =
    Boolean(newsSymbolsKey) && newsState.requestKey !== newsSymbolsKey;
  const newsItems = useMemo(
    () => (newsState.requestKey === newsSymbolsKey ? newsState.items : []),
    [newsState, newsSymbolsKey],
  );

  const totalNewsPages = Math.max(
    1,
    Math.ceil(newsItems.length / NEWS_PAGE_SIZE),
  );
  const currentNewsPage =
    newsPageState.requestKey === newsSymbolsKey
      ? Math.min(Math.max(1, newsPageState.page), totalNewsPages)
      : 1;

  const paginatedNewsItems = useMemo(() => {
    const start = (currentNewsPage - 1) * NEWS_PAGE_SIZE;
    return newsItems.slice(start, start + NEWS_PAGE_SIZE);
  }, [newsItems, currentNewsPage]);

  const setNewsPage = (page: number) => {
    const clamped = Math.min(Math.max(1, page), totalNewsPages);
    setNewsPageState({
      requestKey: newsSymbolsKey,
      page: clamped,
    });
  };

  const hoveredPoint =
    hoveredState.requestKey === seriesRequestKey ? hoveredState.point : null;

  // Fetch historical candles for all symbols in the active list
  useEffect(() => {
    if (!seriesRequestKey) return;

    const controller = new AbortController();
    const symbols = symbolsKey.split(",").filter(Boolean);

    const loadSeries = async () => {
      try {
        const baseUrl = process.env.NEXT_PUBLIC_REALTIME_URL;
        if (!baseUrl) throw new Error("Missing NEXT_PUBLIC_REALTIME_URL");

        const results = await Promise.all(
          symbols.map(async (symbol) => {
            const response = await fetch(
              `${baseUrl}/historical?symbol=${encodeURIComponent(symbol)}&range=${range}`,
              { signal: controller.signal },
            );

            if (!response.ok) {
              return [symbol, [] as HistoricalCandle[]] as const;
            }

            const payload = (await response.json()) as {
              data?: HistoricalCandle[];
            };
            return [symbol, normalizeCandles(payload.data ?? [])] as const;
          }),
        );

        if (controller.signal.aborted) return;

        const nextMap: Record<string, HistoricalCandle[]> = {};
        for (const [symbol, candles] of results) {
          nextMap[symbol] = candles;
        }

        setSeriesState({
          requestKey: seriesRequestKey,
          seriesBySymbol: nextMap,
          error: null,
        });
      } catch (err) {
        if ((err as Error).name === "AbortError") return;
        setSeriesState({
          requestKey: seriesRequestKey,
          seriesBySymbol: {},
          error:
            err instanceof Error
              ? err.message
              : "Failed to load portfolio history.",
        });
      }
    };

    void loadSeries();
    return () => controller.abort();
  }, [seriesRequestKey, symbolsKey, range]);

  // Fetch aggregated news for top symbols in the active list
  useEffect(() => {
    if (!newsSymbolsKey) return;

    const controller = new AbortController();
    const newsSymbols = newsSymbolsKey.split(",").filter(Boolean);

    const loadNews = async () => {
      try {
        const baseUrl = process.env.NEXT_PUBLIC_REALTIME_URL;
        if (!baseUrl) {
          setNewsState({ requestKey: newsSymbolsKey, items: [] });
          return;
        }

        const responses = await Promise.all(
          newsSymbols.map(async (symbol) => {
            const res = await fetch(
              `${baseUrl}/news?symbol=${encodeURIComponent(symbol)}`,
              { signal: controller.signal },
            );
            if (!res.ok) return [];
            const data = (await res.json()) as {
              symbol: string;
              news?: Array<{
                id?: number | string;
                headline?: string;
                summary?: string;
                image?: string;
                source?: string;
                datetime?: number | null;
                url?: string;
              }>;
            };
            return (data.news ?? []).slice(0, 8).map((item, idx) => ({
              id: item.id ?? `${symbol}-${idx}`,
              symbol,
              headline: item.headline ?? "",
              summary: item.summary ?? "",
              image: item.image ?? "",
              source: item.source ?? "Market News",
              datetime: item.datetime ?? null,
              url: item.url ?? "",
            }));
          }),
        );

        if (controller.signal.aborted) return;

        const seenHeadlines = new Set<string>();
        const merged = responses
          .flat()
          .filter((item) => {
            if (!item.headline || !item.url) return false;
            const key = item.headline.trim().toLowerCase();
            if (seenHeadlines.has(key)) return false;
            seenHeadlines.add(key);
            return true;
          })
          .sort((a, b) => (b.datetime ?? 0) - (a.datetime ?? 0))
          .slice(0, MAX_NEWS_ITEMS);

        setNewsState({
          requestKey: newsSymbolsKey,
          items: merged,
        });
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          setNewsState({
            requestKey: newsSymbolsKey,
            items: [],
          });
        }
      }
    };

    void loadNews();
    return () => controller.abort();
  }, [newsSymbolsKey]);

  // Compute Equal-Weight $10,000 portfolio series, normalized comparison series, and per-ticker contributions
  const analytics = useMemo(() => {
    const validItems = activeItems.filter(
      (item) => (seriesBySymbol[item.symbol]?.length ?? 0) > 0,
    );

    if (!validItems.length) {
      return {
        combinedPoints: [] as PortfolioPoint[],
        normalizedBySymbol: {} as Record<
          string,
          Array<{ time: UTCTimestamp; value: number }>
        >,
        tickerMetrics: [] as TickerMetric[],
        latestValue: INITIAL_CAPITAL,
        dollarDelta: 0,
        returnPct: 0,
        topPerformer: null as TickerMetric | null,
        laggingAsset: null as TickerMetric | null,
      };
    }

    const allTimestamps = Array.from(
      new Set(
        validItems.flatMap((item) =>
          (seriesBySymbol[item.symbol] ?? []).map((c) => c.timestamp),
        ),
      ),
    ).sort((a, b) => a - b);

    const allocationPerAsset = INITIAL_CAPITAL / validItems.length;

    const sharesBySymbol = new Map<string, number>();
    const startCloseBySymbol = new Map<string, number>();
    const candleMapBySymbol = new Map<string, Map<number, number>>();

    for (const item of validItems) {
      const candles = seriesBySymbol[item.symbol] ?? [];
      const firstClose = candles[0].close;
      startCloseBySymbol.set(item.symbol, firstClose);
      sharesBySymbol.set(item.symbol, allocationPerAsset / firstClose);
      candleMapBySymbol.set(
        item.symbol,
        new Map(candles.map((c) => [c.timestamp, c.close])),
      );
    }

    const lastKnownClose = new Map<string, number>(startCloseBySymbol);
    const combinedPoints: PortfolioPoint[] = [];
    const normalizedBySymbol: Record<
      string,
      Array<{ time: UTCTimestamp; value: number }>
    > = {};

    for (const item of validItems) {
      normalizedBySymbol[item.symbol] = [];
    }

    for (const ts of allTimestamps) {
      let totalValue = 0;

      for (const item of validItems) {
        const priceAtTs = candleMapBySymbol.get(item.symbol)?.get(ts);
        if (typeof priceAtTs === "number" && priceAtTs > 0) {
          lastKnownClose.set(item.symbol, priceAtTs);
        }

        const currentClose =
          lastKnownClose.get(item.symbol) ??
          startCloseBySymbol.get(item.symbol)!;
        const shares = sharesBySymbol.get(item.symbol)!;
        const startClose = startCloseBySymbol.get(item.symbol)!;

        totalValue += shares * currentClose;

        normalizedBySymbol[item.symbol].push({
          time: ts as UTCTimestamp,
          value: ((currentClose - startClose) / startClose) * 100,
        });
      }

      combinedPoints.push({
        timestamp: ts,
        value: totalValue,
      });
    }

    const tickerMetrics: TickerMetric[] = validItems
      .map((item, idx) => {
        const candles = seriesBySymbol[item.symbol] ?? [];
        const startClose = candles[0].close;
        const endClose = candles[candles.length - 1].close;
        const returnPct = ((endClose - startClose) / startClose) * 100;
        const dollarContribution =
          allocationPerAsset * ((endClose - startClose) / startClose);

        return {
          symbol: item.symbol,
          name: item.name,
          startClose,
          endClose,
          returnPct,
          dollarContribution,
          color: SERIES_COLORS[idx % SERIES_COLORS.length],
        };
      })
      .sort((a, b) => b.returnPct - a.returnPct);

    const latestValue =
      combinedPoints[combinedPoints.length - 1]?.value ?? INITIAL_CAPITAL;
    const dollarDelta = latestValue - INITIAL_CAPITAL;
    const returnPct = (dollarDelta / INITIAL_CAPITAL) * 100;

    return {
      combinedPoints,
      normalizedBySymbol,
      tickerMetrics,
      latestValue,
      dollarDelta,
      returnPct,
      topPerformer: tickerMetrics[0] ?? null,
      laggingAsset: tickerMetrics[tickerMetrics.length - 1] ?? null,
    };
  }, [activeItems, seriesBySymbol]);

  useEffect(() => {
    pointLookupRef.current = new Map(
      analytics.combinedPoints.map((pt) => [pt.timestamp, pt]),
    );
  }, [analytics.combinedPoints]);

  // Initialize lightweight-charts instance
  useEffect(() => {
    const container = chartContainerRef.current;
    if (!container) return;

    const chart = createChart(container, {
      height: 410,
      width: container.clientWidth,
      layout: {
        textColor: "#8fa3bf",
        background: { type: ColorType.Solid, color: "transparent" },
        fontFamily: "inherit",
      },
      grid: {
        vertLines: { visible: false },
        horzLines: {
          color: "rgba(34, 49, 77, 0.55)",
          style: LineStyle.Dotted,
        },
      },
      rightPriceScale: {
        borderVisible: false,
        autoScale: true,
        scaleMargins: { top: 0.14, bottom: 0.14 },
      },
      timeScale: {
        borderVisible: false,
        timeVisible: true,
        secondsVisible: false,
        rightOffset: 0,
        barSpacing: 6,
        fixLeftEdge: true,
        fixRightEdge: true,
      },
      crosshair: {
        mode: CrosshairMode.Normal,
        vertLine: {
          color: "#33486e",
          width: 1,
          style: LineStyle.Dashed,
          labelBackgroundColor: "#131e33",
        },
        horzLine: {
          color: "#33486e",
          width: 1,
          style: LineStyle.Dashed,
          labelBackgroundColor: "#131e33",
        },
      },
      handleScroll: { vertTouchDrag: false },
    });

    const combinedSeries = chart.addSeries(AreaSeries, {
      lineWidth: 2,
      lineColor: "#22c55e",
      topColor: "rgba(34, 197, 94, 0.24)",
      bottomColor: "rgba(34, 197, 94, 0.0)",
      priceFormat: { type: "price", precision: 2, minMove: 0.01 },
      priceLineVisible: true,
      lastValueVisible: true,
    });

    chart.subscribeCrosshairMove((param) => {
      const currentKey = activeSeriesKeyRef.current;
      if (!param.time || typeof param.time !== "number") {
        setHoveredState({ requestKey: currentKey, point: null });
        return;
      }
      setHoveredState({
        requestKey: currentKey,
        point: pointLookupRef.current.get(param.time) ?? null,
      });
    });

    chartRef.current = chart;
    combinedSeriesRef.current = combinedSeries;

    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry || !chartRef.current) return;
      chartRef.current.applyOptions({
        width: Math.floor(entry.contentRect.width),
      });
    });

    resizeObserver.observe(container);

    return () => {
      resizeObserver.disconnect();
      chart.remove();
      chartRef.current = null;
      combinedSeriesRef.current = null;
      compareSeriesRefs.current = [];
    };
  }, []);

  // Sync chart series data whenever analytics, range, or chartView changes
  useEffect(() => {
    const chart = chartRef.current;
    const combinedSeries = combinedSeriesRef.current;
    if (!chart || !combinedSeries) return;

    for (const lineSeries of compareSeriesRefs.current) {
      chart.removeSeries(lineSeries);
    }
    compareSeriesRefs.current = [];

    chart.applyOptions({
      timeScale: {
        timeVisible: range === "1D",
      },
      localization: {
        priceFormatter: (val: number) =>
          chartView === "combined"
            ? usdFormatter.format(val)
            : `${val >= 0 ? "+" : ""}${val.toFixed(2)}%`,
      },
    });

    if (chartView === "combined") {
      combinedSeries.applyOptions({ visible: true });

      if (!analytics.combinedPoints.length) {
        combinedSeries.setData([]);
        return;
      }

      const isPositive = analytics.dollarDelta >= 0;
      combinedSeries.applyOptions({
        lineColor: isPositive ? "#22c55e" : "#ef4444",
        topColor: isPositive
          ? "rgba(34, 197, 94, 0.24)"
          : "rgba(239, 68, 68, 0.24)",
        bottomColor: isPositive
          ? "rgba(34, 197, 94, 0.0)"
          : "rgba(239, 68, 68, 0.0)",
      });

      combinedSeries.setData(
        analytics.combinedPoints.map((pt) => ({
          time: pt.timestamp as UTCTimestamp,
          value: pt.value,
        })),
      );
    } else {
      combinedSeries.applyOptions({ visible: false });

      for (const metric of analytics.tickerMetrics) {
        const points = analytics.normalizedBySymbol[metric.symbol] ?? [];
        if (!points.length) continue;

        const lineSeries = chart.addSeries(LineSeries, {
          color: metric.color,
          lineWidth: 2,
          priceLineVisible: false,
          lastValueVisible: true,
          title: metric.symbol,
        });

        lineSeries.setData(points);
        compareSeriesRefs.current.push(lineSeries);
      }
    }

    chart.priceScale("right").applyOptions({ autoScale: true });
    chart.timeScale().fitContent();
  }, [analytics, range, chartView]);

  const activeListDisplayName = activeList?.isDefault
    ? `Portfolio (${activeList.name})`
    : (activeList?.name ?? "Portfolio");

  const hoveredDelta = hoveredPoint
    ? hoveredPoint.value - INITIAL_CAPITAL
    : analytics.dollarDelta;
  const hoveredPct = hoveredPoint
    ? ((hoveredPoint.value - INITIAL_CAPITAL) / INITIAL_CAPITAL) * 100
    : analytics.returnPct;
  const isOverallPositive = hoveredDelta >= 0;

  return (
    <div className="space-y-6">
      {/* Top 4 Dynamic StatCards */}
      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Simulated portfolio value"
          value={
            activeItems.length
              ? usdFormatter.format(analytics.latestValue)
              : "$10,000.00"
          }
          change={
            activeItems.length
              ? `${formatSignedCurrency(analytics.dollarDelta)} (${range})`
              : "Add tickers to track"
          }
        />

        <StatCard
          label={`Period return (${range})`}
          value={
            activeItems.length
              ? formatSignedPercent(analytics.returnPct)
              : "0.00%"
          }
          change={
            activeItems.length
              ? `Equal-weight across ${activeItems.length} ${activeItems.length === 1 ? "asset" : "assets"}`
              : "No active holdings"
          }
        />

        <StatCard
          label="Top performer"
          value={analytics.topPerformer ? analytics.topPerformer.symbol : "—"}
          change={
            analytics.topPerformer
              ? `${formatSignedPercent(analytics.topPerformer.returnPct)} (${range})`
              : "No data"
          }
        />

        <StatCard
          label="Lagging asset"
          value={analytics.laggingAsset ? analytics.laggingAsset.symbol : "—"}
          change={
            analytics.laggingAsset
              ? `${formatSignedPercent(analytics.laggingAsset.returnPct)} (${range})`
              : "No data"
          }
        />
      </section>

      {/* Hero Full-Width Portfolio & Watchlist Performance Chart */}
      <section className="rounded-3xl border border-border bg-surface p-6">
        <div className="flex flex-col gap-4 border-b border-border pb-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-semibold tracking-tight">
                {activeListDisplayName}
              </h2>
              <span className="inline-flex h-5 items-center rounded-full border border-border bg-surface-2 px-2.5 text-[11px] font-medium text-muted">
                Equal-weight $10,000 base
              </span>
            </div>

            <div className="mt-2 flex flex-wrap items-baseline gap-2.5 tabular-nums">
              <span className="text-2xl font-semibold text-foreground sm:text-3xl">
                {usdFormatter.format(
                  hoveredPoint ? hoveredPoint.value : analytics.latestValue,
                )}
              </span>

              <span
                className={`text-sm font-medium ${
                  isOverallPositive ? "text-success" : "text-danger"
                }`}
              >
                {formatSignedCurrency(hoveredDelta)} (
                {formatSignedPercent(hoveredPct)})
              </span>

              <span className="text-xs text-muted">
                {hoveredPoint
                  ? (range === "1D" ? dateTimeFormatter : dateFormatter).format(
                      new Date(hoveredPoint.timestamp * 1000),
                    )
                  : `over ${range}`}
              </span>
            </div>
          </div>

          {/* Controls: View Mode + Timeframe */}
          <div className="flex flex-wrap items-center gap-2">
            <div
              className="inline-flex rounded-xl border border-border bg-surface-2 p-1"
              role="group"
              aria-label="Portfolio chart mode"
            >
              <button
                type="button"
                onClick={() => setChartView("combined")}
                className={`h-7 rounded-lg px-2.5 text-xs font-semibold transition ${
                  chartView === "combined"
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "text-muted hover:text-foreground"
                }`}
              >
                Combined ($10k)
              </button>
              <button
                type="button"
                onClick={() => setChartView("compare")}
                className={`h-7 rounded-lg px-2.5 text-xs font-semibold transition ${
                  chartView === "compare"
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "text-muted hover:text-foreground"
                }`}
              >
                Compare (%)
              </button>
            </div>

            <div
              className="inline-flex rounded-xl border border-border bg-surface-2 p-1"
              role="group"
              aria-label="Portfolio timeframe"
            >
              {RANGES.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setRange(item)}
                  className={`h-7 rounded-lg px-2.5 text-xs font-semibold transition ${
                    range === item
                      ? "bg-foreground text-background shadow-sm"
                      : "text-muted hover:text-foreground"
                  }`}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Watchlist / Portfolio Switcher Pills */}
        {watchlists.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-2">
            {watchlists.map((list) => {
              const isSelected = list.id === activeList?.id;
              return (
                <button
                  key={list.id}
                  type="button"
                  onClick={() => setSelectedListId(list.id)}
                  className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-medium transition ${
                    isSelected
                      ? "border-primary bg-primary/15 text-foreground"
                      : "border-border bg-surface-2 text-muted hover:text-foreground"
                  }`}
                >
                  <span>
                    {list.isDefault ? `Portfolio · ${list.name}` : list.name}
                  </span>
                  <span className="rounded-full bg-surface px-1.5 py-0.5 text-[10px] tabular-nums text-muted">
                    {list.items.length}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* Comparison Legend when in Compare (%) mode */}
        {chartView === "compare" && analytics.tickerMetrics.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-3">
            {analytics.tickerMetrics.map((metric) => (
              <div
                key={metric.symbol}
                className="inline-flex items-center gap-1.5 text-xs tabular-nums"
              >
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: metric.color }}
                />
                <span className="font-medium text-foreground">
                  {metric.symbol}
                </span>
                <span
                  className={
                    metric.returnPct >= 0 ? "text-success" : "text-danger"
                  }
                >
                  {formatSignedPercent(metric.returnPct)}
                </span>
              </div>
            ))}
          </div>
        )}

        {/* Chart Canvas */}
        <div className="relative mt-4 overflow-hidden rounded-2xl border border-border/70 bg-surface-2/60 p-2">
          <div ref={chartContainerRef} className="h-102.5 w-full" />

          {chartLoading && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-surface/60 backdrop-blur-[1px]">
              <div className="inline-flex items-center gap-2 rounded-full border border-border bg-surface-2 px-3.5 py-1.5 text-xs font-medium text-foreground shadow-lg">
                <span className="h-2 w-2 animate-pulse rounded-full bg-primary" />
                Calculating {activeList?.name ?? "portfolio"} ({range})…
              </div>
            </div>
          )}

          {!chartLoading && chartError && (
            <div className="absolute inset-0 flex items-center justify-center p-6 text-center">
              <div className="max-w-sm rounded-2xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-foreground">
                {chartError}
              </div>
            </div>
          )}

          {!chartLoading && !chartError && activeItems.length === 0 && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center">
              <p className="text-sm text-muted">
                This list has no symbols yet. Add tickers in Watchlist to plot a
                simulated $10,000 portfolio.
              </p>
              <Link
                href="/dashboard/watchlist"
                className="rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground transition hover:opacity-90"
              >
                Manage watchlists
              </Link>
            </div>
          )}
        </div>
      </section>

      {/* Bottom Workspace: Live Portfolio News + Ticker Contribution Breakdown */}
      <section className="grid gap-4 xl:grid-cols-[1.55fr_1fr]">
        <SectionCard
          title="Portfolio news feed"
          description={`Latest headlines across ${activeList?.name ?? "your tracked symbols"}.`}
        >
          {newsLoading ? (
            <div className="space-y-4">
              {Array.from({ length: NEWS_PAGE_SIZE }).map((_, skeleton) => (
                <div
                  key={skeleton}
                  className="h-36 animate-pulse rounded-2xl border border-border bg-surface-2"
                />
              ))}
            </div>
          ) : paginatedNewsItems.length > 0 ? (
            <div className="space-y-4">
              <div className="space-y-4">
                {paginatedNewsItems.map((article) => (
                  <NewsArticleCard key={article.id} article={article} />
                ))}
              </div>

              {totalNewsPages > 1 && (
                <div className="flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-xs tabular-nums text-muted">
                    Showing{" "}
                    <span className="font-medium text-foreground">
                      {(currentNewsPage - 1) * NEWS_PAGE_SIZE + 1}
                    </span>
                    –
                    <span className="font-medium text-foreground">
                      {Math.min(
                        currentNewsPage * NEWS_PAGE_SIZE,
                        newsItems.length,
                      )}
                    </span>{" "}
                    of{" "}
                    <span className="font-medium text-foreground">
                      {newsItems.length}
                    </span>{" "}
                    articles
                  </p>

                  <div
                    className="inline-flex items-center gap-1"
                    role="navigation"
                    aria-label="News pagination"
                  >
                    <button
                      type="button"
                      onClick={() => setNewsPage(currentNewsPage - 1)}
                      disabled={currentNewsPage <= 1}
                      className="h-8 rounded-lg border border-border bg-surface-2 px-2.5 text-xs font-medium text-foreground transition hover:border-primary/50 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      Previous
                    </button>

                    {Array.from(
                      { length: totalNewsPages },
                      (_, idx) => idx + 1,
                    ).map((pageNum) => {
                      const isActive = pageNum === currentNewsPage;
                      return (
                        <button
                          key={pageNum}
                          type="button"
                          onClick={() => setNewsPage(pageNum)}
                          aria-current={isActive ? "page" : undefined}
                          className={`h-8 min-w-8 rounded-lg px-2 text-xs font-semibold tabular-nums transition ${
                            isActive
                              ? "bg-primary text-primary-foreground shadow-sm"
                              : "border border-border bg-surface-2 text-muted hover:text-foreground"
                          }`}
                        >
                          {pageNum}
                        </button>
                      );
                    })}

                    <button
                      type="button"
                      onClick={() => setNewsPage(currentNewsPage + 1)}
                      disabled={currentNewsPage >= totalNewsPages}
                      className="h-8 rounded-lg border border-border bg-surface-2 px-2.5 text-xs font-medium text-foreground transition hover:border-primary/50 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      Next
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-xl border border-border bg-surface-2 px-4 py-6 text-center text-sm text-muted">
              No recent headlines found for this list.
            </div>
          )}
        </SectionCard>

        <SectionCard
          title={`Contribution breakdown (${range})`}
          description="Impact of each equal-weight position on your $10,000 simulation."
        >
          {analytics.tickerMetrics.length > 0 ? (
            <div className="space-y-3">
              {(() => {
                const maxAbsPct = Math.max(
                  1,
                  ...analytics.tickerMetrics.map((m) => Math.abs(m.returnPct)),
                );

                return analytics.tickerMetrics.map((metric) => {
                  const isPositive = metric.returnPct >= 0;
                  const barWidth = Math.min(
                    100,
                    Math.round((Math.abs(metric.returnPct) / maxAbsPct) * 100),
                  );
                  const cached = prices[metric.symbol];

                  return (
                    <Link
                      key={metric.symbol}
                      href={`/dashboard/tracking/${encodeURIComponent(metric.symbol)}`}
                      className="block rounded-xl border border-border bg-surface-2 p-3.5 transition hover:border-primary/50"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span
                              className="h-2 w-2 shrink-0 rounded-full"
                              style={{ backgroundColor: metric.color }}
                            />
                            <span className="font-semibold text-foreground">
                              {metric.symbol}
                            </span>
                            {cached?.lastPrice != null && (
                              <span className="text-xs tabular-nums text-muted">
                                {usdFormatter.format(cached.lastPrice)}
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 truncate text-xs text-muted">
                            {metric.name}
                          </p>
                        </div>

                        <div className="text-right tabular-nums">
                          <p
                            className={`text-sm font-semibold ${
                              isPositive ? "text-success" : "text-danger"
                            }`}
                          >
                            {formatSignedPercent(metric.returnPct)}
                          </p>
                          <p className="text-xs text-muted">
                            {formatSignedCurrency(metric.dollarContribution)}
                          </p>
                        </div>
                      </div>

                      <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-surface">
                        <div
                          className={`h-full rounded-full ${
                            isPositive ? "bg-success" : "bg-danger"
                          }`}
                          style={{ width: `${barWidth}%` }}
                        />
                      </div>
                    </Link>
                  );
                });
              })()}
            </div>
          ) : (
            <div className="rounded-xl border border-border bg-surface-2 px-4 py-6 text-center text-sm text-muted">
              No historical candles available to calculate contributions yet.
            </div>
          )}
        </SectionCard>
      </section>
    </div>
  );
}
