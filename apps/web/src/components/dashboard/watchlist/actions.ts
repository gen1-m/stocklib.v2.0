"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { refreshSymbols } from "@/app/dashboard/actions";
import { getStaleCutoffIso } from "@/lib/staleness";
import {
  FAVORITES_LIST_NAME,
  type EnrichedWatchlistItem,
  type WatchlistRecord,
  type WatchlistWithItems,
} from "./types";
import { isSupportedSymbol } from "@/lib/symbols";

const STALE_MINUTES = 10;

export type MutationResult<T = undefined> = {
  ok: boolean;
  message: string;
  data?: T;
};

function normalizeSymbol(raw: string): string {
  return raw.trim().toUpperCase();
}

function isFavoritesListName(name: string): boolean {
  return name.trim().toLowerCase() === FAVORITES_LIST_NAME.toLowerCase();
}

function revalidateDashboardWatchlists() {
  revalidatePath("/dashboard", "layout");
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/watchlist");
  revalidatePath("/dashboard/tracking");
}

async function requireUser() {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    throw new Error("You must be signed in.");
  }

  return { supabase, user };
}

async function ensureFavoritesList(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
): Promise<WatchlistRecord> {
  const { data: lists, error } = await supabase
    .from("watchlists")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: true });

  if (error) {
    throw new Error(error.message);
  }

  const typedLists = (lists ?? []) as WatchlistRecord[];

  const existingFavorites = typedLists.find((list) =>
    isFavoritesListName(list.name),
  );

  if (existingFavorites) {
    return existingFavorites;
  }

  const hasDefault = typedLists.some((list) => list.is_default);

  const { data: created, error: insertError } = await supabase
    .from("watchlists")
    .insert({
      user_id: userId,
      name: FAVORITES_LIST_NAME,
      is_default: !hasDefault,
    })
    .select("*")
    .single();

  if (insertError || !created) {
    throw new Error(insertError?.message || "Failed to create favorites list.");
  }

  return created as WatchlistRecord;
}

/**
 * Guarantees `symbol` exists in `companies` (satisfying the `watchlist_items.symbol` FK).
 * If `companies` already exists, a Finnhub rate-limit on price refresh won't block list insertion.
 */
async function ensureSymbolCached(
  supabase: Awaited<ReturnType<typeof createClient>>,
  symbol: string,
) {
  if (!isSupportedSymbol(symbol)) {
    throw new Error(`Symbol "${symbol}" is not supported.`);
  }

  const [{ data: existingCompany }, { data: existingPrice }] =
    await Promise.all([
      supabase
        .from("companies")
        .select("symbol")
        .eq("symbol", symbol)
        .maybeSingle(),
      supabase
        .from("price_cache")
        .select("symbol, fetched_at")
        .eq("symbol", symbol)
        .maybeSingle(),
    ]);

  if (!existingCompany) {
    await refreshSymbols([symbol]);
    return;
  }

  const cutoff = getStaleCutoffIso(STALE_MINUTES);
  if (!existingPrice?.fetched_at || existingPrice.fetched_at < cutoff) {
    try {
      await refreshSymbols([symbol]);
    } catch (err) {
      console.warn(
        `[watchlist] non-blocking quote refresh failed for ${symbol}`,
        err,
      );
    }
  }
}

export async function getUserWatchlistsState(): Promise<{
  watchlists: WatchlistWithItems[];
  favoritesListId: string | null;
}> {
  const { supabase, user } = await requireUser();

  const { data: watchlistsData, error: wlError } = await supabase
    .from("watchlists")
    .select("*")
    .eq("user_id", user.id)
    .order("is_default", { ascending: false })
    .order("created_at", { ascending: true });

  if (wlError) {
    throw new Error(wlError.message);
  }

  const watchlists = (watchlistsData ?? []) as WatchlistRecord[];

  if (!watchlists.length) {
    return { watchlists: [], favoritesListId: null };
  }

  const { data: itemsData, error: itemsError } = await supabase
    .from("watchlist_items")
    .select("id, watchlist_id, symbol, added_at")
    .eq("user_id", user.id)
    .order("added_at", { ascending: false });

  if (itemsError) {
    throw new Error(itemsError.message);
  }

  const rawItems = (itemsData ?? []) as Array<{
    id: string;
    watchlist_id: string;
    symbol: string;
    added_at: string;
  }>;

  const uniqueSymbols = Array.from(
    new Set(rawItems.map((i) => normalizeSymbol(i.symbol)).filter(Boolean)),
  );

  let companiesMap = new Map<
    string,
    {
      symbol: string;
      name: string;
      exchange: string | null;
      currency: string | null;
      logo_url: string | null;
    }
  >();

  let pricesMap = new Map<
    string,
    {
      symbol: string;
      last_price: number | null;
      change_amount: number | null;
      change_percent: number | null;
      fetched_at: string | null;
    }
  >();

  if (uniqueSymbols.length > 0) {
    const [{ data: companies }, { data: prices }] = await Promise.all([
      supabase
        .from("companies")
        .select("symbol, name, exchange, currency, logo_url")
        .in("symbol", uniqueSymbols),
      supabase
        .from("price_cache")
        .select("symbol, last_price, change_amount, change_percent, fetched_at")
        .in("symbol", uniqueSymbols),
    ]);

    const cutoff = getStaleCutoffIso(STALE_MINUTES);
    const currentPrices = prices ?? [];
    const staleSymbols = uniqueSymbols
      .filter((sym) => {
        const row = currentPrices.find((p) => p.symbol === sym);
        return !row?.fetched_at || row.fetched_at < cutoff;
      })
      .sort();

    let finalPrices = currentPrices;
    if (staleSymbols.length > 0) {
      try {
        await refreshSymbols(staleSymbols);
        const { data: refreshedPrices } = await supabase
          .from("price_cache")
          .select(
            "symbol, last_price, change_amount, change_percent, fetched_at",
          )
          .in("symbol", uniqueSymbols);
        finalPrices = refreshedPrices ?? currentPrices;
      } catch (err) {
        console.error("[watchlist] background price refresh failed", err);
      }
    }

    companiesMap = new Map(
      (companies ?? []).map((c) => [normalizeSymbol(c.symbol), c]),
    );
    pricesMap = new Map(finalPrices.map((p) => [normalizeSymbol(p.symbol), p]));
  }

  const listNameMap = new Map(watchlists.map((w) => [w.id, w.name]));

  const itemsByList = new Map<string, EnrichedWatchlistItem[]>();
  for (const item of rawItems) {
    const sym = normalizeSymbol(item.symbol);
    const company = companiesMap.get(sym);
    const price = pricesMap.get(sym);

    const enriched: EnrichedWatchlistItem = {
      id: item.id,
      watchlistId: item.watchlist_id,
      watchlistName: listNameMap.get(item.watchlist_id) ?? "Watchlist",
      symbol: sym,
      name: company?.name ?? sym,
      exchange: company?.exchange ?? null,
      currency: company?.currency ?? "USD",
      logoUrl: company?.logo_url ?? null,
      lastPrice: price?.last_price != null ? Number(price.last_price) : null,
      changeAmount:
        price?.change_amount != null ? Number(price.change_amount) : null,
      changePercent:
        price?.change_percent != null ? Number(price.change_percent) : null,
      addedAt: item.added_at,
    };

    const existing = itemsByList.get(item.watchlist_id) ?? [];
    existing.push(enriched);
    itemsByList.set(item.watchlist_id, existing);
  }

  const enrichedLists: WatchlistWithItems[] = watchlists.map((wl) => ({
    ...wl,
    items: itemsByList.get(wl.id) ?? [],
  }));

  const favList = watchlists.find((w) => isFavoritesListName(w.name)) ?? null;

  return {
    watchlists: enrichedLists,
    favoritesListId: favList?.id ?? null,
  };
}

export async function toggleFavoriteSymbol(
  rawSymbol: string,
): Promise<MutationResult<{ favorited: boolean; watchlist: WatchlistRecord }>> {
  try {
    const symbol = normalizeSymbol(rawSymbol);
    if (!symbol || !isSupportedSymbol(symbol)) {
      return {
        ok: false,
        message: `Symbol "${rawSymbol}" is not supported.`,
      };
    }
    const { supabase, user } = await requireUser();
    const favList = await ensureFavoritesList(supabase, user.id);

    const { data: existing } = await supabase
      .from("watchlist_items")
      .select("id")
      .eq("watchlist_id", favList.id)
      .eq("user_id", user.id)
      .eq("symbol", symbol)
      .maybeSingle();

    if (existing) {
      const { error: deleteError } = await supabase
        .from("watchlist_items")
        .delete()
        .eq("id", existing.id);

      if (deleteError) {
        return { ok: false, message: deleteError.message };
      }

      revalidateDashboardWatchlists();

      return {
        ok: true,
        message: `Removed ${symbol} from ${FAVORITES_LIST_NAME}.`,
        data: { favorited: false, watchlist: favList },
      };
    }

    await ensureSymbolCached(supabase, symbol);

    const { error: insertError } = await supabase
      .from("watchlist_items")
      .insert({
        watchlist_id: favList.id,
        user_id: user.id,
        symbol,
      });

    if (insertError) {
      return { ok: false, message: insertError.message };
    }

    revalidateDashboardWatchlists();

    return {
      ok: true,
      message: `Added ${symbol} to ${FAVORITES_LIST_NAME}.`,
      data: { favorited: true, watchlist: favList },
    };
  } catch (err) {
    return {
      ok: false,
      message:
        err instanceof Error ? err.message : "Failed to update favorite.",
    };
  }
}

export async function toggleSymbolInWatchlist(
  watchlistId: string,
  rawSymbol: string,
): Promise<MutationResult<{ added: boolean }>> {
  try {
    const symbol = normalizeSymbol(rawSymbol);
    if (!watchlistId || !symbol || !isSupportedSymbol(symbol)) {
      return {
        ok: false,
        message: `Symbol "${rawSymbol}" is not supported.`,
      };
    }

    const { supabase, user } = await requireUser();

    const { data: targetList, error: listFetchError } = await supabase
      .from("watchlists")
      .select("id, name")
      .eq("id", watchlistId)
      .eq("user_id", user.id)
      .maybeSingle();

    if (listFetchError) {
      return { ok: false, message: listFetchError.message };
    }

    if (!targetList) {
      return { ok: false, message: "List not found." };
    }

    if (isFavoritesListName(targetList.name)) {
      return {
        ok: false,
        message: `Use the Favorite button to manage "${FAVORITES_LIST_NAME}".`,
      };
    }

    const { data: existing } = await supabase
      .from("watchlist_items")
      .select("id")
      .eq("watchlist_id", watchlistId)
      .eq("user_id", user.id)
      .eq("symbol", symbol)
      .maybeSingle();

    if (existing) {
      const { error: deleteError } = await supabase
        .from("watchlist_items")
        .delete()
        .eq("id", existing.id);

      if (deleteError) {
        return { ok: false, message: deleteError.message };
      }

      revalidateDashboardWatchlists();

      return {
        ok: true,
        message: `Removed ${symbol} from ${targetList.name}.`,
        data: { added: false },
      };
    }

    await ensureSymbolCached(supabase, symbol);

    const { error: insertError } = await supabase
      .from("watchlist_items")
      .insert({
        watchlist_id: watchlistId,
        user_id: user.id,
        symbol,
      });

    if (insertError) {
      return { ok: false, message: insertError.message };
    }

    revalidateDashboardWatchlists();

    return {
      ok: true,
      message: `Added ${symbol} to ${targetList.name}.`,
      data: { added: true },
    };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : "Failed to update list.",
    };
  }
}

export async function createWatchlist(
  rawName: string,
  options?: { initialSymbol?: string; setAsDefault?: boolean },
): Promise<MutationResult<WatchlistWithItems>> {
  try {
    const name = rawName.trim();
    if (name.length < 2 || name.length > 48) {
      return {
        ok: false,
        message: "List name must be between 2 and 48 characters.",
      };
    }

    if (isFavoritesListName(name)) {
      return {
        ok: false,
        message: `"${FAVORITES_LIST_NAME}" is reserved for your favorites.`,
      };
    }

    const { supabase, user } = await requireUser();

    const { data: existingLists, error: existingError } = await supabase
      .from("watchlists")
      .select("id, name, is_default")
      .eq("user_id", user.id);

    if (existingError) {
      return { ok: false, message: existingError.message };
    }

    const duplicate = (existingLists ?? []).some(
      (l) => l.name.trim().toLowerCase() === name.toLowerCase(),
    );

    if (duplicate) {
      return {
        ok: false,
        message: `A list named "${name}" already exists.`,
      };
    }

    const shouldBeDefault =
      options?.setAsDefault || !(existingLists ?? []).some((l) => l.is_default);

    if (shouldBeDefault) {
      await supabase
        .from("watchlists")
        .update({ is_default: false })
        .eq("user_id", user.id)
        .eq("is_default", true);
    }

    const { data: created, error: createError } = await supabase
      .from("watchlists")
      .insert({
        user_id: user.id,
        name,
        is_default: shouldBeDefault,
      })
      .select("*")
      .single();

    if (createError || !created) {
      return {
        ok: false,
        message: createError?.message || "Failed to create list.",
      };
    }

    const initialItems: EnrichedWatchlistItem[] = [];

    if (options?.initialSymbol) {
      const symbol = normalizeSymbol(options.initialSymbol);
      if (symbol && isSupportedSymbol(symbol)) {
        await ensureSymbolCached(supabase, symbol);
        const { data: insertedItem, error: itemError } = await supabase
          .from("watchlist_items")
          .insert({
            watchlist_id: created.id,
            user_id: user.id,
            symbol,
          })
          .select("id, added_at")
          .single();

        if (!itemError && insertedItem) {
          initialItems.push({
            id: insertedItem.id,
            watchlistId: created.id,
            watchlistName: created.name,
            symbol,
            name: symbol,
            exchange: null,
            currency: "USD",
            logoUrl: null,
            lastPrice: null,
            changeAmount: null,
            changePercent: null,
            addedAt: insertedItem.added_at,
          });
        }
      }
    }

    revalidateDashboardWatchlists();

    return {
      ok: true,
      message: `Created "${name}".`,
      data: {
        ...(created as WatchlistRecord),
        items: initialItems,
      },
    };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : "Failed to create list.",
    };
  }
}

export async function renameWatchlist(
  watchlistId: string,
  rawName: string,
): Promise<MutationResult> {
  try {
    const name = rawName.trim();
    if (name.length < 2 || name.length > 48) {
      return {
        ok: false,
        message: "List name must be between 2 and 48 characters.",
      };
    }

    if (isFavoritesListName(name)) {
      return {
        ok: false,
        message: `"${FAVORITES_LIST_NAME}" is a reserved list name.`,
      };
    }

    const { supabase, user } = await requireUser();

    const { data: target } = await supabase
      .from("watchlists")
      .select("id, name")
      .eq("id", watchlistId)
      .eq("user_id", user.id)
      .maybeSingle();

    if (!target) {
      return { ok: false, message: "List not found." };
    }

    if (isFavoritesListName(target.name)) {
      return {
        ok: false,
        message: `"${FAVORITES_LIST_NAME}" cannot be renamed.`,
      };
    }

    const { error } = await supabase
      .from("watchlists")
      .update({ name, updated_at: new Date().toISOString() })
      .eq("id", watchlistId)
      .eq("user_id", user.id);

    if (error) {
      return { ok: false, message: error.message };
    }

    revalidateDashboardWatchlists();

    return { ok: true, message: "List renamed." };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : "Failed to rename list.",
    };
  }
}

export async function setDefaultWatchlist(
  watchlistId: string,
): Promise<MutationResult> {
  try {
    const { supabase, user } = await requireUser();

    await supabase
      .from("watchlists")
      .update({ is_default: false })
      .eq("user_id", user.id)
      .eq("is_default", true);

    const { error } = await supabase
      .from("watchlists")
      .update({ is_default: true, updated_at: new Date().toISOString() })
      .eq("id", watchlistId)
      .eq("user_id", user.id);

    if (error) {
      return { ok: false, message: error.message };
    }

    revalidateDashboardWatchlists();

    return { ok: true, message: "Default list updated." };
  } catch (err) {
    return {
      ok: false,
      message:
        err instanceof Error ? err.message : "Failed to set default list.",
    };
  }
}

export async function deleteWatchlist(
  watchlistId: string,
): Promise<MutationResult> {
  try {
    const { supabase, user } = await requireUser();

    const { data: target } = await supabase
      .from("watchlists")
      .select("id, name, is_default")
      .eq("id", watchlistId)
      .eq("user_id", user.id)
      .maybeSingle();

    if (!target) {
      return { ok: false, message: "List not found." };
    }

    if (isFavoritesListName(target.name)) {
      return {
        ok: false,
        message: `"${FAVORITES_LIST_NAME}" cannot be deleted.`,
      };
    }

    await supabase
      .from("watchlist_items")
      .delete()
      .eq("watchlist_id", watchlistId)
      .eq("user_id", user.id);

    const { error } = await supabase
      .from("watchlists")
      .delete()
      .eq("id", watchlistId)
      .eq("user_id", user.id);

    if (error) {
      return { ok: false, message: error.message };
    }

    if (target.is_default) {
      const { data: remaining } = await supabase
        .from("watchlists")
        .select("id, name")
        .eq("user_id", user.id)
        .order("created_at", { ascending: true });

      if (remaining && remaining.length > 0) {
        const nextDefault =
          remaining.find((l) => isFavoritesListName(l.name)) ?? remaining[0];

        await supabase
          .from("watchlists")
          .update({ is_default: true })
          .eq("id", nextDefault.id);
      }
    }

    revalidateDashboardWatchlists();

    return { ok: true, message: "List deleted." };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : "Failed to delete list.",
    };
  }
}
