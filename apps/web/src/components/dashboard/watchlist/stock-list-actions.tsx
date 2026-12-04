"use client";

import { useEffect, useRef, useState } from "react";
import { useWatchlists } from "./watchlist-provider";

type StockListActionsProps = {
  symbol: string;
  size?: "sm" | "md";
};

export function StockListActions({
  symbol,
  size = "sm",
}: StockListActionsProps) {
  const {
    customWatchlists,
    membershipBySymbol,
    isFavorite,
    isInCustomList,
    toggleFavorite,
    toggleInList,
    createNewList,
  } = useWatchlists();

  const containerRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [newListName, setNewListName] = useState("");
  const [creating, setCreating] = useState(false);
  const [pendingListId, setPendingListId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const normalizedSymbol = symbol.trim().toUpperCase();
  const favorited = isFavorite(normalizedSymbol);
  const inCustomList = isInCustomList(normalizedSymbol);
  const memberListIds = new Set(membershipBySymbol[normalizedSymbol] ?? []);
  const selectedCustomCount = customWatchlists.filter((list) =>
    memberListIds.has(list.id)
  ).length;

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
        setErrorMsg(null);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        setErrorMsg(null);
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const handleToggleCustomList = async (watchlistId: string) => {
    if (pendingListId) return;
    setErrorMsg(null);
    setPendingListId(watchlistId);
    try {
      const res = await toggleInList(watchlistId, normalizedSymbol);
      if (!res.ok) {
        setErrorMsg(res.message);
      }
    } finally {
      setPendingListId(null);
    }
  };

  const handleCreateAndAdd = async (e: React.SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    e.stopPropagation();
    const trimmed = newListName.trim();
    if (!trimmed || creating) return;

    setCreating(true);
    setErrorMsg(null);
    try {
      const res = await createNewList(trimmed, {
        initialSymbol: normalizedSymbol,
      });
      if (!res.ok) {
        setErrorMsg(res.message);
        return;
      }
      setNewListName("");
    } finally {
      setCreating(false);
    }
  };

  const btnDimensions =
    size === "md" ? "h-9 px-3 text-xs gap-1.5" : "h-8 w-8 text-xs";

  return (
    <div
      ref={containerRef}
      onClick={(e) => e.stopPropagation()}
      className="relative inline-flex items-center gap-1.5"
    >
      {/* Favorite Button -> "My favorite stocks" */}
      <button
        type="button"
        onClick={() => toggleFavorite(normalizedSymbol)}
        aria-pressed={favorited}
        title={
          favorited
            ? `Remove ${normalizedSymbol} from My favorite stocks`
            : `Add ${normalizedSymbol} to My favorite stocks`
        }
        className={`inline-flex items-center justify-center rounded-xl border transition ${btnDimensions} ${
          favorited
            ? "border-amber-400/40 bg-amber-400/15 text-amber-400"
            : "border-border bg-surface-2 text-muted hover:border-primary/40 hover:text-foreground"
        }`}
      >
        <svg
          viewBox="0 0 16 16"
          fill={favorited ? "currentColor" : "none"}
          className="h-3.5 w-3.5 shrink-0"
          aria-hidden="true"
        >
          <path
            d="M8 1.75L9.85 5.5L14 6.1L11 9.02L11.71 13.15L8 11.2L4.29 13.15L5 9.02L2 6.1L6.15 5.5L8 1.75Z"
            stroke="currentColor"
            strokeWidth="1.35"
            strokeLinejoin="round"
          />
        </svg>
        {size === "md" && <span>{favorited ? "Favorited" : "Favorite"}</span>}
      </button>

      {/* Add to List (+) Button -> Custom lists only */}
      <button
        type="button"
        onClick={() => {
          setOpen((prev) => !prev);
          setErrorMsg(null);
        }}
        aria-expanded={open}
        aria-haspopup="dialog"
        title={
          inCustomList
            ? `${normalizedSymbol} is in a list (manage lists)`
            : `Add ${normalizedSymbol} to a list`
        }
        className={`inline-flex items-center justify-center rounded-xl border transition ${btnDimensions} ${
          inCustomList
            ? "border-primary/40 bg-primary/15 text-primary"
            : "border-border bg-surface-2 text-muted hover:border-primary/40 hover:text-foreground"
        }`}
      >
        <svg
          viewBox="0 0 16 16"
          fill="none"
          className="h-3.5 w-3.5 shrink-0"
          aria-hidden="true"
        >
          <path
            d="M8 3.25V12.75M3.25 8H12.75"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </svg>
        {size === "md" && (
          <span>{inCustomList ? "In a list" : "Add to list"}</span>
        )}
      </button>

      {/* Popover (Custom lists only) */}
      {open && (
        <div
          role="dialog"
          aria-label={`Custom lists for ${normalizedSymbol}`}
          className="absolute right-0 top-full z-50 mt-2 w-64 rounded-2xl border border-border bg-surface p-3 shadow-2xl shadow-black/40"
        >
          <div className="flex items-center justify-between border-b border-border/70 pb-2">
            <span className="text-xs font-semibold text-foreground">
              Save {normalizedSymbol} to list
            </span>
            <span className="text-[11px] text-muted">
              {selectedCustomCount} selected
            </span>
          </div>

          <div className="mt-2 max-h-44 space-y-1 overflow-y-auto pr-0.5">
            {customWatchlists.length > 0 ? (
              customWatchlists.map((list) => {
                const checked = memberListIds.has(list.id);
                const busy = pendingListId === list.id;

                return (
                  <button
                    key={list.id}
                    type="button"
                    disabled={busy}
                    onClick={() => handleToggleCustomList(list.id)}
                    className="flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left text-xs transition hover:bg-surface-2 disabled:opacity-60"
                  >
                    <span className="min-w-0 truncate font-medium text-foreground">
                      {list.name}
                    </span>

                    <span
                      className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border transition ${
                        checked
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border bg-background"
                      }`}
                    >
                      {checked && (
                        <svg
                          viewBox="0 0 12 12"
                          fill="none"
                          className="h-3 w-3"
                          aria-hidden="true"
                        >
                          <path
                            d="M2.5 6L5 8.5L9.5 3.5"
                            stroke="currentColor"
                            strokeWidth="1.6"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                      )}
                    </span>
                  </button>
                );
              })
            ) : (
              <p className="px-2 py-2 text-xs text-muted">
                No custom lists yet. Create one below.
              </p>
            )}
          </div>

          {/* Inline Create New List */}
          <form
            onSubmit={handleCreateAndAdd}
            className="mt-2.5 border-t border-border/70 pt-2.5"
          >
            <div className="flex gap-1.5">
              <input
                type="text"
                value={newListName}
                onChange={(e) => setNewListName(e.target.value)}
                placeholder="New list (e.g. S&P 500)..."
                maxLength={48}
                className="min-w-0 flex-1 rounded-xl border border-border bg-surface-2 px-2.5 py-1.5 text-xs text-foreground placeholder:text-muted focus:border-primary focus:outline-none"
              />
              <button
                type="submit"
                disabled={creating || newListName.trim().length < 2}
                className="shrink-0 rounded-xl bg-primary px-2.5 py-1.5 text-xs font-semibold text-primary-foreground transition hover:opacity-90 disabled:opacity-50"
              >
                {creating ? "..." : "Add"}
              </button>
            </div>
            {errorMsg && (
              <p className="mt-1.5 text-[11px] text-danger">{errorMsg}</p>
            )}
          </form>
        </div>
      )}
    </div>
  );
}