import type { ACS, Countries, SCF } from "./statistics.ts";
import type { Geo } from "./places.ts";

export interface Edition {
  published: string;
  acs: string;
  income: number;
  wealth: number;
  method: string;
  names?: Record<string, string>;
  correctedBy: string | null;
}
export interface Catalog {
  current: string;
  editions: Record<string, Edition>;
}
async function load<T>(path: string): Promise<T> {
  const url = import.meta.env.BASE_URL + "data/" + path;
  if (
    import.meta.env.PROD &&
    ["geo", "acs"].includes(path) &&
    "DecompressionStream" in window
  ) {
    const compact = await fetch(url + ".bin", { credentials: "omit" });
    if (compact.ok && compact.body)
      return new Response(
        compact.body.pipeThrough(new DecompressionStream("gzip")),
      ).json();
  }
  const response = await fetch(url + ".json", { credentials: "omit" });
  if (!response.ok) throw Error("Comparison data unavailable");
  return response.json();
}
export async function datasets() {
  const [acs, geo, wid, scf, catalog, status] = await Promise.all([
    load<ACS>("acs"),
    load<Geo>("geo"),
    load<Countries>("wid"),
    load<SCF>("scf"),
    load<Catalog>("editions"),
    load<Record<string, string>>("status"),
  ]);
  if (
    !acs.rows["01000US"] ||
    !wid.US ||
    !geo.states ||
    !scf.pooled ||
    !catalog.editions[catalog.current]
  )
    throw Error("Incomplete data");
  return { acs, geo, wid, scf, catalog, status };
}
