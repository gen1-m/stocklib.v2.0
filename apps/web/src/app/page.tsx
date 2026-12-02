import { FeatureGrid } from "@/components/marketing/feature-grid";
import { Hero } from "@/components/marketing/hero";
import { LandingCta } from "@/components/marketing/landing-cta";
import { Navbar } from "@/components/marketing/navbar";
import { getFeaturesShowcaseData } from "@/components/marketing/helpers";

export default async function Home() {
  const showcase = await getFeaturesShowcaseData();

  return (
    <div className="min-h-screen bg-background text-foreground">
      <Navbar />
      <main>
        <Hero
          quotes={showcase.watchlistQuotes}
          marketOpen={showcase.marketOpen}
        />
        <FeatureGrid />
        <LandingCta />
      </main>
    </div>
  );
}