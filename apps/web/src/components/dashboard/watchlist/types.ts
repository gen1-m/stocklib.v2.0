export const FAVORITES_LIST_NAME = "My favorite stocks";

export type WatchlistRecord = {
  id: string;
  user_id: string;
  name: string;
  is_default: boolean;
  created_at: string;
  updated_at: string;
};

export type WatchlistItemRecord = {
  id: string;
  watchlist_id: string;
  symbol: string;
  added_at: string;
};

export type EnrichedWatchlistItem = {
  id: string;
  watchlistId: string;
  watchlistName: string;
  symbol: string;
  name: string;
  exchange: string | null;
  currency: string | null;
  logoUrl: string | null;
  lastPrice: number | null;
  changeAmount: number | null;
  changePercent: number | null;
  addedAt: string;
};

export type WatchlistWithItems = WatchlistRecord & {
  items: EnrichedWatchlistItem[];
};

export type WatchlistMembershipMap = Record<string, string[]>; // symbol -> watchlistId[]