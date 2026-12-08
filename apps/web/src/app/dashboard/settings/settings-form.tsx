"use client";

import { useRef, useState, useTransition } from "react";
import { SectionCard } from "@/components/dashboard/section-card";
import {
  removeAvatar,
  updateDisplayName,
  updatePassword,
  uploadAvatar,
  type ActionResult,
} from "./actions";

type SettingsFormProps = {
  email: string;
  firstName: string;
  lastName: string;
  dateOfBirth: string;
  initialDisplayName: string;
  initialAvatarUrl: string | null;
};

function FeedbackBanner({ status }: { status: ActionResult | null }) {
  if (!status) return null;

  return (
    <p
      role="status"
      className={`text-xs font-medium ${
        status.ok ? "text-success" : "text-danger"
      }`}
    >
      {status.message}
    </p>
  );
}

export function SettingsForm({
  email,
  firstName,
  lastName,
  dateOfBirth,
  initialDisplayName,
  initialAvatarUrl,
}: SettingsFormProps) {
  // Avatar state
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(initialAvatarUrl);
  const [avatarStatus, setAvatarStatus] = useState<ActionResult | null>(null);
  const [isAvatarPending, startAvatarTransition] = useTransition();

  // Username (displayName) state
  const [savedDisplayName, setSavedDisplayName] = useState(initialDisplayName);
  const [displayName, setDisplayName] = useState(initialDisplayName);
  const [nameStatus, setNameStatus] = useState<ActionResult | null>(null);
  const [isNamePending, startNameTransition] = useTransition();

  // Password state
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPasswords, setShowPasswords] = useState(false);
  const [passwordStatus, setPasswordStatus] = useState<ActionResult | null>(
    null,
  );
  const [isPasswordPending, startPasswordTransition] = useTransition();

  const initials = (displayName.trim() || email || "U")
    .slice(0, 2)
    .toUpperCase();

  const handleAvatarFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const formData = new FormData();
    formData.append("avatar", file);

    setAvatarStatus(null);
    startAvatarTransition(async () => {
      const result = await uploadAvatar(formData);
      setAvatarStatus(result);
      if (result.ok && result.avatarUrl !== undefined) {
        setAvatarUrl(result.avatarUrl);
      }
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    });
  };

  const handleRemoveAvatar = () => {
    setAvatarStatus(null);
    startAvatarTransition(async () => {
      const result = await removeAvatar();
      setAvatarStatus(result);
      if (result.ok) {
        setAvatarUrl(null);
      }
    });
  };

  const handleDisplayNameSubmit = (e: React.SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmed = displayName.trim();
    setNameStatus(null);

    startNameTransition(async () => {
      const result = await updateDisplayName(trimmed);
      setNameStatus(result);
      if (result.ok) {
        setDisplayName(trimmed);
        setSavedDisplayName(trimmed);
      }
    });
  };

  const handlePasswordSubmit = (e: React.SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    setPasswordStatus(null);

    startPasswordTransition(async () => {
      const result = await updatePassword(
        currentPassword,
        newPassword,
        confirmPassword,
      );
      setPasswordStatus(result);
      if (result.ok) {
        setCurrentPassword("");
        setNewPassword("");
        setConfirmPassword("");
      }
    });
  };

  return (
    <div className="space-y-6">
      {/* 1. Avatar Upload */}
      <SectionCard
        title="Profile picture"
        description="Upload or change your avatar across StockLib."
      >
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
          <div className="relative flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-surface-2 text-lg font-semibold text-foreground">
            {avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={avatarUrl}
                alt={displayName || "Profile avatar"}
                className="h-full w-full object-cover"
              />
            ) : (
              <span>{initials}</span>
            )}
          </div>

          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                onChange={handleAvatarFileChange}
                className="hidden"
              />

              <button
                type="button"
                disabled={isAvatarPending}
                onClick={() => fileInputRef.current?.click()}
                className="rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground transition hover:opacity-90 disabled:opacity-50"
              >
                {isAvatarPending
                  ? "Uploading..."
                  : avatarUrl
                    ? "Change picture"
                    : "Upload picture"}
              </button>

              {avatarUrl && (
                <button
                  type="button"
                  disabled={isAvatarPending}
                  onClick={handleRemoveAvatar}
                  className="rounded-xl border border-border bg-surface-2 px-3.5 py-2 text-xs font-medium text-muted transition hover:text-danger disabled:opacity-50"
                >
                  Remove
                </button>
              )}
            </div>

            <p className="text-xs text-muted">
              PNG, JPG, WebP, or GIF. Maximum file size 2 MB.
            </p>

            <FeedbackBanner status={avatarStatus} />
          </div>
        </div>
      </SectionCard>

      {/* 2. Account details */}
      <SectionCard
        title="Account details"
        description="Manage your display username and view your registered account details."
      >
        <form onSubmit={handleDisplayNameSubmit} className="max-w-md space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="account-first-name"
                className="block text-xs font-medium text-muted"
              >
                First name
              </label>
              <input
                id="account-first-name"
                type="text"
                value={firstName || "—"}
                disabled
                className="mt-1.5 w-full cursor-not-allowed rounded-xl border border-border bg-surface-2/60 px-3.5 py-2 text-sm text-muted"
              />
            </div>

            <div>
              <label
                htmlFor="account-last-name"
                className="block text-xs font-medium text-muted"
              >
                Last name
              </label>
              <input
                id="account-last-name"
                type="text"
                value={lastName || "—"}
                disabled
                className="mt-1.5 w-full cursor-not-allowed rounded-xl border border-border bg-surface-2/60 px-3.5 py-2 text-sm text-muted"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="account-dob"
                className="block text-xs font-medium text-muted"
              >
                Date of birth
              </label>
              <input
                id="account-dob"
                type="text"
                value={dateOfBirth || "—"}
                disabled
                className="mt-1.5 w-full cursor-not-allowed rounded-xl border border-border bg-surface-2/60 px-3.5 py-2 text-sm text-muted"
              />
            </div>

            <div>
              <label
                htmlFor="account-email"
                className="block text-xs font-medium text-muted"
              >
                Email address
              </label>
              <input
                id="account-email"
                type="email"
                value={email}
                disabled
                className="mt-1.5 w-full cursor-not-allowed rounded-xl border border-border bg-surface-2/60 px-3.5 py-2 text-sm text-muted"
              />
            </div>
          </div>

          <p className="text-xs text-muted">
            Need to correct your name or date of birth? Contact{" "}
            <a
              href="mailto:support@emamaj.dev"
              className="font-medium text-primary underline-offset-4 hover:underline"
            >
              support@emamaj.dev
            </a>
            .
          </p>

          <div>
            <label
              htmlFor="display-name"
              className="block text-xs font-medium text-foreground"
            >
              Username
            </label>
            <input
              id="display-name"
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              minLength={2}
              maxLength={32}
              required
              placeholder="Enter a username"
              className="mt-1.5 w-full rounded-xl border border-border bg-surface-2 px-3.5 py-2 text-sm text-foreground placeholder:text-muted focus:border-primary focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-4">
            <button
              type="submit"
              disabled={
                isNamePending ||
                displayName.trim().length < 2 ||
                displayName.trim() === savedDisplayName
              }
              className="rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground transition hover:opacity-90 disabled:opacity-50"
            >
              {isNamePending ? "Saving..." : "Save username"}
            </button>

            <FeedbackBanner status={nameStatus} />
          </div>
        </form>
      </SectionCard>

      {/* 3. Password */}
      <SectionCard
        title="Password"
        description="Change your account password. Use at least 8 characters."
      >
        <form onSubmit={handlePasswordSubmit} className="max-w-md space-y-4">
          <div>
            <label
              htmlFor="current-password"
              className="block text-xs font-medium text-foreground"
            >
              Current password
            </label>
            <input
              id="current-password"
              type={showPasswords ? "text" : "password"}
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              autoComplete="current-password"
              required
              className="mt-1.5 w-full rounded-xl border border-border bg-surface-2 px-3.5 py-2 text-sm text-foreground focus:border-primary focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="new-password"
              className="block text-xs font-medium text-foreground"
            >
              New password
            </label>
            <input
              id="new-password"
              type={showPasswords ? "text" : "password"}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              autoComplete="new-password"
              minLength={8}
              required
              className="mt-1.5 w-full rounded-xl border border-border bg-surface-2 px-3.5 py-2 text-sm text-foreground focus:border-primary focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="confirm-password"
              className="block text-xs font-medium text-foreground"
            >
              Confirm new password
            </label>
            <input
              id="confirm-password"
              type={showPasswords ? "text" : "password"}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              autoComplete="new-password"
              minLength={8}
              required
              className="mt-1.5 w-full rounded-xl border border-border bg-surface-2 px-3.5 py-2 text-sm text-foreground focus:border-primary focus:outline-none"
            />
          </div>

          <label className="inline-flex cursor-pointer select-none items-center gap-2 text-xs text-muted">
            <input
              type="checkbox"
              checked={showPasswords}
              onChange={(e) => setShowPasswords(e.target.checked)}
              className="rounded border-border bg-surface-2 accent-primary"
            />
            Show passwords
          </label>

          <div className="flex items-center gap-4 pt-1">
            <button
              type="submit"
              disabled={
                isPasswordPending ||
                !currentPassword ||
                newPassword.length < 8 ||
                !confirmPassword
              }
              className="rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground transition hover:opacity-90 disabled:opacity-50"
            >
              {isPasswordPending ? "Updating..." : "Update password"}
            </button>

            <FeedbackBanner status={passwordStatus} />
          </div>
        </form>
      </SectionCard>
    </div>
  );
}
