'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import {
  AreaSeries,
  CandlestickSeries,
  ColorType,
  CrosshairMode,
  HistogramSeries,
  LineStyle,
  createChart,
  type IChartApi,
  type ISeriesApi,
  type UTCTimestamp,
} from 'lightweight-charts'

type Range = '1M' | '6M' | '1Y' | '5Y' | 'MAX'
type ChartMode = 'area' | 'candles'

type HistoricalCandle = {
  timestamp: number
  open: number
  high: number
  low: number
  close: number
  volume: number | null
}

type CandleLookup = Map<number, HistoricalCandle>

type HistoricalResponse = {
  symbol: string
  range: string
  interval: string
  data: HistoricalCandle[]
}

type Props = {
  symbol: string
  currency?: string | null
}

const RANGES: Range[] = ['1M', '6M', '1Y', '5Y', 'MAX']

function createCurrencyFormatter(currency?: string | null) {
  const code = currency && currency.trim().length === 3 ? currency.toUpperCase() : 'USD'
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: code,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })
  } catch {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })
  }
}

const volumeFormatter = new Intl.NumberFormat('en-US', {
  notation: 'compact',
  maximumFractionDigits: 1,
})

const dateFormatter = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  timeZone: 'UTC',
})

function AreaChartIcon() {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      className="h-4 w-4"
      aria-hidden="true"
    >
      <path
        d="M2 11.5L5.5 7.5L8.5 9.5L14 4V13H2V11.5Z"
        fill="currentColor"
        fillOpacity="0.22"
      />
      <path
        d="M2 11.5L5.5 7.5L8.5 9.5L14 4"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function CandlestickChartIcon() {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      className="h-4 w-4"
      aria-hidden="true"
    >
      <path
        d="M5 2.5V4.5M5 10.5V13.5M11 3.5V6M11 11.5V13.5"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
      <rect
        x="3.5"
        y="4.5"
        width="3"
        height="6"
        rx="0.75"
        fill="currentColor"
      />
      <rect
        x="9.5"
        y="6"
        width="3"
        height="5.5"
        rx="0.75"
        stroke="currentColor"
        strokeWidth="1.4"
      />
    </svg>
  )
}

export default function HistoricalPriceChart({ symbol, currency }: Props) {
  const chartContainerRef = useRef<HTMLDivElement>(null)
  const chartRef = useRef<IChartApi | null>(null)
  const areaSeriesRef = useRef<ISeriesApi<'Area'> | null>(null)
  const candleSeriesRef = useRef<ISeriesApi<'Candlestick'> | null>(null)
  const volumeSeriesRef = useRef<ISeriesApi<'Histogram'> | null>(null)
  const candleLookupRef = useRef<CandleLookup>(new Map())

  const [range, setRange] = useState<Range>('1Y')
  const [chartMode, setChartMode] = useState<ChartMode>('area')
  const [candles, setCandles] = useState<HistoricalCandle[]>([])
  const [hoveredCandle, setHoveredCandle] = useState<HistoricalCandle | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const priceFormatter = useMemo(() => createCurrencyFormatter(currency), [currency])

  const candleLookup = useMemo<CandleLookup>(
    () => new Map(candles.map((item) => [item.timestamp, item])),
    [candles]
  )

  useEffect(() => {
    candleLookupRef.current = candleLookup
  }, [candleLookup])

  const periodStats = useMemo(() => {
    if (candles.length === 0) return null
    const first = candles[0]
    const last = candles[candles.length - 1]
    const diff = last.close - first.close
    const pct = first.close !== 0 ? (diff / first.close) * 100 : 0
    return {
      latestClose: last.close,
      diff,
      pct,
      isPositive: diff >= 0,
    }
  }, [candles])

  const hoveredStats = useMemo(() => {
    if (!hoveredCandle) return null
    const diff = hoveredCandle.close - hoveredCandle.open
    const pct = hoveredCandle.open !== 0 ? (diff / hoveredCandle.open) * 100 : 0
    const isPositive = diff >= 0
    return {
      diff,
      pct,
      isPositive,
      toneClass: isPositive ? 'text-success' : 'text-danger',
    }
  }, [hoveredCandle])

  // Initialize chart instance once
  useEffect(() => {
    const container = chartContainerRef.current
    if (!container) return

    const chart = createChart(container, {
      height: 400,
      width: container.clientWidth,
      layout: {
        textColor: '#8fa3bf',
        background: {
          type: ColorType.Solid,
          color: 'transparent',
        },
        fontFamily: 'inherit',
      },
      grid: {
        vertLines: { visible: false },
        horzLines: {
          color: 'rgba(34, 49, 77, 0.55)',
          style: LineStyle.Dotted,
        },
      },
      rightPriceScale: {
        borderVisible: false,
        autoScale: true,
        scaleMargins: {
          top: 0.18,
          bottom: 0.22,
        },
      },
      timeScale: {
        borderVisible: false,
        timeVisible: false,
        rightOffset: 0,
        barSpacing: 6,
        fixLeftEdge: true,
        fixRightEdge: true,
      },
      crosshair: {
        mode: CrosshairMode.Normal,
        vertLine: {
          color: '#33486e',
          width: 1,
          style: LineStyle.Dashed,
          labelBackgroundColor: '#131e33',
        },
        horzLine: {
          color: '#33486e',
          width: 1,
          style: LineStyle.Dashed,
          labelBackgroundColor: '#131e33',
        },
      },
      handleScroll: {
        vertTouchDrag: false,
      },
    })

    const areaSeries = chart.addSeries(AreaSeries, {
      lineWidth: 2,
      lineColor: '#22c55e',
      topColor: 'rgba(34, 197, 94, 0.24)',
      bottomColor: 'rgba(34, 197, 94, 0.0)',
      priceFormat: {
        type: 'price',
        precision: 2,
        minMove: 0.01,
      },
      priceLineVisible: true,
      lastValueVisible: true,
    })

    const candleSeries = chart.addSeries(CandlestickSeries, {
      upColor: '#22c55e',
      downColor: '#ef4444',
      borderUpColor: '#22c55e',
      borderDownColor: '#ef4444',
      wickUpColor: '#22c55e',
      wickDownColor: '#ef4444',
      visible: false,
      priceFormat: {
        type: 'price',
        precision: 2,
        minMove: 0.01,
      },
    })

    const volumeSeries = chart.addSeries(HistogramSeries, {
      priceFormat: { type: 'volume' },
      priceScaleId: 'volume',
      lastValueVisible: false,
      priceLineVisible: false,
    })

    chart.priceScale('volume').applyOptions({
      scaleMargins: {
        top: 0.82,
        bottom: 0,
      },
    })

    chart.subscribeCrosshairMove((param) => {
      if (!param.time || typeof param.time !== 'number') {
        setHoveredCandle(null)
        return
      }
      const match = candleLookupRef.current.get(param.time) ?? null
      setHoveredCandle(match)
    })

    chartRef.current = chart
    areaSeriesRef.current = areaSeries
    candleSeriesRef.current = candleSeries
    volumeSeriesRef.current = volumeSeries

    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0]
      if (!entry || !chartRef.current) return
      chartRef.current.applyOptions({
        width: Math.floor(entry.contentRect.width),
      })
    })

    resizeObserver.observe(container)

    return () => {
      resizeObserver.disconnect()
      chart.remove()
      chartRef.current = null
      areaSeriesRef.current = null
      candleSeriesRef.current = null
      volumeSeriesRef.current = null
    }
  }, [])

  // Update currency formatter without recreating chart
  useEffect(() => {
    chartRef.current?.applyOptions({
      localization: {
        priceFormatter: (price: number) => priceFormatter.format(price),
      },
    })
  }, [priceFormatter])

  // Toggle Area vs Candlestick visibility
  useEffect(() => {
    areaSeriesRef.current?.applyOptions({ visible: chartMode === 'area' })
    candleSeriesRef.current?.applyOptions({ visible: chartMode === 'candles' })
  }, [chartMode])

  // Fetch historical data with deduplication & race-condition cancellation
  useEffect(() => {
    const controller = new AbortController()

    const fetchHistoricalData = async () => {
      setLoading(true)
      setError(null)
      setHoveredCandle(null)

      try {
        const baseUrl = process.env.NEXT_PUBLIC_REALTIME_URL
        if (!baseUrl) {
          throw new Error('Missing NEXT_PUBLIC_REALTIME_URL')
        }

        const response = await fetch(
          `${baseUrl}/historical?symbol=${encodeURIComponent(symbol)}&range=${range}`,
          { signal: controller.signal }
        )

        if (!response.ok) {
          throw new Error('Unable to load historical price data.')
        }

        const result: HistoricalResponse = await response.json()

        const deduplicatedMap = new Map<number, HistoricalCandle>()
        for (const item of result.data ?? []) {
          if (Number.isFinite(item.timestamp)) {
            deduplicatedMap.set(item.timestamp, item)
          }
        }

        const sorted = Array.from(deduplicatedMap.values()).sort(
          (a, b) => a.timestamp - b.timestamp
        )

        setCandles(sorted)

        if (!areaSeriesRef.current || !candleSeriesRef.current || !volumeSeriesRef.current) {
          return
        }

        if (sorted.length === 0) {
          areaSeriesRef.current.setData([])
          candleSeriesRef.current.setData([])
          volumeSeriesRef.current.setData([])
          return
        }

        const isPositive = sorted[sorted.length - 1].close >= sorted[0].close

        areaSeriesRef.current.applyOptions({
          lineColor: isPositive ? '#22c55e' : '#ef4444',
          topColor: isPositive ? 'rgba(34, 197, 94, 0.24)' : 'rgba(239, 68, 68, 0.24)',
          bottomColor: isPositive ? 'rgba(34, 197, 94, 0.0)' : 'rgba(239, 68, 68, 0.0)',
        })

        areaSeriesRef.current.setData(
          sorted.map((item) => ({
            time: item.timestamp as UTCTimestamp,
            value: item.close,
          }))
        )

        candleSeriesRef.current.setData(
          sorted.map((item) => ({
            time: item.timestamp as UTCTimestamp,
            open: item.open,
            high: item.high,
            low: item.low,
            close: item.close,
          }))
        )

        volumeSeriesRef.current.setData(
          sorted.map((item) => ({
            time: item.timestamp as UTCTimestamp,
            value: item.volume ?? 0,
            color:
              item.close >= item.open
                ? 'rgba(34, 197, 94, 0.22)'
                : 'rgba(239, 68, 68, 0.22)',
          }))
        )

        chartRef.current?.priceScale('right').applyOptions({
          autoScale: true,
        })
        chartRef.current?.timeScale().fitContent()
      } catch (err) {
        if ((err as Error).name === 'AbortError') return
        setError(err instanceof Error ? err.message : 'Failed to load chart data.')
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      }
    }

    fetchHistoricalData()

    return () => controller.abort()
  }, [symbol, range])

  return (
    <section className="rounded-3xl border border-border bg-surface p-6">
      {/* Header: Period summary or hovered OHLCV */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-semibold tracking-tight">Price history</h2>
            <span className="inline-flex h-5 items-center rounded-full border border-border bg-surface-2 px-2.5 text-[11px] font-medium tabular-nums text-muted">
              {hoveredCandle
                ? dateFormatter.format(new Date(hoveredCandle.timestamp * 1000))
                : range}
            </span>
          </div>

          {/* Fixed-height readout slot prevents layout shift on hover */}
          <div className="mt-2 flex min-h-11 items-center sm:min-h-6">
            {hoveredCandle && hoveredStats ? (
              <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1 text-xs tabular-nums text-muted">
                <span>
                  O{' '}
                  <strong className={`font-semibold ${hoveredStats.toneClass}`}>
                    {priceFormatter.format(hoveredCandle.open)}
                  </strong>
                </span>
                <span>
                  H{' '}
                  <strong className={`font-semibold ${hoveredStats.toneClass}`}>
                    {priceFormatter.format(hoveredCandle.high)}
                  </strong>
                </span>
                <span>
                  L{' '}
                  <strong className={`font-semibold ${hoveredStats.toneClass}`}>
                    {priceFormatter.format(hoveredCandle.low)}
                  </strong>
                </span>
                <span>
                  C{' '}
                  <strong className={`font-semibold ${hoveredStats.toneClass}`}>
                    {priceFormatter.format(hoveredCandle.close)}
                  </strong>
                </span>
                <span className={`font-medium ${hoveredStats.toneClass}`}>
                  {hoveredStats.isPositive ? '+' : ''}
                  {priceFormatter.format(hoveredStats.diff)} (
                  {hoveredStats.isPositive ? '+' : ''}
                  {hoveredStats.pct.toFixed(2)}%)
                </span>
                {hoveredCandle.volume !== null && (
                  <span>
                    Vol{' '}
                    <strong className="font-semibold text-foreground">
                      {volumeFormatter.format(hoveredCandle.volume)}
                    </strong>
                  </span>
                )}
              </div>
            ) : periodStats ? (
              <div className="flex flex-wrap items-center gap-2 text-sm tabular-nums">
                <span className="font-semibold text-foreground">
                  {priceFormatter.format(periodStats.latestClose)}
                </span>
                <span
                  className={`font-medium ${
                    periodStats.isPositive ? 'text-success' : 'text-danger'
                  }`}
                >
                  {periodStats.isPositive ? '+' : ''}
                  {priceFormatter.format(periodStats.diff)} (
                  {periodStats.isPositive ? '+' : ''}
                  {periodStats.pct.toFixed(2)}%)
                </span>
                <span className="text-xs text-muted">over {range}</span>
              </div>
            ) : (
              <p className="text-sm text-muted">
                Historical closing price and volume performance.
              </p>
            )}
          </div>
        </div>

        {/* Controls: Chart type (icons) + Range selector */}
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <div
            className="inline-flex rounded-xl border border-border bg-surface-2 p-1"
            role="group"
            aria-label="Chart type"
          >
            <button
              type="button"
              onClick={() => setChartMode('area')}
              aria-label="Area chart"
              aria-pressed={chartMode === 'area'}
              title="Area chart"
              className={`inline-flex h-7 w-8 items-center justify-center rounded-lg transition ${
                chartMode === 'area'
                  ? 'bg-primary text-primary-foreground shadow-sm'
                  : 'text-muted hover:text-foreground'
              }`}
            >
              <AreaChartIcon />
            </button>
            <button
              type="button"
              onClick={() => setChartMode('candles')}
              aria-label="Candlestick chart"
              aria-pressed={chartMode === 'candles'}
              title="Candlestick chart"
              className={`inline-flex h-7 w-8 items-center justify-center rounded-lg transition ${
                chartMode === 'candles'
                  ? 'bg-primary text-primary-foreground shadow-sm'
                  : 'text-muted hover:text-foreground'
              }`}
            >
              <CandlestickChartIcon />
            </button>
          </div>

          <div
            className="inline-flex rounded-xl border border-border bg-surface-2 p-1"
            role="group"
            aria-label="Time range"
          >
            {RANGES.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setRange(item)}
                className={`h-7 rounded-lg px-2.5 text-xs font-semibold transition ${
                  range === item
                    ? 'bg-foreground text-background shadow-sm'
                    : 'text-muted hover:text-foreground'
                }`}
              >
                {item}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Chart Canvas */}
      <div className="relative mt-5 overflow-hidden rounded-2xl border border-border/70 bg-surface-2/60 p-2">
        <div ref={chartContainerRef} className="h-100 w-full" />

        {loading && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-surface/60 backdrop-blur-[1px]">
            <div className="inline-flex items-center gap-2 rounded-full border border-border bg-surface-2 px-3.5 py-1.5 text-xs font-medium text-foreground shadow-lg">
              <span className="h-2 w-2 animate-pulse rounded-full bg-primary" />
              Loading {range} history…
            </div>
          </div>
        )}

        {!loading && error && (
          <div className="absolute inset-0 flex items-center justify-center p-6 text-center">
            <div className="max-w-sm rounded-2xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-foreground">
              {error}
            </div>
          </div>
        )}

        {!loading && !error && candles.length === 0 && (
          <div className="absolute inset-0 flex items-center justify-center p-6 text-center text-sm text-muted">
            No historical data available for {symbol} ({range}).
          </div>
        )}
      </div>
    </section>
  )
}