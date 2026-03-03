import { feature } from "topojson-client";
import type { FeatureCollection, Geometry, GeoJsonProperties } from "geojson";
import world from "world-atlas/countries-10m.json";

export type CountryCatalogEntry = {
  id: string;
  name: string;
  normalizedName: string;
};

const AMBIGUOUS_TERMS = new Set(["congo", "georgia", "guinea"]);

const COUNTRY_ALIAS_BY_NAME: Record<string, string[]> = {
  "Bosnia and Herz.": ["bosnia and herzegovina", "bosnia"],
  "Central African Rep.": ["central african republic"],
  Congo: ["republic of congo", "congo brazzaville"],
  "Côte d'Ivoire": ["cote d ivoire", "cote d'ivoire", "ivory coast"],
  Czechia: ["czech republic"],
  "Dem. Rep. Congo": ["dr congo", "drc", "democratic republic of congo", "congo kinshasa"],
  "Dominican Rep.": ["dominican republic"],
  "Eq. Guinea": ["equatorial guinea"],
  eSwatini: ["swaziland"],
  "S. Sudan": ["south sudan"],
  "St-Martin": ["saint martin"],
  "St. Kitts and Nevis": ["saint kitts and nevis"],
  "St. Vin. and Gren.": ["saint vincent and the grenadines", "st vincent and the grenadines"],
  "United Arab Emirates": ["uae"],
  "United Kingdom": ["uk", "u k", "britain", "great britain"],
  "United States of America": ["united states", "usa", "u s a", "us", "u s"],
};

const worldData = world as unknown as {
  objects: { countries: unknown };
};

const collection = feature(world as never, worldData.objects.countries as never) as unknown as FeatureCollection<
  Geometry,
  GeoJsonProperties
>;

export function normalizeCountryText(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, " ")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function buildCatalog(): CountryCatalogEntry[] {
  const seen = new Set<string>();
  const catalog: CountryCatalogEntry[] = [];

  for (const [index, country] of (collection.features ?? []).entries()) {
    const name = typeof country.properties?.name === "string" ? country.properties.name.trim() : "";
    if (!name) {
      continue;
    }

    const normalizedName = normalizeCountryText(name);
    if (!normalizedName || seen.has(normalizedName)) {
      continue;
    }

    seen.add(normalizedName);
    const idValue = country.id;
    const id =
      typeof idValue === "string" || typeof idValue === "number" ? String(idValue) : `country-${index.toString(10)}`;

    catalog.push({
      id,
      name,
      normalizedName,
    });
  }

  return catalog.sort((a, b) => a.name.localeCompare(b.name));
}

export const COUNTRY_CATALOG = buildCatalog();

const canonicalByNormalized = new Map<string, string>(
  COUNTRY_CATALOG.map((country) => [country.normalizedName, country.name] as const)
);

const countryIdByName = new Map<string, string>(COUNTRY_CATALOG.map((country) => [country.name, country.id] as const));

type CountryMatcher = {
  phrase: string;
  country: string;
  regex: RegExp;
};

function buildMatchers(): CountryMatcher[] {
  const byPhrase = new Map<string, string>();

  for (const country of COUNTRY_CATALOG) {
    if (!AMBIGUOUS_TERMS.has(country.normalizedName)) {
      byPhrase.set(country.normalizedName, country.name);
    }

    const aliases = COUNTRY_ALIAS_BY_NAME[country.name] ?? [];
    for (const alias of aliases) {
      const normalizedAlias = normalizeCountryText(alias);
      if (!normalizedAlias) {
        continue;
      }
      byPhrase.set(normalizedAlias, country.name);
    }
  }

  return [...byPhrase.entries()]
    .map(([phrase, country]) => ({
      phrase,
      country,
      regex: new RegExp(`(?:^|\\s)${escapeRegex(phrase)}(?=$|\\s)`, "i"),
    }))
    .sort((a, b) => b.phrase.length - a.phrase.length);
}

const COUNTRY_MATCHERS = buildMatchers();

export function toCanonicalCountryName(value: string): string | null {
  const normalized = normalizeCountryText(value);
  if (!normalized) {
    return null;
  }

  const direct = canonicalByNormalized.get(normalized);
  if (direct) {
    return direct;
  }

  for (const matcher of COUNTRY_MATCHERS) {
    if (matcher.phrase === normalized) {
      return matcher.country;
    }
  }

  return null;
}

export function countryIdFromName(countryName: string): string | null {
  return countryIdByName.get(countryName) ?? null;
}

export function inferCountryHints(text: string): string[] {
  const normalized = normalizeCountryText(text);
  if (!normalized) {
    return [];
  }

  const hints = new Set<string>();
  for (const matcher of COUNTRY_MATCHERS) {
    if (matcher.regex.test(normalized)) {
      hints.add(matcher.country);
    }
  }

  return [...hints];
}
