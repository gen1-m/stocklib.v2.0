"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { StockListActions } from "./stock-list-actions";
import { useWatchlists } from "./watchlist-provider";
import { FAVORITES_LIST_NAME, type EnrichedWatchlistItem } from "./types";
import { filterSupportedSymbols } from "@/lib/symbols";

type SearchAsset = {
  description: string;
  displaySymbol: string;
  symbol: string;
  type: string;
};

const usdFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function WatchlistManager() {
  const {
    watchlists,
    createNewList,
    renameList,
    makeDefaultList,
    removeList,
    toggleFavorite,
    toggleInList,
  } = useWatchlists();

  const [selectedTab, setSelectedTab] = useState<string>("ALL");
  const [newListName, setNewListName] = useState("");
  const [creatingList, setCreatingList] = useState(false);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [feedback, setFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  // Ticker quick-add search state
  const searchRef = useRef<HTMLDivElement>(null);
  const [symbolQuery, setSymbolQuery] = useState("");
  const [searchResults, setSearchResults] = useState<SearchAsset[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  useEffect(() => {
    const trimmed = symbolQuery.trim();
    const baseUrl = process.env.NEXT_PUBLIC_REALTIME_URL;
    if (!trimmed || !baseUrl) return;

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await fetch(
          `${baseUrl}/search?q=${encodeURIComponent(trimmed)}`,
          { signal: controller.signal }
        );
        if (res.ok) {
          const data = (await res.json()) as { assets?: SearchAsset[] };
          setSearchResults(filterSupportedSymbols(data.assets ?? []).slice(0, 6));
        }
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          console.error("[watchlist-search] failed", err);
        }
      } finally {
        if (!controller.signal.aborted) {
          setSearching(false);
        }
      }
    }, 250);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [symbolQuery]);

  useEffect(() => {
    if (!searchOpen) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (
        searchRef.current &&
        !searchRef.current.contains(event.target as Node)
      ) {
        setSearchOpen(false);
      }
    };
    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, [searchOpen]);

  const activeList = useMemo(
    () =>
      selectedTab === "ALL"
        ? null
        : watchlists.find((w) => w.id === selectedTab) ?? null,
    [selectedTab, watchlists]
  );

  const displayedItems = useMemo(() => {
    if (activeList) {
      return activeList.items.map((item) => ({
        ...item,
        listBadges: [activeList.name],
      }));
    }

    const bySymbol = new Map<
      string,
      EnrichedWatchlistItem & { listBadges: string[] }
    >();

    for (const list of watchlists) {
      for (const item of list.items) {
        const existing = bySymbol.get(item.symbol);
        if (existing) {
          if (!existing.listBadges.includes(list.name)) {
            existing.listBadges.push(list.name);
          }
        } else {
          bySymbol.set(item.symbol, {
            ...item,
            listBadges: [list.name],
          });
        }
      }
    }

    return Array.from(bySymbol.values());
  }, [activeList, watchlists]);

  const handleCreateList = async (e: React.SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmed = newListName.trim();
    if (!trimmed || creatingList) return;

    setCreatingList(true);
    setFeedback(null);
    try {
      const res = await createNewList(trimmed);
      setFeedback({ ok: res.ok, message: res.message });
      if (res.ok) {
        setNewListName("");
        if (res.createdListId) {
          setSelectedTab(res.createdListId);
        }
      }
    } finally {
      setCreatingList(false);
    }
  };

  const handleRenameSubmit = async (
    e: React.SubmitEvent<HTMLFormElement>,
    watchlistId: string
  ) => {
    e.preventDefault();
    const trimmed = renameValue.trim();
    if (!trimmed) return;

    const res = await renameList(watchlistId, trimmed);
    setFeedback(res);
    if (res.ok) {
      setRenamingId(null);
    }
  };

  const handleDeleteList = async (watchlistId: string) => {
    const res = await removeList(watchlistId);
    setFeedback(res);
    if (res.ok && selectedTab === watchlistId) {
      setSelectedTab("ALL");
    }
  };

  const totalUniqueSymbols = useMemo(() => {
    const set = new Set<string>();
    for (const list of watchlists) {
      for (const item of list.items) {
        set.add(item.symbol);
      }
    }
    return set.size;
  }, [watchlists]);

  const hasSymbolQuery = symbolQuery.trim().length > 0;

  return (
    <div className="space-y-6">
      {/* Header + Create Portfolio/List Bar */}
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted">
            Portfolios &amp; Watchlists
          </p>
          <h1 className="mt-1.5 text-2xl font-semibold tracking-tight sm:text-3xl">
            Watchlist
          </h1>
          <p className="mt-1 text-sm text-muted">
            All stocks you favorite or add to custom lists appear here
            automatically.
          </p>
        </div>

        <form
          onSubmit={handleCreateList}
          className="flex w-full max-w-md items-center gap-2"
        >
          <input
            type="text"
            value={newListName}
            onChange={(e) => setNewListName(e.target.value)}
            placeholder="Create list (e.g. Test portfolio, S&P 500)..."
            maxLength={48}
            className="min-w-0 flex-1 rounded-xl border border-border bg-surface px-3.5 py-2 text-sm text-foreground placeholder:text-muted focus:border-primary focus:outline-none"
          />
          <button
            type="submit"
            disabled={creatingList || newListName.trim().length < 2}
            className="shrink-0 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition hover:opacity-90 disabled:opacity-50"
          >
            {creatingList ? "Creating..." : "New list"}
          </button>
        </form>
      </div>

      {/* Quick Ticker Search to Favorite / Add Any Stock */}
      <div ref={searchRef} className="relative max-w-xl">
        <input
          type="search"
          value={symbolQuery}
          onFocus={() => setSearchOpen(true)}
          onChange={(e) => {
            const val = e.target.value;
            setSymbolQuery(val);
            setSearchOpen(true);
            if (!val.trim()) {
              setSearchResults([]);
              setSearching(false);
            }
          }}
          placeholder="Search any stock or crypto to favorite or add to a list (e.g. AMD, GOOGL)..."
          className="w-full rounded-2xl border border-border bg-surface px-4 py-2.5 text-sm text-foreground placeholder:text-muted focus:border-primary focus:outline-none"
        />

        {searchOpen && hasSymbolQuery && (
          <div className="absolute left-0 right-0 top-full z-40 mt-2 rounded-2xl border border-border bg-surface p-2 shadow-2xl shadow-black/40">
            {searching ? (
              <p className="px-3 py-2.5 text-xs text-muted">
                Searching symbols...
              </p>
            ) : searchResults.length > 0 ? (
              <div className="divide-y divide-border/60">
                {searchResults.map((asset) => (
                  <div
                    key={`${asset.symbol}-${asset.displaySymbol}`}
                    className="flex items-center justify-between gap-3 px-3 py-2.5"
                  >
                    <Link
                      href={`/dashboard/tracking/${encodeURIComponent(asset.symbol)}`}
                      onClick={() => setSearchOpen(false)}
                      className="min-w-0 flex-1 hover:opacity-80"
                    >
                      <div className="text-sm font-semibold text-foreground">
                        {asset.displaySymbol || asset.symbol}
                      </div>
                      <div className="truncate text-xs text-muted">
                        {asset.description}
                      </div>
                    </Link>

                    <StockListActions symbol={asset.symbol} />
                  </div>
                ))}
              </div>
            ) : (
              <p className="px-3 py-2.5 text-xs text-muted">
                No matching symbols found.
              </p>
            )}
          </div>
        )}
      </div>

      {feedback && (
        <p
          role="status"
          className={`text-xs font-medium ${
            feedback.ok ? "text-success" : "text-danger"
          }`}
        >
          {feedback.message}
        </p>
      )}

      {/* List Filter Pills */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setSelectedTab("ALL")}
          className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
            selectedTab === "ALL"
              ? "border-primary/50 bg-primary/15 text-foreground"
              : "border-border bg-surface text-muted hover:text-foreground"
          }`}
        >
          <span>All tracked</span>
          <span className="rounded-md bg-surface-2 px-1.5 py-0.5 text-[11px] tabular-nums text-foreground">
            {totalUniqueSymbols}
          </span>
        </button>

        {watchlists.map((list) => {
          const active = selectedTab === list.id;
          const isFavList =
            list.name.trim().toLowerCase() ===
            FAVORITES_LIST_NAME.toLowerCase();

          return (
            <button
              key={list.id}
              type="button"
              onClick={() => setSelectedTab(list.id)}
              className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                active
                  ? "border-primary/50 bg-primary/15 text-foreground"
                  : "border-border bg-surface text-muted hover:text-foreground"
              }`}
            >
              {isFavList && (
                <span className="text-amber-400" aria-hidden="true">
                  ★
                </span>
              )}
              <span>{list.name}</span>
              {list.is_default && (
                <span className="rounded bg-primary/20 px-1.5 py-0.5 text-[10px] text-primary">
                  Default
                </span>
              )}
              <span className="rounded-md bg-surface-2 px-1.5 py-0.5 text-[11px] tabular-nums text-foreground">
                {list.items.length}
              </span>
            </button>
          );
        })}
      </div>

      {/* Active List Controls (when viewing a specific list) */}
      {activeList &&
        (() => {
          const isFavoritesList =
            activeList.name.trim().toLowerCase() ===
            FAVORITES_LIST_NAME.toLowerCase();

          return (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-surface px-4 py-3">
              {renamingId === activeList.id && !isFavoritesList ? (
                <form
                  onSubmit={(e) => handleRenameSubmit(e, activeList.id)}
                  className="flex flex-wrap items-center gap-2"
                >
                  <input
                    type="text"
                    value={renameValue}
                    onChange={(e) => setRenameValue(e.target.value)}
                    minLength={2}
                    maxLength={48}
                    required
                    className="rounded-xl border border-border bg-surface-2 px-3 py-1.5 text-sm text-foreground focus:border-primary focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="rounded-xl bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground"
                  >
                    Save
                  </button>
                  <button
                    type="button"
                    onClick={() => setRenamingId(null)}
                    className="rounded-xl border border-border px-3 py-1.5 text-xs text-muted hover:text-foreground"
                  >
                    Cancel
                  </button>
                </form>
              ) : (
                <div className="flex items-center gap-2.5">
                  <h2 className="text-base font-semibold text-foreground">
                    {activeList.name}
                  </h2>
                  {activeList.is_default && (
                    <span className="rounded-full bg-primary/15 px-2.5 py-0.5 text-[11px] font-medium text-primary">
                      Default overview list
                    </span>
                  )}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2">
                {!activeList.is_default && (
                  <button
                    type="button"
                    onClick={() => makeDefaultList(activeList.id)}
                    className="rounded-xl border border-border bg-surface-2 px-3 py-1.5 text-xs font-medium text-foreground transition hover:border-primary/40"
                  >
                    Set as default
                  </button>
                )}

                {!isFavoritesList && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setRenamingId(activeList.id);
                        setRenameValue(activeList.name);
                      }}
                      className="rounded-xl border border-border bg-surface-2 px-3 py-1.5 text-xs font-medium text-muted transition hover:text-foreground"
                    >
                      Rename
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDeleteList(activeList.id)}
                      className="rounded-xl border border-border bg-surface-2 px-3 py-1.5 text-xs font-medium text-danger transition hover:bg-danger/10"
                    >
                      Delete list
                    </button>
                  </>
                )}
              </div>
            </div>
          );
        })()}

      {/* Watchlist Table */}
      {displayedItems.length > 0 ? (
        <div className="overflow-visible rounded-3xl border border-border bg-surface">
          <div className="divide-y divide-border/70">
            {displayedItems.map((item) => {
              const up =
                typeof item.changePercent === "number" &&
                item.changePercent >= 0;

              return (
                <div
                  key={`${activeList?.id ?? "ALL"}-${item.symbol}`}
                  className="flex flex-wrap items-center justify-between gap-4 px-5 py-4 transition hover:bg-surface-2/40"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <Link
                        href={`/dashboard/tracking/${encodeURIComponent(item.symbol)}`}
                        className="text-base font-semibold text-foreground hover:text-primary"
                      >
                        {item.symbol}
                      </Link>
                      <span className="truncate text-sm text-muted">
                        {item.name}
                      </span>
                    </div>

                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                      {item.listBadges.map((badge) => (
                        <span
                          key={badge}
                          className="rounded-md border border-border/80 bg-surface-2 px-2 py-0.5 text-[11px] text-muted"
                        >
                          {badge}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center gap-5">
                    <div className="text-right tabular-nums">
                      <div className="text-sm font-semibold text-foreground">
                        {item.lastPrice != null
                          ? usdFormatter.format(item.lastPrice)
                          : "—"}
                      </div>
                      <div
                        className={`text-xs font-medium ${
                          item.changePercent == null
                            ? "text-muted"
                            : up
                              ? "text-success"
                              : "text-danger"
                        }`}
                      >
                        {item.changePercent != null
                          ? `${up ? "+" : ""}${item.changePercent.toFixed(2)}%`
                          : "—"}
                      </div>
                    </div>

                    <StockListActions symbol={item.symbol} />

                    {activeList && (
                      <button
                        type="button"
                        onClick={async () => {
                          const res =
                            activeList.name.trim().toLowerCase() ===
                            FAVORITES_LIST_NAME.toLowerCase()
                              ? await toggleFavorite(item.symbol)
                              : await toggleInList(activeList.id, item.symbol);
                          setFeedback(res);
                        }}
                        title={`Remove ${item.symbol} from ${activeList.name}`}
                        className="rounded-xl border border-border bg-surface-2 px-2.5 py-1.5 text-xs text-muted transition hover:text-danger"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="rounded-3xl border border-border bg-surface p-8 text-center">
          <p className="text-base font-medium text-foreground">
            {activeList
              ? `No stocks in "${activeList.name}" yet.`
              : "Your watchlist is empty."}
          </p>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-muted">
            Use the search bar above or star any stock on the Tracking pages to
            add it to {FAVORITES_LIST_NAME} or a custom list.
          </p>
          <Link
            href="/dashboard/tracking"
            className="mt-5 inline-flex items-center justify-center rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition hover:opacity-90"
          >
            Browse live tickers
          </Link>
        </div>
      )}
    </div>
  );
}