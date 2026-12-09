import Link from "next/link";
import { signUp } from "../actions";
import { AuthSubmitButton } from "../auth-ui";

type SearchParams = Promise<{
  error?: string;
}>;

const MIN_AGE = 18;
const MAX_AGE_YEARS = 126; // 2026 - 126 = 1900; increments by +1 each calendar year

const ERROR_MESSAGES: Record<string, string> = {
  "missing-fields": "Please fill in all required fields.",
  underage: "You must be at least 18 years old to create an account.",
  "invalid-dob": "Please enter a valid date of birth.",
  "user-exists": "An account with this email already exists.",
  "weak-password": "Password must be at least 8 characters long.",
  "rate-limited": "Too many attempts. Please wait a moment and try again.",
  "auth-failed": "Could not create account. Please try again.",
};

function getDobBounds(): { minDob: string; maxDob: string } {
  const now = new Date();
  const currentYear = now.getUTCFullYear();

  const minDob = `${currentYear - MAX_AGE_YEARS}-01-01`;

  const maxDate = new Date(
    Date.UTC(currentYear - MIN_AGE, now.getUTCMonth(), now.getUTCDate())
  );
  const maxDob = maxDate.toISOString().split("T")[0];

  return { minDob, maxDob };
}

export default async function SignUpPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const params = await searchParams;
  const error = params?.error
    ? (ERROR_MESSAGES[params.error] ?? ERROR_MESSAGES["auth-failed"])
    : undefined;
  const { minDob, maxDob } = getDobBounds();

  return (
    <main className="min-h-screen bg-background text-foreground">
      <div className="mx-auto flex min-h-screen max-w-6xl items-center justify-center px-6 py-12">
        <div className="grid w-full max-w-5xl overflow-hidden rounded-3xl border border-border bg-surface shadow-2xl lg:grid-cols-[1.05fr_0.95fr]">
          <section className="p-6 sm:p-8 lg:p-10">
            <div className="mx-auto w-full max-w-md">
              <div className="mb-6 space-y-2">
                <p className="text-sm font-medium uppercase tracking-[0.2em] text-muted">
                  Create account
                </p>
                <h1 className="text-3xl font-semibold tracking-tight">Sign up</h1>
                <p className="text-sm text-muted">
                  Create your account to start building your watchlist and dashboard.
                </p>
              </div>

              {error ? (
                <div className="mb-4 rounded-2xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-200">
                  {error}
                </div>
              ) : null}

              <form action={signUp} className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <label
                      htmlFor="firstName"
                      className="text-sm font-medium text-foreground"
                    >
                      First name
                    </label>
                    <input
                      id="firstName"
                      name="firstName"
                      type="text"
                      autoComplete="given-name"
                      placeholder="First Name"
                      maxLength={40}
                      required
                      className="w-full rounded-2xl border border-border bg-background px-4 py-3 text-sm text-foreground outline-none transition placeholder:text-muted focus:border-primary"
                    />
                  </div>

                  <div className="space-y-2">
                    <label
                      htmlFor="lastName"
                      className="text-sm font-medium text-foreground"
                    >
                      Last name
                    </label>
                    <input
                      id="lastName"
                      name="lastName"
                      type="text"
                      autoComplete="family-name"
                      placeholder="Last Name"
                      maxLength={40}
                      required
                      className="w-full rounded-2xl border border-border bg-background px-4 py-3 text-sm text-foreground outline-none transition placeholder:text-muted focus:border-primary"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <label
                    htmlFor="dateOfBirth"
                    className="text-sm font-medium text-foreground"
                  >
                    Date of birth
                  </label>
                  <input
                    id="dateOfBirth"
                    name="dateOfBirth"
                    type="date"
                    autoComplete="bday"
                    min={minDob}
                    max={maxDob}
                    required
                    className="w-full rounded-2xl border border-border bg-background px-4 py-3 text-sm text-foreground outline-none transition focus:border-primary"
                  />
                </div>

                <div className="space-y-2">
                  <label
                    htmlFor="email"
                    className="text-sm font-medium text-foreground"
                  >
                    Email
                  </label>
                  <input
                    id="email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    placeholder="you@example.com"
                    required
                    className="w-full rounded-2xl border border-border bg-background px-4 py-3 text-sm text-foreground outline-none transition placeholder:text-muted focus:border-primary"
                  />
                </div>

                <div className="space-y-2">
                  <label
                    htmlFor="password"
                    className="text-sm font-medium text-foreground"
                  >
                    Password
                  </label>
                  <input
                    id="password"
                    name="password"
                    type="password"
                    autoComplete="new-password"
                    placeholder="At least 8 characters"
                    minLength={8}
                    required
                    className="w-full rounded-2xl border border-border bg-background px-4 py-3 text-sm text-foreground outline-none transition placeholder:text-muted focus:border-primary"
                  />
                </div>

                <AuthSubmitButton
                  idleText="Create account"
                  pendingText="Creating account..."
                />
              </form>

              <div className="mt-6 flex items-center justify-between gap-4 text-sm">
                <Link href="/" className="text-muted transition hover:text-foreground">
                  Back to landing page
                </Link>

                <Link
                  href="/auth/sign-in"
                  className="font-medium text-primary transition hover:opacity-80"
                >
                  Already have an account?
                </Link>
              </div>
            </div>
          </section>

          <section className="hidden border-l border-border bg-surface-2 p-10 lg:flex lg:flex-col lg:justify-between">
            <div className="space-y-4">
              <p className="text-sm font-medium uppercase tracking-[0.2em] text-muted">
                Self-serve access
              </p>
              <h2 className="max-w-md text-4xl font-semibold tracking-tight">
                Join and build your own market workspace.
              </h2>
              <p className="max-w-md text-base text-muted">
                After signup, check your inbox and confirm your email to activate your
                account and enter the dashboard.
              </p>
            </div>

            <div className="rounded-2xl border border-border bg-background p-5">
              <p className="text-sm text-muted">
                You can update your name, display handle, and avatar anytime in your
                dashboard settings.
              </p>
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}