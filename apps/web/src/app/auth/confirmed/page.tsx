import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ConfirmedBroadcast } from "./confirmed-broadcast";

export default async function EmailConfirmedPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/auth/sign-in?success=Email%20confirmed.%20Please%20sign%20in.");
  }

  const username =
    (typeof user.user_metadata?.display_name === "string" &&
      user.user_metadata.display_name.trim()) ||
    (typeof user.user_metadata?.displayName === "string" &&
      user.user_metadata.displayName.trim()) ||
    user.email?.split("@")[0] ||
    "there";

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-6 py-12 text-foreground">
      <ConfirmedBroadcast />

      <div className="w-full max-w-md rounded-3xl border border-border bg-surface p-8 text-center shadow-2xl">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-300">
          <svg
            viewBox="0 0 20 20"
            fill="none"
            className="h-6 w-6"
            aria-hidden="true"
          >
            <path
              d="M4.5 10.5L8.25 14.25L15.5 6.5"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>

        <h1 className="mt-5 text-2xl font-semibold tracking-tight">
          Welcome {username} to StockLib!
        </h1>

        <p className="mt-3 text-sm leading-6 text-muted">
          Your email address is confirmed, therefore you can close this page now.
        </p>

        <div className="mt-6">
          <Link
            href="/dashboard"
            className="inline-flex w-full items-center justify-center rounded-2xl bg-primary px-4 py-3 text-sm font-medium text-primary-foreground transition hover:opacity-90"
          >
            Go to dashboard
          </Link>
        </div>
      </div>
    </main>
  );
}