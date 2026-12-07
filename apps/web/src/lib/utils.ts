// apps/web/src/lib/utils.ts

export function mapAuthErrorToCode(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes("invalid login credentials")) return "invalid-credentials";
  if (lower.includes("email not confirmed")) return "email-not-confirmed";
  if (lower.includes("already registered")) return "user-exists";
  if (lower.includes("password")) return "weak-password";
  if (lower.includes("rate limit") || lower.includes("too many"))
    return "rate-limited";
  return "auth-failed";
}