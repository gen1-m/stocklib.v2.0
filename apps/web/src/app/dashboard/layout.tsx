import { redirect } from "next/navigation";
import { Sidebar } from "@/components/dashboard/sidebar";
import { Topbar, type DashboardUser } from "@/components/dashboard/topbar";
import { WatchlistProvider } from "@/components/dashboard/watchlist/watchlist-provider";
import { getUserWatchlistsState } from "@/components/dashboard/watchlist/actions";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    redirect("/auth/sign-in");
  }

  const [{ data: profile }, watchlistState] = await Promise.all([
    supabase
      .from("profiles")
      .select("display_name, avatar_url")
      .eq("id", user.id)
      .maybeSingle(),
    getUserWatchlistsState().catch(() => ({
      watchlists: [],
      favoritesListId: null,
    })),
  ]);

  const metaDisplayName =
    typeof user.user_metadata?.display_name === "string"
      ? user.user_metadata.display_name
      : typeof user.user_metadata?.displayName === "string"
        ? user.user_metadata.displayName
        : "";

  const displayName =
    (typeof profile?.display_name === "string" &&
      profile.display_name.trim()) ||
    metaDisplayName ||
    user.email?.split("@")[0] ||
    "Account";

  const metaAvatarUrl =
    typeof user.user_metadata?.avatar_url === "string"
      ? user.user_metadata.avatar_url
      : typeof user.user_metadata?.avatarUrl === "string"
        ? user.user_metadata.avatarUrl
        : null;

  const avatarUrl =
    typeof profile?.avatar_url === "string" && profile.avatar_url.trim()
      ? profile.avatar_url
      : metaAvatarUrl;

  const dashboardUser: DashboardUser = {
    email: user.email ?? "",
    displayName,
    avatarUrl,
  };

  return (
    <WatchlistProvider
      initialWatchlists={watchlistState.watchlists}
      initialFavoritesListId={watchlistState.favoritesListId}
    >
      <div className="h-dvh overflow-hidden bg-background text-foreground">
        <div className="mx-auto flex h-full max-w-screen overflow-hidden">
          <div className="shrink-0">
            <Sidebar />
          </div>

          <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
            <div className="relative z-50 shrink-0">
              <Topbar user={dashboardUser} />
            </div>

            <main className="min-h-0 flex-1 overflow-y-auto p-4 md:p-6 lg:p-8">
              {children}
            </main>
          </div>
        </div>
      </div>
    </WatchlistProvider>
  );
}