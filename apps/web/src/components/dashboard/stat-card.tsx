type StatCardProps = {
  label: string;
  value: string;
  change: string;
};

export function StatCard({ label, value, change }: StatCardProps) {
  const trimmed = change.trim();
  const isPositive = trimmed.startsWith("+");
  const isNegative = trimmed.startsWith("-");

  return (
    <article className="rounded-3xl border border-border bg-surface p-5">
      <p className="text-sm text-muted">{label}</p>
      <p className="mt-3 text-3xl font-semibold tracking-tight tabular-nums">
        {value}
      </p>
      <p
        className={`mt-2 text-sm tabular-nums ${
          isPositive
            ? "text-success"
            : isNegative
              ? "text-danger"
              : "text-muted"
        }`}
      >
        {change}
      </p>
    </article>
  );
}