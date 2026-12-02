"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

const NAV_ITEMS = [
  { href: "/features", label: "Features" },
  { href: "/platform", label: "Platform" },
  { href: "/dashboard", label: "Dashboard" },
];

type NavbarClientProps = {
  initialAuthenticated: boolean;
};

export function NavbarClient({ initialAuthenticated }: NavbarClientProps) {
  const pathname = usePathname();
  const router = useRouter();

  const [authOverride, setAuthOverride] = useState<boolean | null>(null);
  const [signingOut, setSigningOut] = useState(false);

  const isAuthenticated = authOverride ?? initialAuthenticated;

  useEffect(() => {
    const supabase = createClient();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT") {
        setAuthOverride(false);
      } else if (session?.user) {
        setAuthOverride(true);
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  const handleSignOut = async () => {
    if (signingOut) return;
    setSigningOut(true);
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
      setAuthOverride(false);
      router.push("/");
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  };

  const isActive = (href: string) =>
    pathname === href || pathname.startsWith(`${href}/`);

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
          {isAuthenticated ? (
            <button
              type="button"
              onClick={handleSignOut}
              disabled={signingOut}
              className="rounded-xl border border-border bg-surface px-4 py-2 text-sm font-medium text-foreground transition hover:bg-surface-2 disabled:opacity-50"
            >
              {signingOut ? "Signing out..." : "Sign out"}
            </button>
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