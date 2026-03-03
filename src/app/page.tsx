"use client";

import { CommandMap } from "@/components/CommandMap";
import { useIntelPipeline } from "@/hooks/useIntelPipeline";

export default function HomePage() {
  const { countrySignals, selectedCountries, setSelectedCountries } = useIntelPipeline();

  return (
    <main className="immersive-map-shell">
      <div className="radar-overlay" aria-hidden="true" />

      <div className="immersive-map-main">
        <CommandMap
          signals={countrySignals}
          selectedCountries={selectedCountries}
          onSelectedCountriesChange={setSelectedCountries}
        />
      </div>
    </main>
  );
}
