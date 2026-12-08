import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { SettingsForm } from "./settings-form";

export default async function SettingsPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/auth/sign-in");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("display_name, avatar_url, first_name, last_name, date_of_birth")
    .eq("id", user.id)
    .maybeSingle();

  const metaDisplayName =
    typeof user.user_metadata?.display_name === "string"
      ? user.user_metadata.display_name
      : typeof user.user_metadata?.displayName === "string"
        ? user.user_metadata.displayName
        : "";

  const fallbackName = metaDisplayName || user.email?.split("@")[0] || "";

  const initialDisplayName =
    typeof profile?.display_name === "string" && profile.display_name.trim()
      ? profile.display_name
      : fallbackName;

  const metaAvatarUrl =
    typeof user.user_metadata?.avatar_url === "string"
      ? user.user_metadata.avatar_url
      : typeof user.user_metadata?.avatarUrl === "string"
        ? user.user_metadata.avatarUrl
        : null;

  const initialAvatarUrl =
    typeof profile?.avatar_url === "string" && profile.avatar_url.trim()
      ? profile.avatar_url
      : metaAvatarUrl;

  const firstName =
    (typeof profile?.first_name === "string" && profile.first_name.trim()) ||
    (typeof user.user_metadata?.first_name === "string" &&
      user.user_metadata.first_name.trim()) ||
    "";

  const lastName =
    (typeof profile?.last_name === "string" && profile.last_name.trim()) ||
    (typeof user.user_metadata?.last_name === "string" &&
      user.user_metadata.last_name.trim()) ||
    "";

  const dateOfBirth =
    (typeof profile?.date_of_birth === "string" &&
      profile.date_of_birth.trim()) ||
    (typeof user.user_metadata?.date_of_birth === "string" &&
      user.user_metadata.date_of_birth.trim()) ||
    "";

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold tracking-tight">Settings</h2>
        <p className="mt-1 text-sm text-muted">
          Manage your profile picture, username, and account security.
        </p>
      </div>

      <SettingsForm
        email={user.email ?? ""}
        firstName={firstName}
        lastName={lastName}
        dateOfBirth={dateOfBirth}
        initialDisplayName={initialDisplayName}
        initialAvatarUrl={initialAvatarUrl}
      />
    </div>
  );
}