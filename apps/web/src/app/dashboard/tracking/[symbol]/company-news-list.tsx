"use client";

import { useMemo, useState } from "react";
import { formatDateTimeFromUnix } from "../ticker-utils";

export type CompanyNewsItem = {
  id?: number | string;
  headline?: string;
  summary?: string;
  image?: string;
  source?: string;
  datetime?: number | null;
  url?: string;
};

type Props = {
  symbol: string;
  companyName?: string | null;
  news: CompanyNewsItem[];
  pageSize?: number;
};

function CompanyNewsCard({
  item,
  symbol,
}: {
  item: CompanyNewsItem;
  symbol: string;
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const showImage = Boolean(item.image) && !imgFailed;

  return (
    <a
      href={item.url}
      target="_blank"
      rel="noopener noreferrer"
      className="group flex flex-col gap-4 rounded-2xl border border-border bg-surface-2 p-4 transition hover:border-primary/40 hover:bg-primary/4 sm:flex-row sm:items-stretch"
    >
      <div className="relative h-36 w-full shrink-0 overflow-hidden rounded-xl border border-border/80 bg-surface sm:h-auto sm:w-44">
        {showImage ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={item.image}
            alt={item.headline ?? `${symbol} news`}
            loading="lazy"
            onError={() => setImgFailed(true)}
            className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="flex h-full min-h-28 w-full flex-col items-center justify-center bg-linear-to-br from-surface-2 via-surface to-primary/10 px-3 text-center">
            <span className="text-sm font-semibold tracking-tight text-foreground">
              StockLib
            </span>
            <span className="mt-1 rounded-full border border-border bg-surface-2 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider text-muted">
              {symbol} News
            </span>
          </div>
        )}
      </div>

      <div className="flex min-w-0 flex-1 flex-col justify-between gap-2">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
            <span>{item.source ?? "Unknown source"}</span>
            <span>·</span>
            <span>{formatDateTimeFromUnix(item.datetime ?? undefined)}</span>
          </div>

          <h3 className="mt-2 text-base font-semibold tracking-tight text-foreground transition group-hover:text-primary">
            {item.headline ?? "Untitled article"}
          </h3>

          <p className="mt-2 line-clamp-3 text-sm leading-6 text-muted">
            {item.summary ?? "No summary available."}
          </p>
        </div>

        <span className="text-xs font-medium text-primary">
          Read article &rarr;
        </span>
      </div>
    </a>
  );
}

export default function CompanyNewsList({
  symbol,
  companyName,
  news,
  pageSize = 5,
}: Props) {
  const [page, setPage] = useState(1);

  const validNews = useMemo(
    () => news.filter((item) => Boolean(item.headline && item.url)),
    [news],
  );

  const totalPages = Math.max(1, Math.ceil(validNews.length / pageSize));
  const currentPage = Math.min(Math.max(1, page), totalPages);

  const paginatedNews = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return validNews.slice(start, start + pageSize);
  }, [validNews, currentPage, pageSize]);

  return (
    <section className="rounded-3xl border border-border bg-surface p-6">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold tracking-tight">Company news</h2>
          <p className="mt-1 text-sm text-muted">
            Recent headlines related to {companyName ?? symbol}.
          </p>
        </div>
      </div>

      {paginatedNews.length > 0 ? (
        <div className="mt-5 space-y-4">
          <div className="grid gap-4">
            {paginatedNews.map((item, idx) => (
              <CompanyNewsCard
                key={item.id ?? `${symbol}-${currentPage}-${idx}`}
                item={item}
                symbol={symbol}
              />
            ))}
          </div>

          {totalPages > 1 && (
            <div className="flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs tabular-nums text-muted">
                Showing{" "}
                <span className="font-medium text-foreground">
                  {(currentPage - 1) * pageSize + 1}
                </span>
                –
                <span className="font-medium text-foreground">
                  {Math.min(currentPage * pageSize, validNews.length)}
                </span>{" "}
                of{" "}
                <span className="font-medium text-foreground">
                  {validNews.length}
                </span>{" "}
                articles
              </p>

              <div
                className="inline-flex items-center gap-1"
                role="navigation"
                aria-label="Company news pagination"
              >
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={currentPage <= 1}
                  className="h-8 rounded-lg border border-border bg-surface-2 px-2.5 text-xs font-medium text-foreground transition hover:border-primary/50 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Previous
                </button>

                {Array.from({ length: totalPages }, (_, idx) => idx + 1).map(
                  (pageNum) => {
                    const isActive = pageNum === currentPage;
                    return (
                      <button
                        key={pageNum}
                        type="button"
                        onClick={() => setPage(pageNum)}
                        aria-current={isActive ? "page" : undefined}
                        className={`h-8 min-w-8 rounded-lg px-2 text-xs font-semibold tabular-nums transition ${
                          isActive
                            ? "bg-primary text-primary-foreground shadow-sm"
                            : "border border-border bg-surface-2 text-muted hover:text-foreground"
                        }`}
                      >
                        {pageNum}
                      </button>
                    );
                  },
                )}

                <button
                  type="button"
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={currentPage >= totalPages}
                  className="h-8 rounded-lg border border-border bg-surface-2 px-2.5 text-xs font-medium text-foreground transition hover:border-primary/50 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      ) : (
        <p className="mt-4 text-sm text-muted">
          No recent company news available.
        </p>
      )}
    </section>
  );
}