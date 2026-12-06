import { createClient } from "@/lib/supabase/server";
import { refreshSymbols } from "./actions";
import { getStaleCutoffIso } from "@/lib/staleness";
import { isSupportedSymbol } from "@/lib/symbols";
import DashboardOverviewClient, {
  type OverviewWatchlist,
  type PriceSnapshot,
} from "./dashboard-overview-client";

type RawWatchlist = {
  id: string;
  name: string;
  is_default: boolean;
  created_at: string;
  watchlist_items: Array<{
    id: string;
    symbol: string;
    added_at: string;
    companies: {
      symbol: string;
      name: string;
    } | null;
  }> | null;
};

type PriceRow = {
  symbol: string;
  last_price: number | null;
  change_percent: number | null;
  fetched_at: string | null;
};

const STALE_MINUTES = 10;

export default async function DashboardPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: rawWatchlists } = await supabase
    .from("watchlists")
    .select(
      `
      id,
      name,
      is_default,
      created_at,
      watchlist_items (
        id,
        symbol,
        added_at,
        companies (
          symbol,
          name
        )
      )
    `,
    )
    .eq("user_id", user!.id)
    .order("is_default", { ascending: false })
    .order("created_at", { ascending: true });

  const watchlists: OverviewWatchlist[] = (
    (rawWatchlists ?? []) as unknown as RawWatchlist[]
  ).map((list) => {
    const seen = new Set<string>();
    const items = (list.watchlist_items ?? [])
      .map((item) => ({
        id: item.id,
        symbol: item.symbol?.trim().toUpperCase() ?? "",
        name: item.companies?.name ?? item.symbol?.trim().toUpperCase() ?? "",
      }))
      .filter((item) => {
        if (!isSupportedSymbol(item.symbol) || seen.has(item.symbol)) {
          return false;
        }
        seen.add(item.symbol);
        return true;
      });

    return {
      id: list.id,
      name: list.name,
      isDefault: Boolean(list.is_default),
      items,
    };
  });

  const allSymbols = Array.from(
    new Set(
      watchlists.flatMap((list) => list.items.map((item) => item.symbol)),
    ),
  );

  let { data: prices } = allSymbols.length
    ? await supabase
        .from("price_cache")
        .select("symbol, last_price, change_percent, fetched_at")
        .in("symbol", allSymbols)
    : { data: [] as PriceRow[] };

  const staleCutoffIso = getStaleCutoffIso(STALE_MINUTES);

  const staleOrMissing = allSymbols.filter((symbol) => {
    const row = (prices ?? []).find((price) => price.symbol === symbol);
    if (!row?.fetched_at) return true;
    return row.fetched_at < staleCutoffIso;
  });

  if (staleOrMissing.length) {
    await refreshSymbols(staleOrMissing);

    const refreshed = await supabase
      .from("price_cache")
      .select("symbol, last_price, change_percent, fetched_at")
      .in("symbol", allSymbols);

    prices = refreshed.data ?? [];
  }

  const priceSnapshots: Record<string, PriceSnapshot> = {};
  for (const row of prices ?? []) {
    priceSnapshots[row.symbol] = {
      lastPrice: row.last_price ?? null,
      changePercent: row.change_percent ?? null,
    };
  }

  return (
    <div className="space-y-6">
      <section className="space-y-2">
        <p className="text-sm font-medium uppercase tracking-[0.2em] text-muted">
          Overview
        </p>
        <h1 className="text-3xl font-semibold tracking-tight md:text-4xl">
          Portfolio &amp; market command center
        </h1>
        <p className="max-w-2xl text-sm text-muted md:text-base">
          Simulate an equal-weight $10,000 portfolio across your favorite stocks
          or any watchlist, inspect asset contributions, and follow live news.
        </p>
      </section>

      <DashboardOverviewClient
        watchlists={watchlists}
        prices={priceSnapshots}
      />
    </div>
  );
}