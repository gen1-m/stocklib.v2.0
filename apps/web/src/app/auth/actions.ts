"use server";

import { mapAuthErrorToCode } from "@/lib/utils";
import { createClient } from "@/lib/supabase/server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

const MIN_AGE = 18;
const MAX_AGE_YEARS = 126; // 2026 - 126 = 1900; increments by +1 each calendar year

async function getAppOrigin(): Promise<string> {
  const headersList = await headers();
  const origin = headersList.get("origin");
  if (origin) return origin;

  const forwardedHost = headersList.get("x-forwarded-host");
  const forwardedProto = headersList.get("x-forwarded-proto") ?? "https";
  if (forwardedHost) {
    return `${forwardedProto}://${forwardedHost}`;
  }

  return process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
}


function validateDateOfBirth(
  dobString: string
): "valid" | "invalid-dob" | "underage" {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dobString);
  if (!match) return "invalid-dob";

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const dob = new Date(Date.UTC(year, month - 1, day));

  if (
    dob.getUTCFullYear() !== year ||
    dob.getUTCMonth() !== month - 1 ||
    dob.getUTCDate() !== day
  ) {
    return "invalid-dob";
  }

  const now = new Date();
  const minYear = now.getUTCFullYear() - MAX_AGE_YEARS;
  if (year < minYear) {
    return "invalid-dob";
  }

  let age = now.getUTCFullYear() - year;
  const monthDiff = now.getUTCMonth() + 1 - month;
  if (monthDiff < 0 || (monthDiff === 0 && now.getUTCDate() < day)) {
    age--;
  }

  if (age < MIN_AGE) {
    return "underage";
  }

  return "valid";
}

export async function signUp(formData: FormData) {
  const firstName = String(formData.get("firstName") ?? "").trim();
  const lastName = String(formData.get("lastName") ?? "").trim();
  const dateOfBirth = String(formData.get("dateOfBirth") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  if (!firstName || !lastName || !email) {
    redirect("/auth/sign-up?error=missing-fields");
  }

  if (password.length < 8) {
    redirect("/auth/sign-up?error=weak-password");
  }

  const dobStatus = validateDateOfBirth(dateOfBirth);
  if (dobStatus !== "valid") {
    redirect(`/auth/sign-up?error=${dobStatus}`);
  }

  const displayName = `${firstName} ${lastName}`.slice(0, 32);
  const supabase = await createClient();
  const origin = await getAppOrigin();

  const { error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: `${origin}/auth/confirm`,
      data: {
        first_name: firstName,
        last_name: lastName,
        display_name: displayName,
        date_of_birth: dateOfBirth,
      },
    },
  });

  if (error) {
    redirect(`/auth/sign-up?error=${mapAuthErrorToCode(error.message)}`);
  }

  redirect("/auth/sign-in?status=check-email");
}

export async function signIn(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const supabase = await createClient();

  const { error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error) {
    redirect(`/auth/sign-in?error=${mapAuthErrorToCode(error.message)}`);
  }

  redirect("/dashboard");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}