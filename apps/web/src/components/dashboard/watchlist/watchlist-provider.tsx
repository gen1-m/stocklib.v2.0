"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import {
  createWatchlist,
  deleteWatchlist,
  renameWatchlist,
  setDefaultWatchlist,
  toggleFavoriteSymbol,
  toggleSymbolInWatchlist,
} from "./actions";
import {
  FAVORITES_LIST_NAME,
  type WatchlistMembershipMap,
  type WatchlistWithItems,
} from "./types";

type ActionFeedback = {
  ok: boolean;
  message: string;
};

type WatchlistContextValue = {
  watchlists: WatchlistWithItems[];
  customWatchlists: WatchlistWithItems[];
  favoritesListId: string | null;
  membershipBySymbol: WatchlistMembershipMap;
  isFavorite: (symbol: string) => boolean;
  isInCustomList: (symbol: string) => boolean;
  isTrackedAnywhere: (symbol: string) => boolean;
  getListsForSymbol: (symbol: string) => WatchlistWithItems[];
  toggleFavorite: (symbol: string) => Promise<ActionFeedback>;
  toggleInList: (
    watchlistId: string,
    symbol: string
  ) => Promise<ActionFeedback>;
  createNewList: (
    name: string,
    options?: { initialSymbol?: string; setAsDefault?: boolean }
  ) => Promise<ActionFeedback & { createdListId?: string }>;
  renameList: (watchlistId: string, name: string) => Promise<ActionFeedback>;
  makeDefaultList: (watchlistId: string) => Promise<ActionFeedback>;
  removeList: (watchlistId: string) => Promise<ActionFeedback>;
};

const WatchlistContext = createContext<WatchlistContextValue | null>(null);

type WatchlistProviderProps = {
  initialWatchlists: WatchlistWithItems[];
  initialFavoritesListId: string | null;
  children: React.ReactNode;
};

export function WatchlistProvider({
  initialWatchlists,
  initialFavoritesListId,
  children,
}: WatchlistProviderProps) {
  const router = useRouter();

  const [override, setOverride] = useState<{
    base: WatchlistWithItems[];
    watchlists: WatchlistWithItems[];
  } | null>(null);

  const [createdFavId, setCreatedFavId] = useState<string | null>(null);

  const watchlists = useMemo(
    () =>
      override && override.base === initialWatchlists
        ? override.watchlists
        : initialWatchlists,
    [override, initialWatchlists]
  );

  const updateWatchlists = useCallback(
    (updater: (prev: WatchlistWithItems[]) => WatchlistWithItems[]) => {
      setOverride((current) => {
        const baseList =
          current && current.base === initialWatchlists
            ? current.watchlists
            : initialWatchlists;
        return {
          base: initialWatchlists,
          watchlists: updater(baseList),
        };
      });
    },
    [initialWatchlists]
  );

  const membershipBySymbol = useMemo(() => {
    const map: WatchlistMembershipMap = {};
    for (const list of watchlists) {
      for (const item of list.items) {
        const sym = item.symbol.toUpperCase();
        if (!map[sym]) map[sym] = [];
        if (!map[sym].includes(list.id)) {
          map[sym].push(list.id);
        }
      }
    }
    return map;
  }, [watchlists]);

  const resolvedFavoritesId = useMemo(() => {
    if (initialFavoritesListId) return initialFavoritesListId;
    if (createdFavId) return createdFavId;
    const found = watchlists.find(
      (w) => w.name.trim().toLowerCase() === FAVORITES_LIST_NAME.toLowerCase()
    );
    return found?.id ?? null;
  }, [initialFavoritesListId, createdFavId, watchlists]);

  const customWatchlists = useMemo(
    () =>
      watchlists.filter(
        (w) =>
          w.id !== resolvedFavoritesId &&
          w.name.trim().toLowerCase() !== FAVORITES_LIST_NAME.toLowerCase()
      ),
    [watchlists, resolvedFavoritesId]
  );

  const isFavorite = useCallback(
    (symbol: string) => {
      if (!resolvedFavoritesId) return false;
      const listIds = membershipBySymbol[symbol.toUpperCase()] ?? [];
      return listIds.includes(resolvedFavoritesId);
    },
    [membershipBySymbol, resolvedFavoritesId]
  );

  const isInCustomList = useCallback(
    (symbol: string) => {
      const listIds = membershipBySymbol[symbol.toUpperCase()] ?? [];
      return listIds.some((id) => id !== resolvedFavoritesId);
    },
    [membershipBySymbol, resolvedFavoritesId]
  );

  const isTrackedAnywhere = useCallback(
    (symbol: string) => {
      const listIds = membershipBySymbol[symbol.toUpperCase()] ?? [];
      return listIds.length > 0;
    },
    [membershipBySymbol]
  );

  const getListsForSymbol = useCallback(
    (symbol: string) => {
      const ids = new Set(membershipBySymbol[symbol.toUpperCase()] ?? []);
      return watchlists.filter((w) => ids.has(w.id));
    },
    [membershipBySymbol, watchlists]
  );

  const toggleFavorite = useCallback(
    async (rawSymbol: string): Promise<ActionFeedback> => {
      const symbol = rawSymbol.trim().toUpperCase();
      if (!symbol) return { ok: false, message: "Invalid symbol." };

      const snapshot = watchlists;

      if (resolvedFavoritesId) {
        updateWatchlists((prev) =>
          prev.map((list) => {
            if (list.id !== resolvedFavoritesId) return list;
            const exists = list.items.some((i) => i.symbol === symbol);
            if (exists) {
              return {
                ...list,
                items: list.items.filter((i) => i.symbol !== symbol),
              };
            }
            return {
              ...list,
              items: [
                {
                  id: `optimistic-${symbol}`,
                  watchlistId: list.id,
                  watchlistName: list.name,
                  symbol,
                  name: symbol,
                  exchange: null,
                  currency: "USD",
                  logoUrl: null,
                  lastPrice: null,
                  changeAmount: null,
                  changePercent: null,
                  addedAt: new Date().toISOString(),
                },
                ...list.items,
              ],
            };
          })
        );
      }

      const res = await toggleFavoriteSymbol(symbol);
      if (!res.ok) {
        updateWatchlists(() => snapshot);
        return { ok: false, message: res.message };
      }

      if (res.data?.watchlist) {
        const favWl = res.data.watchlist;
        setCreatedFavId(favWl.id);
        updateWatchlists((prev) => {
          const exists = prev.some((w) => w.id === favWl.id);
          if (exists) return prev;
          return [
            {
              ...favWl,
              items: res.data?.favorited
                ? [
                    {
                      id: `optimistic-${symbol}`,
                      watchlistId: favWl.id,
                      watchlistName: favWl.name,
                      symbol,
                      name: symbol,
                      exchange: null,
                      currency: "USD",
                      logoUrl: null,
                      lastPrice: null,
                      changeAmount: null,
                      changePercent: null,
                      addedAt: new Date().toISOString(),
                    },
                  ]
                : [],
            },
            ...prev,
          ];
        });
      }

      router.refresh();
      return { ok: true, message: res.message };
    },
    [watchlists, resolvedFavoritesId, updateWatchlists, router]
  );

  const toggleInList = useCallback(
    async (watchlistId: string, rawSymbol: string): Promise<ActionFeedback> => {
      const symbol = rawSymbol.trim().toUpperCase();
      if (!watchlistId || !symbol) {
        return { ok: false, message: "Invalid list or symbol." };
      }
      if (watchlistId === resolvedFavoritesId) {
        return {
          ok: false,
          message: `Use the Favorite button for ${FAVORITES_LIST_NAME}.`,
        };
      }

      const snapshot = watchlists;

      updateWatchlists((prev) =>
        prev.map((list) => {
          if (list.id !== watchlistId) return list;
          const exists = list.items.some((i) => i.symbol === symbol);
          if (exists) {
            return {
              ...list,
              items: list.items.filter((i) => i.symbol !== symbol),
            };
          }
          return {
            ...list,
            items: [
              {
                id: `optimistic-${watchlistId}-${symbol}`,
                watchlistId: list.id,
                watchlistName: list.name,
                symbol,
                name: symbol,
                exchange: null,
                currency: "USD",
                logoUrl: null,
                lastPrice: null,
                changeAmount: null,
                changePercent: null,
                addedAt: new Date().toISOString(),
              },
              ...list.items,
            ],
          };
        })
      );

      const res = await toggleSymbolInWatchlist(watchlistId, symbol);
      if (!res.ok) {
        updateWatchlists(() => snapshot);
        return { ok: false, message: res.message };
      }

      router.refresh();
      return { ok: true, message: res.message };
    },
    [watchlists, resolvedFavoritesId, updateWatchlists, router]
  );

  const createNewList = useCallback(
    async (
      name: string,
      options?: { initialSymbol?: string; setAsDefault?: boolean }
    ) => {
      const res = await createWatchlist(name, options);
      if (res.ok && res.data) {
        const created = res.data;
        updateWatchlists((prev) => {
          const base = created.is_default
            ? prev.map((w) => ({ ...w, is_default: false }))
            : prev;
          if (base.some((w) => w.id === created.id)) return base;
          return [...base, created];
        });
        router.refresh();
        return { ok: true, message: res.message, createdListId: created.id };
      }
      return { ok: false, message: res.message };
    },
    [updateWatchlists, router]
  );

  const renameList = useCallback(
    async (watchlistId: string, name: string) => {
      const res = await renameWatchlist(watchlistId, name);
      if (res.ok) {
        const trimmed = name.trim();
        updateWatchlists((prev) =>
          prev.map((w) => (w.id === watchlistId ? { ...w, name: trimmed } : w))
        );
        router.refresh();
      }
      return { ok: res.ok, message: res.message };
    },
    [updateWatchlists, router]
  );

  const makeDefaultList = useCallback(
    async (watchlistId: string) => {
      const res = await setDefaultWatchlist(watchlistId);
      if (res.ok) {
        updateWatchlists((prev) =>
          prev.map((w) => ({ ...w, is_default: w.id === watchlistId }))
        );
        router.refresh();
      }
      return { ok: res.ok, message: res.message };
    },
    [updateWatchlists, router]
  );

  const removeList = useCallback(
    async (watchlistId: string) => {
      const res = await deleteWatchlist(watchlistId);
      if (res.ok) {
        updateWatchlists((prev) => prev.filter((w) => w.id !== watchlistId));
        router.refresh();
      }
      return { ok: res.ok, message: res.message };
    },
    [updateWatchlists, router]
  );

  const value = useMemo<WatchlistContextValue>(
    () => ({
      watchlists,
      customWatchlists,
      favoritesListId: resolvedFavoritesId,
      membershipBySymbol,
      isFavorite,
      isInCustomList,
      isTrackedAnywhere,
      getListsForSymbol,
      toggleFavorite,
      toggleInList,
      createNewList,
      renameList,
      makeDefaultList,
      removeList,
    }),
    [
      watchlists,
      customWatchlists,
      resolvedFavoritesId,
      membershipBySymbol,
      isFavorite,
      isInCustomList,
      isTrackedAnywhere,
      getListsForSymbol,
      toggleFavorite,
      toggleInList,
      createNewList,
      renameList,
      makeDefaultList,
      removeList,
    ]
  );

  return (
    <WatchlistContext.Provider value={value}>
      {children}
    </WatchlistContext.Provider>
  );
}

export function useWatchlists() {
  const ctx = useContext(WatchlistContext);
  if (!ctx) {
    throw new Error("useWatchlists must be used inside WatchlistProvider");
  }
  return ctx;
}