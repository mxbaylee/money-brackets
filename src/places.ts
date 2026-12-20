import type { Countries } from "./statistics.ts";
export type Geo = {
  states: Record<string, [string, string]>;
  counties: Record<string, string>;
  places: Record<string, [string, string[]]>;
  zctas: Record<
    string,
    [counties: string[], places: string[], states: string[], fullPlace?: true]
  >;
};
export const US = "01000US",
  DAYTON = "16000US3921000",
  SEATTLE = "86000US98103";
export const stateOf = (id: string) => "04000US" + id.slice(7, 9);
export const normalize = (s: string) =>
  s
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f.,]/g, "")
    .replace(/\s+/g, " ");
const strip = (s: string) =>
  s.replace(/ (city|CDP|village|town|borough|municipality)$/i, "");
export function createIndex(geo: Geo, wid: Countries) {
  const names: Record<string, string> = Object.create(null),
    types: Record<string, string> = Object.create(null);
  const index: { id: string; plain: string; words: string }[] = [];
  const aliases: Record<string, string> = {
    US: "USA united states of america",
    GB: "UK Britain England Scotland Wales",
    MX: "México",
  };
  const add = (id: string, type: string, name: string, extra = "") => {
    names[id] = name;
    types[id] = type;
    const plain = normalize(name);
    index.push({ id, plain, words: plain + " " + normalize(extra) });
  };
  const region = (id: string) => geo.states[stateOf(id)] || ["", ""];
  for (const [co, v] of Object.entries(wid))
    add(
      co === "US" ? US : co,
      "Country",
      v.name,
      co + " " + (aliases[co] || ""),
    );
  for (const [id, [name, abbr]] of Object.entries(geo.states))
    add(id, "State or territory", name, abbr);
  for (const [id, name] of Object.entries(geo.counties))
    add(id, "County or equivalent", name + ", " + region(id)[1], region(id)[0]);
  const counts = new Map<string, number>();
  for (const [id, [name]] of Object.entries(geo.places)) {
    const key = stateOf(id) + strip(name);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  for (const [id, [name]] of Object.entries(geo.places)) {
    const avoidCollision = (counts.get(stateOf(id) + strip(name)) || 0) > 1;
    add(
      id,
      "Place",
      (avoidCollision ? name : strip(name)) + ", " + region(id)[1],
      name + " " + region(id)[0],
    );
  }
  for (const [id, [, , states]] of Object.entries(geo.zctas)) {
    const suffix = states
      .map((st) => geo.states[st]?.[1])
      .filter(Boolean)
      .join(" / ");
    add(id, "ZIP area", id.slice(7) + (suffix ? " · " + suffix : ""));
  }
  const defaults = [SEATTLE, DAYTON, US, "CA", "MX", "GB"].filter(
    (id) => names[id],
  );
  function search(input: string) {
    const q = normalize(input);
    if (!q) return defaults;
    const zip = "86000US" + q;
    if (/^\d{5}$/.test(q) && names[zip]) return [zip];
    const words = q.split(" "),
      hits: string[][] = [[], [], [], []];
    for (const row of index) {
      if (!words.every((w) => row.words.includes(w))) continue;
      const rank =
        row.plain === q ||
        geo.states[row.id]?.[1].toLowerCase() === q ||
        (types[row.id] === "Country" &&
          (row.id === US ? "us" : row.id.toLowerCase()) === q)
          ? 0
          : row.plain.startsWith(q + ",") || row.plain.startsWith(q + " ")
            ? 1
            : row.plain.startsWith(q)
              ? 2
              : 3;
      if (hits[rank].length < 24) hits[rank].push(row.id);
    }
    return hits.flat().slice(0, 24);
  }
  return {
    names,
    types,
    search,
    name: (id: string) =>
      geo.zctas[id] ? id.slice(7) : names[id]?.split(",")[0] || "",
    country: (id: string) => (!names[id] ? "" : wid[id] ? id : "US"),
  };
}
export type Extras = { place?: string; county?: string; state?: string };
export function related(geo: Geo, id: string, selection: Extras = {}) {
  const zip = geo.zctas[id];
  const places = zip?.[1].filter((p) => geo.places[p]) || [];
  const fullPlace = zip?.[3] && places.length === 1 ? places[0] : "";
  const place =
    fullPlace ||
    (places.includes(selection.place || "") ? selection.place : "");
  const countyList = geo.places[place || id]?.[1];
  let counties = (zip?.[0] || countyList || []).filter((c) => geo.counties[c]);
  if (place && countyList?.length)
    counties = counties.filter((c) => countyList.includes(c));
  const county =
    counties.length === 1
      ? counties[0]
      : counties.includes(selection.county || "")
        ? selection.county
        : "";
  const direct =
    county || place || (geo.places[id] || geo.counties[id] ? id : "");
  const states = (direct ? [stateOf(direct)] : zip?.[2] || []).filter(
    (st) => geo.states[st],
  );
  const state =
    states.length === 1
      ? states[0]
      : states.includes(selection.state || "")
        ? selection.state
        : "";
  return {
    places: fullPlace ? [] : places,
    counties,
    states,
    order: Array.from(
      new Set([id, place, county, state, US].filter(Boolean) as string[]),
    ),
  };
}
