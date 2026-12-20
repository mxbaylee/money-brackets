import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { related, type Extras, type Geo } from "./places.ts";

export function mountOverlap(
  target: HTMLElement,
  geo: Geo,
  names: Record<string, string>,
  clear: () => void,
) {
  const root = createRoot(target);
  let choice: Extras = {},
    id = "",
    hide = false;
  const groups = () => related(geo, id, choice);
  const fields = () => {
    const { places, counties, states } = groups();
    const fields: [keyof Extras, string, string[]][] = [];
    if (places.length > 1) fields.push(["place", "City or place", places]);
    if (counties.length > 1) fields.push(["county", "County", counties]);
    if (states.length > 1) fields.push(["state", "State", states]);
    return { options: fields, partial: places.length === 1 ? places[0] : "" };
  };
  const render = () => {
    const { options, partial } = fields();
    target.hidden = hide || (!partial && !options.length);
    flushSync(() =>
      root.render(
        target.hidden ? null : (
          <>
            {partial && (
              <label className="partialPlace">
                <input
                  type="checkbox"
                  checked={choice.place === partial}
                  onChange={(e) => {
                    choice = e.target.checked ? { place: partial } : {};
                    clear();
                    render();
                  }}
                />
                <span>
                  Include {names[partial]}
                  <small>
                    Only part of this ZIP area is in {names[partial]}.
                  </small>
                </span>
              </label>
            )}
            {options.length > 0 && (
              <p className="helper">
                More than one area matches. Choose the ones that apply to you.
              </p>
            )}
            {options.map(([key, label, ids]) => (
              <label key={key}>
                {label}
                <select
                  id={key === "place" ? "areaPick" : key + "Pick"}
                  value={choice[key] || ""}
                  onChange={(e) => {
                    choice = { ...choice, [key]: e.target.value };
                    if (key === "place") delete choice.county;
                    if (key !== "state") delete choice.state;
                    clear();
                    render();
                  }}
                >
                  <option value="">Choose {label.toLowerCase()}</option>
                  {[...ids]
                    .sort((a, b) => names[a].localeCompare(names[b]))
                    .map((k) => (
                      <option key={k} value={k}>
                        {names[k]}
                      </option>
                    ))}
                  <option value="skip">Leave this level out</option>
                </select>
              </label>
            ))}
          </>
        ),
      ),
    );
  };
  return {
    sync(next: string, hidden: boolean, defaults?: Extras) {
      if (next !== id || defaults) choice = defaults || {};
      id = next;
      hide = hidden;
      render();
    },
    order: () => groups().order,
    missing: () =>
      target.querySelector<HTMLSelectElement>(
        'select:has(option:checked[value=""])',
      ),
  };
}
