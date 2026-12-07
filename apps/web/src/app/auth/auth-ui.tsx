"use client";

import { useEffect } from "react";
import { useFormStatus } from "react-dom";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

type SubmitButtonProps = {
  idleText: string;
  pendingText: string;
  className?: string;
};

export function AuthSubmitButton({
  idleText,
  pendingText,
  className = "w-full rounded-2xl bg-primary px-4 py-3 text-sm font-medium text-primary-foreground transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60",
}: SubmitButtonProps) {
  const { pending } = useFormStatus();

  return (
    <button type="submit" disabled={pending} className={className}>
      {pending ? pendingText : idleText}
    </button>
  );
}

/**
 * Listens for email confirmation completing in another tab (via Supabase auth
 * storage events or BroadcastChannel) and redirects this tab to /dashboard.
 */
export function AuthSessionWatcher({ enabled }: { enabled: boolean }) {
  const router = useRouter();

  useEffect(() => {
    if (!enabled) return;

    const supabase = createClient();

    const goToDashboard = () => {
      router.replace("/dashboard");
      router.refresh();
    };

    // Check immediately in case confirmation already completed
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) {
        goToDashboard();
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (
        session &&
        (event === "SIGNED_IN" ||
          event === "TOKEN_REFRESHED" ||
          event === "USER_UPDATED")
      ) {
        goToDashboard();
      }
    });

    let channel: BroadcastChannel | null = null;
    if (typeof window !== "undefined" && "BroadcastChannel" in window) {
      channel = new BroadcastChannel("stocklib-auth");
      channel.onmessage = (event) => {
        if (event.data === "EMAIL_CONFIRMED") {
          goToDashboard();
        }
      };
    }

    return () => {
      subscription.unsubscribe();
      channel?.close();
    };
  }, [enabled, router]);

  return null;
}