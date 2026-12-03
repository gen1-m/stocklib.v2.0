import { createClient } from "@/lib/supabase/server";
import { NavbarClient, type NavbarUser } from "./navbar-client";

export async function Navbar() {
  let initialUser: NavbarUser | null = null;

  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (user) {
      const { data: profile } = await supabase
        .from("profiles")
        .select("display_name, avatar_url")
        .eq("id", user.id)
        .maybeSingle();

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

      initialUser = {
        email: user.email ?? "",
        displayName,
        avatarUrl,
      };
    }
  } catch {
    initialUser = null;
  }

  return <NavbarClient initialUser={initialUser} />;
}