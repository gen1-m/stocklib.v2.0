export type QuoteItem = {
  symbol: string;
  price: number | null;
  change?: number | null;
  percentChange: number | null;
  high?: number | null;
  low?: number | null;
  open?: number | null;
  previousClose?: number | null;
  timestamp?: number;
};

export type MarketStatus = {
  exchange: string;
  isOpen: boolean;
  holiday: string;
};

export type SearchAsset = {
  description: string;
  displaySymbol: string;
  symbol: string;
  type: string;
};

export type HistoricalCandle = {
  timestamp: number;
  open: number;
  high: number;
  low: number;
  close: number;
};

export type RecommendationTrendItem = {
  period?: string;
  strongBuy?: number;
  buy?: number;
  hold?: number;
  sell?: number;
  strongSell?: number;
};

export type CandleBar = {
  h: string;
  mb: string;
  up: boolean;
};

export type ShowcaseData = {
  nvdaPercentChange: number | null;
  nvdaCandles: HistoricalCandle[];
  nvdaIntervalLabel: string;
  watchlistQuotes: Record<string, QuoteItem>;
  marketOpen: boolean | null;
  aaplMetrics: {
    high52W: number | null;
    low52W: number | null;
    peRatio: number | null;
    divYield: number | null;
  };
  aaplConsensus: {
    strongBuy: number;
    buy: number;
    hold: number;
    sell: number;
    label: string;
  } | null;
};

export type TelemetrySnapshot = {
  apiOnline: boolean;
  marketOpen: boolean | null;
  exchange: string;
  holiday: string;
};