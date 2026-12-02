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
  type IPriceLine,
  type ISeriesApi,
  type UTCTimestamp,
} from 'lightweight-charts'
import {
  AreaChartIcon,
  CandlestickChartIcon,
  createCurrencyFormatter,
  dateTimeFormatter,
  deduplicateAndSortCandles,
  volumeFormatter,
  type CandleLookup,
  type ChartMode,
  type HistoricalCandle,
  type HistoricalResponse,
} from './chart-utils'

type IntradayRange = '1D' | '5D'
type IntradayInterval = '1min' | '5min' | '15min'

type Props = {
  symbol: string
  currency?: string | null
  previousClose?: number | null
  dayHigh?: number | null
  dayLow?: number | null
}

const INTRADAY_RANGES: IntradayRange[] = ['1D', '5D']

const INTRADAY_INTERVALS: Array<{ value: IntradayInterval; label: string }> = [
  { value: '1min', label: '1m' },
  { value: '5min', label: '5m' },
  { value: '15min', label: '15m' },
]

export default function IntradayPriceChart({
  symbol,
  currency,
  previousClose,
  dayHigh,
  dayLow,
}: Props) {
  const chartContainerRef = useRef<HTMLDivElement>(null)
  const chartRef = useRef<IChartApi | null>(null)
  const areaSeriesRef = useRef<ISeriesApi<'Area'> | null>(null)
  const candleSeriesRef = useRef<ISeriesApi<'Candlestick'> | null>(null)
  const volumeSeriesRef = useRef<ISeriesApi<'Histogram'> | null>(null)
  const priceLinesRef = useRef<{
    series: ISeriesApi<'Area' | 'Candlestick'> | null
    lines: IPriceLine[]
  }>({ series: null, lines: [] })
  const candleLookupRef = useRef<CandleLookup>(new Map())

  const [range, setRange] = useState<IntradayRange>('1D')
  const [interval, setInterval] = useState<IntradayInterval>('5min')
  const [chartMode, setChartMode] = useState<ChartMode>('candles')
  const [refreshTick, setRefreshTick] = useState(0)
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

  const sessionStats = useMemo(() => {
    if (candles.length === 0) return null
    const first = candles[0]
    const last = candles[candles.length - 1]
    const baseline =
      range === '1D' && typeof previousClose === 'number' && previousClose > 0
        ? previousClose
        : first.open
    const diff = last.close - baseline
    const pct = baseline !== 0 ? (diff / baseline) * 100 : 0
    return {
      latestClose: last.close,
      diff,
      pct,
      isPositive: diff >= 0,
    }
  }, [candles, range, previousClose])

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

  useEffect(() => {
    const container = chartContainerRef.current
    if (!container) return

    const chart = createChart(container, {
      height: 400,
      width: container.clientWidth,
      layout: {
        textColor: '#8fa3bf',
        background: { type: ColorType.Solid, color: 'transparent' },
        fontFamily: 'inherit',
      },
      grid: {
        vertLines: { color: 'rgba(34, 49, 77, 0.35)', style: LineStyle.Dotted },
        horzLines: { color: 'rgba(34, 49, 77, 0.55)', style: LineStyle.Dotted },
      },
      rightPriceScale: {
        borderVisible: false,
        autoScale: true,
        scaleMargins: { top: 0.18, bottom: 0.22 },
      },
      timeScale: {
        borderVisible: false,
        timeVisible: true,
        secondsVisible: false,
        rightOffset: 0,
        barSpacing: 8,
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
      handleScroll: { vertTouchDrag: false },
    })

    const areaSeries = chart.addSeries(AreaSeries, {
      lineWidth: 2,
      lineColor: '#22c55e',
      topColor: 'rgba(34, 197, 94, 0.24)',
      bottomColor: 'rgba(34, 197, 94, 0.0)',
      visible: false,
      priceFormat: { type: 'price', precision: 2, minMove: 0.01 },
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
      visible: true,
      priceFormat: { type: 'price', precision: 2, minMove: 0.01 },
    })

    const volumeSeries = chart.addSeries(HistogramSeries, {
      priceFormat: { type: 'volume' },
      priceScaleId: 'volume',
      lastValueVisible: false,
      priceLineVisible: false,
    })

    chart.priceScale('volume').applyOptions({
      scaleMargins: { top: 0.82, bottom: 0 },
    })

    chart.subscribeCrosshairMove((param) => {
      if (!param.time || typeof param.time !== 'number') {
        setHoveredCandle(null)
        return
      }
      setHoveredCandle(candleLookupRef.current.get(param.time) ?? null)
    })

    chartRef.current = chart
    areaSeriesRef.current = areaSeries
    candleSeriesRef.current = candleSeries
    volumeSeriesRef.current = volumeSeries

    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0]
      if (!entry || !chartRef.current) return
      chartRef.current.applyOptions({ width: Math.floor(entry.contentRect.width) })
    })

    resizeObserver.observe(container)

    return () => {
      resizeObserver.disconnect()
      chart.remove()
      chartRef.current = null
      areaSeriesRef.current = null
      candleSeriesRef.current = null
      volumeSeriesRef.current = null
      priceLinesRef.current = { series: null, lines: [] }
    }
  }, [])

  useEffect(() => {
    chartRef.current?.applyOptions({
      localization: {
        priceFormatter: (price: number) => priceFormatter.format(price),
      },
    })
  }, [priceFormatter])

  useEffect(() => {
    areaSeriesRef.current?.applyOptions({ visible: chartMode === 'area' })
    candleSeriesRef.current?.applyOptions({ visible: chartMode === 'candles' })
  }, [chartMode])

  // Render key intraday levels (Prev close, Day high, Day low) on 1D
  useEffect(() => {
    const activeSeries =
      chartMode === 'candles' ? candleSeriesRef.current : areaSeriesRef.current

    if (priceLinesRef.current.series) {
      for (const line of priceLinesRef.current.lines) {
        priceLinesRef.current.series.removePriceLine(line)
      }
      priceLinesRef.current = { series: null, lines: [] }
    }

    if (range !== '1D' || !activeSeries) return

    const lines: IPriceLine[] = []

    if (typeof previousClose === 'number' && previousClose > 0) {
      lines.push(
        activeSeries.createPriceLine({
          price: previousClose,
          color: '#8fa3bf',
          lineWidth: 1,
          lineStyle: LineStyle.Dashed,
          axisLabelVisible: true,
          title: 'Prev close',
        })
      )
    }

    if (typeof dayHigh === 'number' && dayHigh > 0) {
      lines.push(
        activeSeries.createPriceLine({
          price: dayHigh,
          color: 'rgba(34, 197, 94, 0.55)',
          lineWidth: 1,
          lineStyle: LineStyle.Dotted,
          axisLabelVisible: false,
          title: 'High',
        })
      )
    }

    if (typeof dayLow === 'number' && dayLow > 0) {
      lines.push(
        activeSeries.createPriceLine({
          price: dayLow,
          color: 'rgba(239, 68, 68, 0.55)',
          lineWidth: 1,
          lineStyle: LineStyle.Dotted,
          axisLabelVisible: false,
          title: 'Low',
        })
      )
    }

    priceLinesRef.current = { series: activeSeries, lines }
  }, [range, previousClose, dayHigh, dayLow, chartMode])

  useEffect(() => {
    const controller = new AbortController()

    const fetchIntradayData = async () => {
      setLoading(true)
      setError(null)
      setHoveredCandle(null)

      try {
        const baseUrl = process.env.NEXT_PUBLIC_REALTIME_URL
        if (!baseUrl) throw new Error('Missing NEXT_PUBLIC_REALTIME_URL')

        const params = new URLSearchParams({ symbol, range })
        if (range === '1D') {
          params.set('interval', interval)
        }

        const response = await fetch(`${baseUrl}/historical?${params.toString()}`, {
          signal: controller.signal,
        })

        if (!response.ok) throw new Error('Unable to load intraday price data.')

        const result: HistoricalResponse = await response.json()
        const sorted = deduplicateAndSortCandles(result.data ?? [])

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

        const baseline =
          range === '1D' && typeof previousClose === 'number' && previousClose > 0
            ? previousClose
            : sorted[0].open
        const isPositive = sorted[sorted.length - 1].close >= baseline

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
                ? 'rgba(34, 197, 94, 0.25)'
                : 'rgba(239, 68, 68, 0.25)',
          }))
        )

        chartRef.current?.priceScale('right').applyOptions({ autoScale: true })
        chartRef.current?.timeScale().fitContent()
      } catch (err) {
        if ((err as Error).name === 'AbortError') return
        setError(err instanceof Error ? err.message : 'Failed to load intraday data.')
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }

    fetchIntradayData()
    return () => controller.abort()
  }, [symbol, range, interval, previousClose, refreshTick])

  const activeIntervalLabel =
    range === '1D' ? interval.replace('min', 'm') : '15m'

  return (
    <div>
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-5 items-center rounded-full border border-border bg-surface-2 px-2.5 text-[11px] font-medium tabular-nums text-muted">
              {hoveredCandle
                ? dateTimeFormatter.format(new Date(hoveredCandle.timestamp * 1000))
                : `${range} · ${activeIntervalLabel}`}
            </span>
          </div>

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
            ) : sessionStats ? (
              <div className="flex flex-wrap items-center gap-2 text-sm tabular-nums">
                <span className="font-semibold text-foreground">
                  {priceFormatter.format(sessionStats.latestClose)}
                </span>
                <span
                  className={`font-medium ${
                    sessionStats.isPositive ? 'text-success' : 'text-danger'
                  }`}
                >
                  {sessionStats.isPositive ? '+' : ''}
                  {priceFormatter.format(sessionStats.diff)} (
                  {sessionStats.isPositive ? '+' : ''}
                  {sessionStats.pct.toFixed(2)}%)
                </span>
                <span className="text-xs text-muted">
                  {range === '1D' && previousClose ? 'vs prev close' : `over ${range}`}
                </span>
              </div>
            ) : (
              <p className="text-sm text-muted">
                Intraday session candles and volume tape.
              </p>
            )}
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {/* Refresh intraday candles */}
          <button
            type="button"
            onClick={() => setRefreshTick((t) => t + 1)}
            disabled={loading}
            aria-label="Refresh intraday data"
            title="Refresh intraday data"
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-surface-2 text-muted transition hover:text-foreground disabled:opacity-50"
          >
            <svg
              viewBox="0 0 16 16"
              fill="none"
              className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`}
              aria-hidden="true"
            >
              <path
                d="M13.5 8A5.5 5.5 0 1 1 11.9 4.1M13.5 2.5V5.5H10.5"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>

          {/* Interval selector (1D) */}
          {range === '1D' && (
            <div
              className="inline-flex rounded-xl border border-border bg-surface-2 p-1"
              role="group"
              aria-label="Candle interval"
            >
              {INTRADAY_INTERVALS.map((item) => (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => setInterval(item.value)}
                  className={`h-7 rounded-lg px-2 text-xs font-semibold transition ${
                    interval === item.value
                      ? 'bg-primary/20 text-primary'
                      : 'text-muted hover:text-foreground'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          )}

          {/* Chart mode icons */}
          <div
            className="inline-flex rounded-xl border border-border bg-surface-2 p-1"
            role="group"
            aria-label="Chart type"
          >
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
          </div>

          {/* Intraday session range */}
          <div
            className="inline-flex rounded-xl border border-border bg-surface-2 p-1"
            role="group"
            aria-label="Intraday range"
          >
            {INTRADAY_RANGES.map((item) => (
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

      <div className="relative mt-5 overflow-hidden rounded-2xl border border-border/70 bg-surface-2/60 p-2">
        <div ref={chartContainerRef} className="h-100 w-full" />

        {loading && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-surface/60 backdrop-blur-[1px]">
            <div className="inline-flex items-center gap-2 rounded-full border border-border bg-surface-2 px-3.5 py-1.5 text-xs font-medium text-foreground shadow-lg">
              <span className="h-2 w-2 animate-pulse rounded-full bg-primary" />
              Loading {range} intraday…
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
            No intraday data available for {symbol} ({range}).
          </div>
        )}
      </div>
    </div>
  )
}