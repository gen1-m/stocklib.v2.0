"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { NavLinks } from "./nav-links";
import { filterSupportedSymbols } from "@/lib/symbols";

type SearchAsset = {
  description: string;
  displaySymbol: string;
  symbol: string;
  type: string;
};

type SearchNewsItem = {
  id: number;
  category: string;
  datetime: number | null;
  headline: string;
  related: string;
  source: string;
  summary: string;
  url: string;
};

type SearchResponse = {
  query: string;
  assets: SearchAsset[];
  news: SearchNewsItem[];
  topSymbol: string | null;
};

export type DashboardUser = {
  email: string;
  displayName: string;
  avatarUrl: string | null;
};

type TopbarProps = {
  user: DashboardUser;
};

function getPageTitle(pathname: string): string {
  if (pathname === "/dashboard") return "Overview";
  if (pathname.startsWith("/dashboard/watchlist")) return "Watchlist";
  if (pathname.startsWith("/dashboard/settings")) return "Settings";
  if (pathname.startsWith("/dashboard/tracking/")) {
    const symbol = decodeURIComponent(
      pathname.replace("/dashboard/tracking/", "").split("/")[0] ?? "",
    ).toUpperCase();
    return symbol ? `Tracking · ${symbol}` : "Tracking";
  }
  if (pathname.startsWith("/dashboard/tracking")) return "Tracking";

  const lastSegment = pathname.split("/").filter(Boolean).pop() ?? "Overview";
  return lastSegment.charAt(0).toUpperCase() + lastSegment.slice(1);
}

export function Topbar({ user }: TopbarProps) {
  const router = useRouter();
  const searchContainerRef = useRef<HTMLDivElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  const [userOverride, setUserOverride] = useState<DashboardUser | null>(null);
  const currentUser = userOverride ?? user;

  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResponse | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);

  const trimmedQuery = query.trim();
  const hasQuery = trimmedQuery.length > 0;
  const showDropdown = isFocused && hasQuery;

  const pathname = usePathname();
  const pageTitle = getPageTitle(pathname);

  // Sync live profile/avatar updates from Supabase Auth state
  useEffect(() => {
    const supabase = createClient();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      const u = session?.user;
      if (!u) return;

      const displayName =
        (typeof u.user_metadata?.display_name === "string" &&
          u.user_metadata.display_name) ||
        (typeof u.user_metadata?.displayName === "string" &&
          u.user_metadata.displayName) ||
        u.email?.split("@")[0] ||
        "Account";

      const avatarUrl =
        typeof u.user_metadata?.avatar_url === "string"
          ? u.user_metadata.avatar_url
          : typeof u.user_metadata?.avatarUrl === "string"
            ? u.user_metadata.avatarUrl
            : null;

      setUserOverride({
        email: u.email ?? "",
        displayName,
        avatarUrl,
      });
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  // Close search dropdown on outside click
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (!searchContainerRef.current) return;
      if (!searchContainerRef.current.contains(event.target as Node)) {
        setIsFocused(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Close avatar dropdown on outside click or Escape key
  useEffect(() => {
    if (!menuOpen) return;

    function handlePointerDown(event: PointerEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMenuOpen(false);
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [menuOpen]);

  // Close mobile sidebar drawer on Escape key
  useEffect(() => {
    if (!mobileNavOpen) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMobileNavOpen(false);
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [mobileNavOpen]);

  useEffect(() => {
    if (!hasQuery) {
      return;
    }

    const controller = new AbortController();

    const timeout = window.setTimeout(async () => {
      try {
        setIsLoading(true);

        const realtimeBase = process.env.NEXT_PUBLIC_REALTIME_URL;

        if (!realtimeBase) {
          throw new Error("Missing NEXT_PUBLIC_REALTIME_URL");
        }

        const response = await fetch(
          `${realtimeBase}/search?q=${encodeURIComponent(trimmedQuery)}`,
          { signal: controller.signal },
        );

        if (!response.ok) {
          throw new Error("Search request failed");
        }

        const data: SearchResponse = await response.json();
        setResults({
          ...data,
          assets: filterSupportedSymbols(data.assets ?? []),
        });
      } catch (error) {
        if ((error as Error).name === "AbortError") return;

        console.error("[topbar-search] failed", error);
        setResults({
          query: trimmedQuery,
          assets: [],
          news: [],
          topSymbol: null,
        });
      } finally {
        setIsLoading(false);
      }
    }, 250);

    return () => {
      controller.abort();
      window.clearTimeout(timeout);
    };
  }, [hasQuery, trimmedQuery]);

  function handleAssetSelect(symbol: string) {
    setQuery("");
    setResults(null);
    setIsFocused(false);
    router.push(`/dashboard/tracking/${encodeURIComponent(symbol)}`);
  }

  function handleSubmit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();

    if (results?.assets?.length) {
      handleAssetSelect(results.assets[0].symbol);
    }
  }

  async function handleSignOut() {
    if (isSigningOut) return;
    try {
      setIsSigningOut(true);

      const supabase = createClient();
      const { error } = await supabase.auth.signOut();

      if (error) {
        console.error("[auth] sign out failed", error);
        setIsSigningOut(false);
        return;
      }

      setMenuOpen(false);
      router.push("/auth/sign-in");
      router.refresh();
    } catch {
      setIsSigningOut(false);
    }
  }

  const initials = (currentUser.displayName.trim() || currentUser.email || "U")
    .slice(0, 2)
    .toUpperCase();

  return (
    <>
      <header className="border-b border-border bg-background/80 px-4 py-4 backdrop-blur-xl md:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            {/* Mobile Sidebar Trigger */}
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-expanded={mobileNavOpen}
              aria-controls="mobile-dashboard-nav"
              aria-label="Open navigation menu"
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-surface text-foreground transition hover:bg-surface-2 lg:hidden"
            >
              <svg
                viewBox="0 0 20 20"
                fill="none"
                className="h-4 w-4"
                aria-hidden="true"
              >
                <path
                  d="M3 5.5H17M3 10H17M3 14.5H17"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                />
              </svg>
            </button>

            <div>
              <p className="text-xs uppercase tracking-[0.2em] text-muted sm:text-sm">
                Dashboard
              </p>
              <h2 className="mt-0.5 text-lg font-semibold tracking-tight sm:mt-1 sm:text-xl">
                {pageTitle}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3">
            <div
              ref={searchContainerRef}
              className="relative hidden w-104 md:block"
            >
              <form onSubmit={handleSubmit}>
                <input
                  type="search"
                  value={query}
                  onChange={(event) => {
                    const next = event.target.value;
                    setQuery(next);

                    if (!next.trim()) {
                      setResults(null);
                    }
                  }}
                  onFocus={() => setIsFocused(true)}
                  placeholder="Search by name of the stock, crypto, forex..."
                  className="w-full rounded-full border border-border bg-surface px-4 py-2 text-sm text-foreground outline-none transition placeholder:text-muted focus:border-primary"
                />
              </form>

              {showDropdown && (
                <div className="absolute left-0 right-0 top-[calc(100%+0.5rem)] z-50 rounded-2xl border border-border bg-background p-3 shadow-2xl">
                  {isLoading ? (
                    <p className="px-2 py-3 text-sm text-muted">Searching…</p>
                  ) : results &&
                    (results.assets.length || results.news.length) ? (
                    <div className="space-y-4">
                      {!!results.assets.length && (
                        <section>
                          <p className="px-2 pb-2 text-xs uppercase tracking-[0.18em] text-muted">
                            Assets
                          </p>
                          <div className="space-y-1">
                            {results.assets.slice(0, 6).map((asset) => (
                              <button
                                key={`${asset.symbol}-${asset.displaySymbol}`}
                                type="button"
                                onClick={() => handleAssetSelect(asset.symbol)}
                                className="w-full rounded-xl px-3 py-3 text-left transition hover:bg-surface"
                              >
                                <div className="flex items-center justify-between gap-3">
                                  <div className="min-w-0">
                                    <p className="truncate text-sm font-medium">
                                      {asset.description || asset.symbol}
                                    </p>
                                    <p className="truncate text-xs text-muted">
                                      {asset.displaySymbol || asset.symbol}
                                    </p>
                                  </div>
                                  <span className="shrink-0 text-xs text-muted">
                                    {asset.type || "Asset"}
                                  </span>
                                </div>
                              </button>
                            ))}
                          </div>
                        </section>
                      )}

                      {!!results.news.length && (
                        <section>
                          <p className="px-2 pb-2 text-xs uppercase tracking-[0.18em] text-muted">
                            Related news
                          </p>
                          <div className="space-y-1">
                            {results.news.slice(0, 3).map((item) => (
                              <a
                                key={item.id}
                                href={item.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="block rounded-xl px-3 py-3 transition hover:bg-surface"
                              >
                                <p className="line-clamp-1 text-sm font-medium">
                                  {item.headline}
                                </p>
                                <p className="mt-1 line-clamp-1 text-xs text-muted">
                                  {item.source || "Unknown source"}
                                </p>
                              </a>
                            ))}
                          </div>
                        </section>
                      )}
                    </div>
                  ) : (
                    <p className="px-2 py-3 text-sm text-muted">
                      No matches found.
                    </p>
                  )}
                </div>
              )}
            </div>

            <Link
              href="/"
              className="hidden rounded-full border border-border px-4 py-2 text-sm transition hover:bg-surface sm:inline-flex"
            >
              Landing page
            </Link>

            <button
              type="button"
              className="rounded-full bg-primary px-3.5 py-2 text-xs font-medium text-primary-foreground transition hover:opacity-90 sm:px-4 sm:text-sm"
            >
              New alert
            </button>

            {/* Avatar Dropdown Menu */}
            <div ref={menuRef} className="relative">
              <button
                type="button"
                onClick={() => setMenuOpen((prev) => !prev)}
                aria-expanded={menuOpen}
                aria-haspopup="menu"
                aria-label="Open account menu"
                className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full border border-border bg-surface-2 text-xs font-semibold text-foreground transition hover:border-primary/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                {currentUser.avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={currentUser.avatarUrl}
                    alt={currentUser.displayName}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <span>{initials}</span>
                )}
              </button>

              {menuOpen && (
                <div
                  role="menu"
                  aria-label="Account actions"
                  className="absolute right-0 mt-2 w-56 overflow-hidden rounded-2xl border border-border bg-surface p-1.5 shadow-2xl shadow-black/30"
                >
                  <div className="border-b border-border/70 px-3 py-2.5">
                    <p className="truncate text-sm font-semibold text-foreground">
                      {currentUser.displayName}
                    </p>
                    {currentUser.email && (
                      <p className="truncate text-xs text-muted">
                        {currentUser.email}
                      </p>
                    )}
                  </div>

                  <div className="py-1">
                    <Link
                      href="/dashboard/settings"
                      role="menuitem"
                      onClick={() => setMenuOpen(false)}
                      className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-foreground transition hover:bg-surface-2"
                    >
                      <svg
                        viewBox="0 0 16 16"
                        fill="none"
                        className="h-4 w-4 text-muted"
                        aria-hidden="true"
                      >
                        <circle
                          cx="8"
                          cy="5.25"
                          r="2.75"
                          stroke="currentColor"
                          strokeWidth="1.4"
                        />
                        <path
                          d="M3 13.5C3.6 11.2 5.5 10 8 10C10.5 10 12.4 11.2 13 13.5"
                          stroke="currentColor"
                          strokeWidth="1.4"
                          strokeLinecap="round"
                        />
                      </svg>
                      Edit profile
                    </Link>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={handleSignOut}
                      disabled={isSigningOut}
                      className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm text-danger transition hover:bg-danger/10 disabled:opacity-50"
                    >
                      <svg
                        viewBox="0 0 16 16"
                        fill="none"
                        className="h-4 w-4"
                        aria-hidden="true"
                      >
                        <path
                          d="M6.5 2.5H3.75A1.25 1.25 0 0 0 2.5 3.75v8.5A1.25 1.25 0 0 0 3.75 13.5H6.5M10.5 11L13.5 8L10.5 5M13.5 8H6"
                          stroke="currentColor"
                          strokeWidth="1.4"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                      {isSigningOut ? "Signing out…" : "Sign out"}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Mobile Slide-Over Navigation Drawer */}
      {mobileNavOpen && (
        <div
          id="mobile-dashboard-nav"
          role="dialog"
          aria-modal="true"
          aria-label="Dashboard navigation"
          className="fixed inset-0 z-50 flex lg:hidden"
        >
          {/* Backdrop */}
          <div
            onClick={() => setMobileNavOpen(false)}
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
            aria-hidden="true"
          />

          {/* Drawer Panel */}
          <div className="relative z-10 flex h-full w-72 max-w-[82vw] flex-col border-r border-border bg-surface px-5 py-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <Link
                href="/"
                onClick={() => setMobileNavOpen(false)}
                className="text-xl font-semibold tracking-tight text-foreground"
              >
                StockLib
              </Link>

              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                aria-label="Close navigation menu"
                className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-border bg-surface-2 text-muted transition hover:text-foreground"
              >
                <svg
                  viewBox="0 0 16 16"
                  fill="none"
                  className="h-4 w-4"
                  aria-hidden="true"
                >
                  <path
                    d="M4 4L12 12M12 4L4 12"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                  />
                </svg>
              </button>
            </div>

            <p className="mt-2 text-sm leading-6 text-muted">
              A focused workspace for market research, watchlists, and signals.
            </p>

            <div className="mt-8">
              <NavLinks onNavigate={() => setMobileNavOpen(false)} />
            </div>

            <div className="mt-auto border-t border-border pt-4">
              <Link
                href="/"
                onClick={() => setMobileNavOpen(false)}
                className="flex w-full items-center justify-center rounded-2xl border border-border bg-surface-2 px-4 py-2.5 text-sm font-medium text-foreground transition hover:border-primary/40"
              >
                Back to landing page
              </Link>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
