import { useMemo, useState } from "react";
import { geoNaturalEarth1, geoPath } from "d3-geo";
import { feature, mesh } from "topojson-client";
import world from "world-atlas/countries-10m.json";
import { normalizeCountryText } from "@/lib/analysis/countries";
import type { CountrySignal } from "@/types/intel";
import type { FeatureCollection, Geometry, GeoJsonProperties } from "geojson";

type ProjectedCountry = {
  id: string;
  name: string;
  pathD: string;
};

type Props = {
  signals: CountrySignal[];
  selectedCountries: string[];
  onSelectedCountriesChange: (countries: string[]) => void;
};

export function CommandMap(props: Props) {
  const width = 1600;
  const height = 920;
  const [countryQuery, setCountryQuery] = useState("");

  const projection = useMemo(() => {
    const next = geoNaturalEarth1();
    next.fitExtent(
      [
        [26, 26],
        [width - 26, height - 26],
      ],
      {
        type: "Sphere",
      } as never
    );
    return next;
  }, [height, width]);

  const path = useMemo(() => geoPath(projection), [projection]);

  const projectedCountries = useMemo(() => {
    const worldData = world as unknown as {
      objects: { countries: unknown };
    };

    const geoCollection = feature(world as never, worldData.objects.countries as never) as unknown as FeatureCollection<
      Geometry,
      GeoJsonProperties
    >;

    return (geoCollection.features ?? [])
      .map((country, index): ProjectedCountry | null => {
        const name = typeof country.properties?.name === "string" ? country.properties.name.trim() : null;
        const countryPath = path(country as never);
        if (!name || !countryPath) {
          return null;
        }

        const rawId = country.id;
        const id =
          typeof rawId === "string" || typeof rawId === "number" ? String(rawId) : `country-${index.toString(10)}`;

        return {
          id,
          name,
          pathD: countryPath,
        };
      })
      .filter((country): country is ProjectedCountry => country !== null);
  }, [path]);

  const countryBorderMeshPath = useMemo(() => {
    const worldData = world as unknown as {
      objects: { countries: unknown };
    };
    const borders = mesh(world as never, worldData.objects.countries as never, (a, b) => a !== b);
    return path(borders as never) ?? "";
  }, [path]);

  const scoreByCountry = useMemo(() => {
    const scores = new Map<string, number>();
    for (const signal of props.signals) {
      scores.set(signal.country, signal.score);
    }
    return scores;
  }, [props.signals]);

  const maxScore = useMemo(() => {
    if (props.signals.length === 0) {
      return 1;
    }
    return Math.max(...props.signals.map((signal) => signal.score), 1);
  }, [props.signals]);

  const selectedCountrySet = useMemo(() => new Set(props.selectedCountries), [props.selectedCountries]);

  const countryNames = useMemo(() => {
    return projectedCountries.map((country) => country.name).sort((a, b) => a.localeCompare(b));
  }, [projectedCountries]);

  const normalizedCountryNames = useMemo(() => {
    const map = new Map<string, string>();
    for (const countryName of countryNames) {
      map.set(countryName, normalizeCountryText(countryName));
    }
    return map;
  }, [countryNames]);

  const visiblePickerCountries = useMemo(() => {
    const normalizedQuery = normalizeCountryText(countryQuery);

    const selected = countryNames.filter((countryName) => selectedCountrySet.has(countryName));
    const candidates = countryNames.filter((countryName) => !selectedCountrySet.has(countryName));

    const filtered = normalizedQuery
      ? candidates.filter((countryName) => {
          const normalizedName = normalizedCountryNames.get(countryName);
          return normalizedName ? normalizedName.includes(normalizedQuery) : false;
        })
      : candidates;

    return [...selected, ...filtered].slice(0, 56);
  }, [countryNames, countryQuery, normalizedCountryNames, selectedCountrySet]);

  function toggleCountry(countryName: string): void {
    const next = new Set(selectedCountrySet);
    if (next.has(countryName)) {
      next.delete(countryName);
    } else {
      next.add(countryName);
    }
    props.onSelectedCountriesChange([...next].sort((a, b) => a.localeCompare(b)));
  }

  return (
    <section className="immersive-map-stage">
      <svg viewBox={`0 0 ${width} ${height}`} className="world-map" role="img" aria-label="Global conflict heat map">
        <defs>
          <radialGradient id="heatCore" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="rgba(255, 93, 61, 0.95)" />
            <stop offset="100%" stopColor="rgba(255, 93, 61, 0.08)" />
          </radialGradient>
        </defs>

        <rect x="0" y="0" width={width} height={height} className="map-bg" />

        {projectedCountries.map((country) => {
          const score = scoreByCountry.get(country.name) ?? 0;
          const intensity = Math.min(1, score / maxScore);
          const isSelected = selectedCountrySet.has(country.name);
          const isDimmed = selectedCountrySet.size > 0 && !isSelected;
          const fillAlpha = isSelected ? 0.74 : isDimmed ? 0.12 : 0.2 + intensity * 0.5;
          const strokeAlpha = isSelected ? 0.98 : isDimmed ? 0.1 : 0.22;
          const strokeWidth = isSelected ? 1.1 : 0.45;

          return (
            <path
              key={country.id}
              d={country.pathD}
              className={`country-shape ${isSelected ? "country-active" : ""} country-clickable`}
              style={{
                fill: `rgba(255, 93, 61, ${fillAlpha.toFixed(3)})`,
                stroke: `rgba(214, 242, 227, ${strokeAlpha.toFixed(3)})`,
                strokeWidth,
              }}
              onClick={() => toggleCountry(country.name)}
            >
              <title>{country.name}</title>
            </path>
          );
        })}

        <path d={countryBorderMeshPath} className="country-border-mesh" />
      </svg>

      <aside className="country-picker-panel" aria-label="Country filters">
        <div className="row-between country-picker-head">
          <h2>Country Filters</h2>
          <button
            type="button"
            className="inline-button"
            onClick={() => props.onSelectedCountriesChange([])}
            disabled={props.selectedCountries.length === 0}
          >
            Clear
          </button>
        </div>

        <input
          type="search"
          value={countryQuery}
          onChange={(event) => setCountryQuery(event.target.value)}
          className="country-search"
          placeholder="Search country..."
          aria-label="Search country"
        />

        {props.selectedCountries.length > 0 ? (
          <div className="chip-row country-selected-chips">
            {props.selectedCountries.map((countryName) => (
              <button
                key={countryName}
                type="button"
                className="chip chip-active country-chip-button"
                onClick={() => toggleCountry(countryName)}
              >
                {countryName}
              </button>
            ))}
          </div>
        ) : null}

        <div className="country-picker-list">
          {visiblePickerCountries.length === 0 ? (
            <p className="muted">No matching countries.</p>
          ) : (
            visiblePickerCountries.map((countryName) => {
              const isSelected = selectedCountrySet.has(countryName);
              const score = scoreByCountry.get(countryName) ?? 0;

              return (
                <button
                  key={countryName}
                  type="button"
                  className={`country-picker-item ${isSelected ? "country-picker-item-active" : ""}`}
                  onClick={() => toggleCountry(countryName)}
                >
                  <span>{countryName}</span>
                  <span className="country-picker-score">{score.toFixed(2)}</span>
                </button>
              );
            })
          )}
        </div>
      </aside>
    </section>
  );
}
