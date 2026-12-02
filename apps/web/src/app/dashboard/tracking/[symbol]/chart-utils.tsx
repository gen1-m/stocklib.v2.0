export type ChartMode = 'area' | 'candles'

export type HistoricalCandle = {
  timestamp: number
  open: number
  high: number
  low: number
  close: number
  volume: number | null
}

export type CandleLookup = Map<number, HistoricalCandle>

export type HistoricalResponse = {
  symbol: string
  range: string
  interval: string
  data: HistoricalCandle[]
}

export function createCurrencyFormatter(currency?: string | null) {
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

export const volumeFormatter = new Intl.NumberFormat('en-US', {
  notation: 'compact',
  maximumFractionDigits: 1,
})

export const dateFormatter = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  timeZone: 'UTC',
})

export const dateTimeFormatter = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
  timeZone: 'UTC',
  timeZoneName: 'short',
})

export function deduplicateAndSortCandles(raw: HistoricalCandle[]): HistoricalCandle[] {
  const map = new Map<number, HistoricalCandle>()
  for (const item of raw) {
    if (Number.isFinite(item.timestamp)) {
      map.set(item.timestamp, item)
    }
  }
  return Array.from(map.values()).sort((a, b) => a.timestamp - b.timestamp)
}

export function AreaChartIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="none" className="h-4 w-4" aria-hidden="true">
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

export function CandlestickChartIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="none" className="h-4 w-4" aria-hidden="true">
      <path
        d="M5 2.5V4.5M5 10.5V13.5M11 3.5V6M11 11.5V13.5"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
      <rect x="3.5" y="4.5" width="3" height="6" rx="0.75" fill="currentColor" />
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