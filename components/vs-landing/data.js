import {cache} from "react";
import {BASE_API, REVALIDATE_PERIODS} from "@/app/constants";
import {safeFetchArray, safeFetchArrayPaged} from "@/app/utils/safeFetch";
import {VS_MIN_PEOPLE} from "@/components/occupation-country/vs";

// Hand-picked pairs, each with prepared cutout portraits (see portraits.js).
// Occupation pages list their pair first among the suggested matchups.
export const FEATURED_MATCHUPS = [
  ["", "france", "japan"],
  ["soccer-player", "argentina", "brazil"],
  ["composer", "austria", "germany"],
  ["", "germany", "italy"],
  ["painter", "france", "italy"],
  ["architect", "russia", "switzerland"],
  ["physicist", "germany", "united-kingdom"],
  ["writer", "france", "russia"],
  ["", "argentina", "brazil"],
  ["film-director", "japan", "united-states"],
  ["tennis-player", "spain", "switzerland"],
  ["singer", "egypt", "lebanon"],
  ["philosopher", "germany", "greece"],
  ["fashion-designer", "france", "italy"],
  ["chess-player", "india", "russia"],
];

// Matchups shown on the landing change every day. They are drawn from pairs
// big enough to be worth a page: each side needs FEATURE_MIN_PEOPLE in the
// occupation (or FEATURE_MIN_BORN overall), and the two sides must be within
// FEATURE_MIN_RATIO of each other so one doesn't simply swamp the other.
export const FEATURE_MIN_PEOPLE = 40;
export const FEATURE_MIN_BORN = 1500;
const FEATURE_MIN_RATIO = 0.3;
// Only pairs among the largest countries: per occupation, and overall.
const FEATURE_TOP_COUNTRIES = 8;
const FEATURE_TOP_OVERALL = 20;

export const loadVsLanding = cache(async (locale) => {
  const options = {next: {revalidate: REVALIDATE_PERIODS.DEFAULT}};
  const [occupations, countries, combinations] = await Promise.all([
    safeFetchArray(`${BASE_API}/occupation?select=id,occupation,occupation_slug,domain_slug,label:translations->${locale}->>occupation&order=id`, options),
    safeFetchArray(`${BASE_API}/country?select=id,country,slug,num_born,label:translations->${locale}->>country&order=id`, options),
    safeFetchArrayPaged(`${BASE_API}/occupation_country?select=occupation,country,num_people&num_people=gte.${VS_MIN_PEOPLE}&order=occupation.asc,country.asc`, options),
  ]);
  const countryMap = new Map(countries.filter(c => c.slug).map(c => [c.id, {slug: c.slug, name: c.label || c.country}]));
  const collator = new Intl.Collator(locale, {sensitivity: "base"});
  const byOccupation = new Map();
  const large = new Map();
  for (const row of combinations) {
    const country = countryMap.get(row.country);
    if (!country) continue;
    if (!byOccupation.has(row.occupation)) byOccupation.set(row.occupation, []);
    byOccupation.get(row.occupation).push(country);
    if (row.num_people >= FEATURE_MIN_PEOPLE) {
      if (!large.has(row.occupation)) large.set(row.occupation, []);
      large.get(row.occupation).push({slug: country.slug, count: row.num_people});
    }
  }
  const fields = occupations.map(o => ({
    slug: o.occupation_slug,
    name: o.label || o.occupation,
    domain: o.domain_slug,
    countries: (byOccupation.get(o.id) || []).sort((a, b) => collator.compare(a.name, b.name)),
  })).filter(o => o.slug && o.countries.length >= 2)
    .sort((a, b) => collator.compare(a.name, b.name));
  const allCountries = countries.filter(c => c.slug && c.num_born >= VS_MIN_PEOPLE)
    .map(c => countryMap.get(c.id)).sort((a, b) => collator.compare(a.name, b.name));
  // Candidate pairs for the featured matchups, with the English names the
  // person_ranks table uses so the top person of each side can be looked up.
  const englishCountry = new Map(countries.map(c => [c.slug, c.country]));
  const pairs = (sizes, top = FEATURE_TOP_COUNTRIES) => sizes.sort((a, b) => b.count - a.count).slice(0, top)
    .flatMap((a, i, top) => top.slice(i + 1).filter(b => b.count / a.count >= FEATURE_MIN_RATIO)
      .map(b => [a.slug, b.slug].sort()));
  const candidates = [
    ...pairs(countries.filter(c => c.slug && c.num_born >= FEATURE_MIN_BORN).map(c => ({slug: c.slug, count: c.num_born})), FEATURE_TOP_OVERALL)
      .map(([a, b]) => ({occupation: "", a, b})),
    ...occupations.flatMap(o => o.occupation_slug && large.has(o.id)
      ? pairs(large.get(o.id)).map(([a, b]) => ({occupation: o.occupation_slug, key: o.occupation, a, b}))
      : []),
  ];
  return {occupations: fields, allCountries, candidates, englishCountry};
});

// A small seeded generator, so every render on the same day agrees.
function seeded(seed) {
  let t = seed >>> 0;
  return () => {
    t = (t + 0x6D2B79F5) >>> 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * The day's matchups: `hero` for the showcase (all occupations first, then
 * occupations from different domains) and `featured` for the grid (three
 * country pairs, then twelve occupations), with no repeats between them. Each
 * occupation and each pair of countries appears once, each country at most
 * twice, and the domains take turns so the grid isn't all athletes.
 */
export function pickMatchups({occupations, allCountries, candidates}, day = Math.floor(Date.now() / 864e5)) {
  const random = seeded(day * 2654435761);
  const shuffled = candidates.map(c => [random(), c]).sort((x, y) => x[0] - y[0]).map(([, c]) => c);
  const fieldBySlug = new Map(occupations.map(o => [o.slug, o]));
  const countryBySlug = new Map(allCountries.map(c => [c.slug, c]));
  const used = new Map();
  const usedOccupations = new Set();
  const usedPairs = new Set();
  const take = list => {
    for (const c of list) {
      if (usedOccupations.has(c.occupation) && c.occupation) continue;
      if ((used.get(c.a) || 0) >= 2 || (used.get(c.b) || 0) >= 2 || usedPairs.has(`${c.a}|${c.b}`)) continue;
      const occupation = c.occupation ? fieldBySlug.get(c.occupation) : undefined;
      const eligible = c.occupation ? occupation?.countries : allCountries;
      const countryA = eligible?.find(x => x.slug === c.a) && countryBySlug.get(c.a);
      const countryB = eligible?.find(x => x.slug === c.b) && countryBySlug.get(c.b);
      if (!countryA || !countryB) continue;
      for (const slug of [c.a, c.b]) used.set(slug, (used.get(slug) || 0) + 1);
      if (c.occupation) usedOccupations.add(c.occupation);
      usedPairs.add(`${c.a}|${c.b}`);
      list.splice(list.indexOf(c), 1);
      return {occupation, countryA, countryB, key: c.key};
    }
    return null;
  };
  const countryPairs = shuffled.filter(c => !c.occupation);
  const byDomain = new Map();
  for (const c of shuffled.filter(c => c.occupation)) {
    const domain = fieldBySlug.get(c.occupation)?.domain || "";
    if (!byDomain.has(domain)) byDomain.set(domain, []);
    byDomain.get(domain).push(c);
  }
  const domains = [...byDomain.keys()];
  let turn = 0;
  const nextOccupation = () => {
    for (let tries = 0; tries < domains.length; tries++) {
      const pick = take(byDomain.get(domains[turn++ % domains.length]));
      if (pick) return pick;
    }
    return null;
  };
  // Country pairs first, while every country is still available.
  const [heroPair, ...pairs] = Array.from({length: 4}, () => take(countryPairs));
  const hero = [heroPair, nextOccupation(), nextOccupation(), nextOccupation()];
  const featured = [...pairs, ...Array.from({length: 12}, nextOccupation)];
  return {hero: hero.filter(Boolean), featured: featured.filter(Boolean)};
}

// The top-ranked person on each side, for matchups without a prepared cutout.
// Two in-list queries (one big OR of pairs makes the API time out); the cross
// product they return is narrowed to the actual pairs here.
export async function matchupLeaders(matchups, englishCountry) {
  const list = values => `in.(${[...new Set(values)].map(v => `"${String(v).replaceAll('"', '\\"')}"`).join(",")})`;
  const names = m => [m.countryA, m.countryB].map(c => englishCountry.get(c.slug));
  const options = {next: {revalidate: REVALIDATE_PERIODS.DEFAULT}};
  const query = params => safeFetchArray(`${BASE_API}/person_ranks?${new URLSearchParams({select: "id,gender,occupation,bplace_country", ...params})}`, options);
  const fields = matchups.filter(m => m.key);
  const overall = matchups.filter(m => !m.key);
  const [byField, byCountry] = await Promise.all([
    fields.length ? query({"bplace_country_occupation_rank_unique": "eq.1",
      occupation: list(fields.map(m => m.key)), "bplace_country": list(fields.flatMap(names))}) : [],
    overall.length ? query({"bplace_country_rank_unique": "eq.1", "bplace_country": list(overall.flatMap(names))}) : [],
  ]);
  return (country, key) => (key ? byField : byCountry).find(r => r.bplace_country === englishCountry.get(country.slug) &&
    (!key || r.occupation === key)) || null;
}
