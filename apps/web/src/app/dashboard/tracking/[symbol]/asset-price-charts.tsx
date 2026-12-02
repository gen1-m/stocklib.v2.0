'use client'

import { useState } from 'react'
import HistoricalPriceChart from './historical-price-chart'
import IntradayPriceChart from './intraday-price-chart'

type ViewMode = 'general' | 'intraday'

type Props = {
  symbol: string
  currency?: string | null
  previousClose?: number | null
  dayHigh?: number | null
  dayLow?: number | null
}

export default function AssetPriceCharts({
  symbol,
  currency,
  previousClose,
  dayHigh,
  dayLow,
}: Props) {
  const [viewMode, setViewMode] = useState<ViewMode>('general')

  return (
    <section className="rounded-3xl border border-border bg-surface p-6">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-semibold tracking-tight">Price chart</h2>

        <div
          className="inline-flex rounded-xl border border-border bg-surface-2 p-1"
          role="tablist"
          aria-label="Chart workspace mode"
        >
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'general'}
            onClick={() => setViewMode('general')}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              viewMode === 'general'
                ? 'bg-primary text-primary-foreground shadow-sm'
                : 'text-muted hover:text-foreground'
            }`}
          >
            General
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'intraday'}
            onClick={() => setViewMode('intraday')}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              viewMode === 'intraday'
                ? 'bg-primary text-primary-foreground shadow-sm'
                : 'text-muted hover:text-foreground'
            }`}
          >
            Day trading
          </button>
        </div>
      </div>

      {viewMode === 'general' ? (
        <HistoricalPriceChart symbol={symbol} currency={currency} />
      ) : (
        <IntradayPriceChart
          symbol={symbol}
          currency={currency}
          previousClose={previousClose}
          dayHigh={dayHigh}
          dayLow={dayLow}
        />
      )}
    </section>
  )
}