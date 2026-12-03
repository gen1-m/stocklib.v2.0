"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export type ActionResult = {
  ok: boolean;
  message: string;
  avatarUrl?: string | null;
};

const MAX_AVATAR_BYTES = 2 * 1024 * 1024; // 2 MB
const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);

export async function updateDisplayName(
  rawDisplayName: string
): Promise<ActionResult> {
  const displayName = rawDisplayName.trim();

  if (displayName.length < 2 || displayName.length > 32) {
    return {
      ok: false,
      message: "Username must be between 2 and 32 characters.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { ok: false, message: "You must be signed in." };
  }

  const { error: profileError } = await supabase
    .from("profiles")
    .upsert(
      {
        id: user.id,
        display_name: displayName,
      },
      { onConflict: "id" }
    );

  if (profileError) {
    return {
      ok: false,
      message: profileError.message || "Failed to update username.",
    };
  }

  await supabase.auth.updateUser({
    data: { display_name: displayName },
  });

  revalidatePath("/dashboard");
  revalidatePath("/dashboard/settings");
  revalidatePath("/", "layout");

  return { ok: true, message: "Username updated." };
}

export async function uploadAvatar(formData: FormData): Promise<ActionResult> {
  const file = formData.get("avatar");

  if (!(file instanceof File) || file.size === 0) {
    return { ok: false, message: "Please select an image file." };
  }

  if (!ALLOWED_MIME_TYPES.has(file.type)) {
    return {
      ok: false,
      message: "Unsupported file format. Use PNG, JPG, WebP, or GIF.",
    };
  }

  if (file.size > MAX_AVATAR_BYTES) {
    return { ok: false, message: "Image must be 2 MB or smaller." };
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { ok: false, message: "You must be signed in." };
  }

  const ext = file.name.split(".").pop()?.toLowerCase() || "png";
  const filePath = `${user.id}/avatar-${Date.now()}.${ext}`;

  const { data: existingFiles } = await supabase.storage
    .from("avatars")
    .list(user.id);

  if (existingFiles && existingFiles.length > 0) {
    const oldPaths = existingFiles.map((item) => `${user.id}/${item.name}`);
    await supabase.storage.from("avatars").remove(oldPaths);
  }

  const { error: uploadError } = await supabase.storage
    .from("avatars")
    .upload(filePath, file, {
      contentType: file.type,
      upsert: true,
    });

  if (uploadError) {
    return {
      ok: false,
      message: uploadError.message || "Failed to upload avatar.",
    };
  }

  const {
    data: { publicUrl },
  } = supabase.storage.from("avatars").getPublicUrl(filePath);

  const { error: profileError } = await supabase
    .from("profiles")
    .upsert(
      {
        id: user.id,
        avatar_url: publicUrl,
      },
      { onConflict: "id" }
    );

  if (profileError) {
    return {
      ok: false,
      message:
        profileError.message || "Uploaded image, but failed to save profile.",
    };
  }

  await supabase.auth.updateUser({
    data: { avatar_url: publicUrl },
  });

  revalidatePath("/dashboard");
  revalidatePath("/dashboard/settings");
  revalidatePath("/", "layout");

  return {
    ok: true,
    message: "Profile picture updated.",
    avatarUrl: publicUrl,
  };
}

export async function removeAvatar(): Promise<ActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { ok: false, message: "You must be signed in." };
  }

  const { data: existingFiles } = await supabase.storage
    .from("avatars")
    .list(user.id);

  if (existingFiles && existingFiles.length > 0) {
    const paths = existingFiles.map((item) => `${user.id}/${item.name}`);
    await supabase.storage.from("avatars").remove(paths);
  }

  const { error: profileError } = await supabase
    .from("profiles")
    .upsert(
      {
        id: user.id,
        avatar_url: null,
      },
      { onConflict: "id" }
    );

  if (profileError) {
    return {
      ok: false,
      message: profileError.message || "Failed to remove avatar.",
    };
  }

  await supabase.auth.updateUser({
    data: { avatar_url: null },
  });

  revalidatePath("/dashboard");
  revalidatePath("/dashboard/settings");
  revalidatePath("/", "layout");

  return {
    ok: true,
    message: "Profile picture removed.",
    avatarUrl: null,
  };
}

export async function updatePassword(
  currentPassword: string,
  newPassword: string,
  confirmPassword: string
): Promise<ActionResult> {
  if (!currentPassword) {
    return { ok: false, message: "Enter your current password." };
  }

  if (newPassword.length < 8) {
    return {
      ok: false,
      message: "New password must be at least 8 characters.",
    };
  }

  if (newPassword !== confirmPassword) {
    return { ok: false, message: "New passwords do not match." };
  }

  if (currentPassword === newPassword) {
    return {
      ok: false,
      message: "New password must be different from your current password.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user || !user.email) {
    return { ok: false, message: "You must be signed in." };
  }

  const { error: verifyError } = await supabase.auth.signInWithPassword({
    email: user.email,
    password: currentPassword,
  });

  if (verifyError) {
    return { ok: false, message: "Current password is incorrect." };
  }

  const { error: updateError } = await supabase.auth.updateUser({
    password: newPassword,
  });

  if (updateError) {
    return {
      ok: false,
      message: updateError.message || "Failed to update password.",
    };
  }

  return { ok: true, message: "Password updated successfully." };
}