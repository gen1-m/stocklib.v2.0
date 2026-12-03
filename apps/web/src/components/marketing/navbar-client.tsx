"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";

export type NavbarUser = {
  email: string;
  displayName: string;
  avatarUrl: string | null;
};

const NAV_ITEMS = [
  { href: "/features", label: "Features" },
  { href: "/platform", label: "Platform" },
  { href: "/dashboard", label: "Dashboard" },
];

type NavbarClientProps = {
  initialUser: NavbarUser | null;
};

export function NavbarClient({ initialUser }: NavbarClientProps) {
  const pathname = usePathname();
  const router = useRouter();
  const menuRef = useRef<HTMLDivElement>(null);

  const [userOverride, setUserOverride] = useState<
    NavbarUser | null | undefined
  >(undefined);
  const [menuOpen, setMenuOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const currentUser =
    userOverride !== undefined ? userOverride : initialUser;

  useEffect(() => {
    const supabase = createClient();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT") {
        setUserOverride(null);
        setMenuOpen(false);
      } else if (session?.user) {
        const u = session.user;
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
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  // Close dropdown on outside click or Escape key
  useEffect(() => {
    if (!menuOpen) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMenuOpen(false);
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [menuOpen]);

  const handleSignOut = async () => {
    if (signingOut) return;
    setSigningOut(true);
    setMenuOpen(false);
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
      setUserOverride(null);
      router.push("/");
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  };

  const isActive = (href: string) =>
    pathname === href || pathname.startsWith(`${href}/`);

  const initials = currentUser
    ? (currentUser.displayName.trim() || currentUser.email || "U")
        .slice(0, 2)
        .toUpperCase()
    : "";

  return (
    <header className="sticky top-0 z-50 border-b border-border/80 bg-background/80 backdrop-blur-xl">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4 lg:px-8">
        <div className="flex items-center gap-8">
          <Link
            href="/"
            aria-current={pathname === "/" ? "page" : undefined}
            className="text-lg font-semibold tracking-tight text-foreground"
          >
            StockLib
          </Link>

          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-1.5 md:flex"
          >
            {NAV_ITEMS.map((item) => {
              const active = isActive(item.href);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`relative rounded-xl px-3.5 py-2 text-sm font-medium transition ${
                    active
                      ? "bg-surface-2 text-foreground shadow-sm ring-1 ring-border"
                      : "text-muted hover:bg-surface/60 hover:text-foreground"
                  }`}
                >
                  {item.label}
                  {active && (
                    <span className="absolute inset-x-3 -bottom-4.25 h-0.5 rounded-full bg-primary" />
                  )}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-3">
          {currentUser ? (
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
                      disabled={signingOut}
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
                      {signingOut ? "Signing out..." : "Sign out"}
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <>
              <Link
                href="/auth/sign-in"
                aria-current={isActive("/auth/sign-in") ? "page" : undefined}
                className={`rounded-xl px-3.5 py-2 text-sm font-medium transition ${
                  isActive("/auth/sign-in")
                    ? "bg-surface-2 text-foreground ring-1 ring-border"
                    : "text-muted hover:text-foreground"
                }`}
              >
                Sign in
              </Link>
              <Link
                href="/auth/sign-up"
                aria-current={isActive("/auth/sign-up") ? "page" : undefined}
                className="rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition hover:opacity-90"
              >
                Create account
              </Link>
            </>
          )}
        </div>
      </div>

      {/* Mobile navigation strip */}
      <nav
        aria-label="Mobile navigation"
        className="flex items-center gap-1.5 overflow-x-auto border-t border-border/60 px-6 py-2.5 md:hidden"
      >
        {NAV_ITEMS.map((item) => {
          const active = isActive(item.href);

          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                active
                  ? "bg-surface-2 text-foreground ring-1 ring-border"
                  : "text-muted hover:text-foreground"
              }`}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>
    </header>
  );
}