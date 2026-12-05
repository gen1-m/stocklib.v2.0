/**
 * Finnhub's free tier only supports US tickers without exchange suffixes (e.g. AAPL, MSFT).
 * Symbols containing a dot (e.g. AA.XA, SAP.DE) represent non-US listings and lack quote/profile data.
 * Update this helper when adding a second market-data API for international exchanges.
 */
export function isSupportedSymbol(rawSymbol: string): boolean {
  const symbol = rawSymbol.trim().toUpperCase();
  if (!symbol) return false;
  return !symbol.includes(".");
}

export function filterSupportedSymbols<
  T extends { symbol: string; displaySymbol?: string },
>(assets: T[]): T[] {
  return assets.filter(
    (asset) =>
      isSupportedSymbol(asset.symbol) &&
      (!asset.displaySymbol || isSupportedSymbol(asset.displaySymbol))
  );
}