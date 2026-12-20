import { mountOverlap } from "./Overlap.tsx";
import { createIndex, normalize, DAYTON, SEATTLE, US } from "./places.ts";
import {
  estimate,
  bracket,
  familyBracket,
  rangeBins,
  parseValue,
  reliable,
  buckets,
} from "./statistics.ts";
import { social } from "./card.js";

export function start({ acs, geo: geography, wid, scf, catalog, status }) {
  const places = createIndex(geography, wid);
  const countries = Object.fromEntries(
    Object.entries(wid)
      .sort(([, a], [, b]) => a.name.localeCompare(b.name))
      .map(([id, r]) => [id, [r.name, r.currency]]),
  );
  const edition = catalog.editions[catalog.current];
  const money = (n, code = "USD") =>
    n == null
      ? "Unavailable"
      : (n < 0 ? "−" : "") +
        new Intl.NumberFormat("en-US", {
          style: "currency",
          currency: code,
          minimumFractionDigits: 0,
          maximumFractionDigits: 2,
        }).format(Math.abs(n));
  const label = (k) => places.names[k] || "",
    areaName = places.name,
    countryFor = places.country,
    cityText = (k) => places.types[k] || "";

  const one = (s) => document.querySelector(s),
    all = (s) => document.querySelectorAll(s);
  // WebKit can leave focus on the previous field after a pointer click.
  // Give native dialogs a return target and radio groups an arrow-key origin.
  all(
    '[data-guide], #coverage, #preview, #directShare, #worldShare, #world, #jumpWorld, #globalOnly, #worldEdit, #thoughtWorld, input[type="radio"]',
  ).forEach((control) => {
    control.addEventListener("click", () =>
      control.focus({ preventScroll: true }),
    );
  });
  const guide = one("#method");
  one("#closeGuide").onclick = () => guide.close();
  one("#edition").textContent = "Edition " + catalog.current;
  one("#releaseInfo").textContent =
    "Edition " +
    catalog.current +
    " · Data updated " +
    edition.published +
    " · Last checked " +
    Object.entries({ acs: "ACS", geo: "Geography", scf: "SCF", wid: "WID" })
      .map(([id, title]) => title + " " + (status[id] || status.checked))
      .join(" · ");
  if (
    Object.values(status).some(
      (day) => Date.now() - Date.parse(day) > 40 * 86400000,
    )
  )
    one("#releaseInfo").textContent += " · A scheduled data check is overdue.";
  const currencies = [
    ...new Set(Object.values(wid).map((row) => row.currency)),
  ].sort();
  one("#currency").replaceChildren(
    new Option("Currency", ""),
    ...currencies.map((code) => new Option(code, code)),
  );

  guide.querySelectorAll("a").forEach((a) => {
    a.rel = "noopener noreferrer";
    a.target = "_blank";
  });
  all("[data-guide]").forEach((link) =>
    link.addEventListener("click", (e) => {
      e.preventDefault();
      const id = link.dataset.guide;
      guide
        .querySelectorAll("section")
        .forEach((section) => (section.hidden = section.id !== id));
      one("#toc").hidden = id === "intro";
      one("#guide-title").textContent = {
        intro: "How it works",
        sources: "Data & sources",
        bias: "Middle-income bias",
        privacy: "Your privacy",
        repo: "Project",
      }[id];
      if (!guide.open) guide.showModal();
      guide.scrollTop = 0;
      const title = link.dataset.at
        ? one("#" + link.dataset.at)
        : one("#" + id + " h2");
      title.tabIndex = -1;
      title.focus({ preventScroll: true });
      if (link.dataset.at) guide.scrollTop = title.offsetTop - 85;
    }),
  );

  const cash = one("#amount"),
    query = one("#searchBox"),
    currency = one("#currency");
  const boundaries = mountOverlap(
    one("#overlap"),
    geography,
    places.names,
    clearError,
  );
  const unit = () =>
    wealth ? "family" : one("input[name=unit]:checked")?.value || "";
  const metricName = () => (wealth ? "wealth" : "income");
  const unitName = (u) =>
    ({
      individual: "Individual income",
      household: "Household income",
      family: "Family net worth",
    })[u];
  let wealth = location.hash === "#wealth",
    identity = "",
    selected = null,
    current = "home",
    place = 0,
    chosen = "",
    manualCurrency = false,
    drafts = {},
    viewed = false;
  let resume = false,
    trip = 0;
  function visit(screen) {
    if (resume || ["opened", "invalidInvite"].includes(screen)) return;
    if (screen === "home") trip++;
    const step = { step: screen, trip };
    try {
      if (
        screen === "home" ||
        screen === current ||
        history.state?.step === screen
      )
        history.replaceState(step, "", "#" + metricName());
      else history.pushState(step, "", "#" + metricName());
    } catch {}
  }
  window.addEventListener("popstate", (event) => {
    if (location.hash.startsWith("#/")) return;
    if (!event.state || !event.state.step) return;
    const { step, trip: sequence } = event.state;
    resume = true;
    try {
      for (const dialog of all("dialog[open]")) dialog.close();
      if (sequence !== trip) {
        reset();
        return;
      }
      if (current === "entryPage") save();
      const other = location.hash === "#wealth";
      if (wealth !== other) {
        wealth = other;
        erase();
        metric();
        restore();
      }
      if (step === "home") {
        reset();
        wealth = other;
        metric();
        restore();
        return;
      }
      if (step === "entryPage") {
        entry();
        return;
      }
      if (step === "pick") {
        pick();
        return;
      }
      if (step === "planet" && globalReady) {
        show(step);
        return;
      }
      if (
        step === "thought" &&
        one("#thoughtLabel").textContent &&
        selected &&
        (selected.rows.length || selected.bracket)
      ) {
        show(step);
        return;
      }
      if (
        step === "reveal" &&
        selected &&
        (selected.rows.length || selected.bracket)
      ) {
        show(step);
        return;
      }
      if (
        step === "limited" &&
        selected &&
        !selected.rows.length &&
        !selected.bracket
      ) {
        show(step);
        return;
      }
      entry();
    } finally {
      resume = false;
    }
  });

  function show(page) {
    visit(page);
    current = page;
    all("main .page").forEach((e) => (e.hidden = e.id !== page));

    document.body.dataset.stage = page;
    const heading = one("#" + page + " h1");
    document.title =
      "Money Brackets · " +
      ({
        planet: "World comparison",
        opened: "Shared brackets",
        invalidInvite: "Challenge unavailable",
        home: "Compare",
        entryPage: "Your numbers",
        reveal: "Results",
        thought: "Reflection",
        pick: "Sample round",
        browsePage: "Explore",
        limited: "Coverage",
      }[page] || "Demo");
    heading.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }
  function invalid(target, text, region = "#validation") {
    one(region).textContent = text;
    if (target) {
      target.setAttribute("aria-invalid", "true");
      target.setAttribute("aria-errormessage", region.slice(1));
      target.focus();
    }
  }
  function clearError() {
    one("#validation").textContent = one("#globalError").textContent = "";
    all("[aria-invalid]").forEach((el) => {
      el.removeAttribute("aria-invalid");
      el.removeAttribute("aria-errormessage");
    });
  }

  function formatAmount(el) {
    const n = parseValue(el.value);
    if (n !== null)
      el.value = n.toLocaleString("en-US", { maximumFractionDigits: 2 });
  }
  cash.onblur = () => formatAmount(cash);
  cash.addEventListener("input", clearError);
  function updateUnit() {
    one("#unitHelp").textContent =
      unit() === "individual"
        ? "Your own income. U.S. comparisons include people aged 15+ with no income."
        : unit() === "household"
          ? "Include income from everyone aged 15+ in the home, including roommates."
          : "Choose whose income the amount covers.";
    one("#amountLabel").textContent = wealth
      ? "Net worth"
      : unit() === "household"
        ? "Annual household income before tax"
        : "Annual income before tax";
    one("#amountHelp").textContent = wealth
      ? "Add assets, including your home’s value. Subtract debts, including your mortgage. Use 2025 prices. Negative amounts are welcome."
      : "Use 2024 prices. Zero and negative amounts are valid.";
  }
  all("[name=unit]").forEach(
    (el) =>
      (el.onchange = () => {
        clearError();
        updateUnit();
      }),
  );
  currency.onchange = () => {
    manualCurrency = !!currency.value;
    clearError();
  };
  function save() {
    drafts[metricName()] = {
      raw: cash.value,
      unit: unit(),
      currency: currency.value,
      manual: manualCurrency,
    };
  }
  function restore() {
    const d = drafts[metricName()] || {};
    manualCurrency = d.manual || false;
    // The single location field and its city selection belong to the visit.
    cash.value = d.raw || "";
    currency.value = d.currency || "";
    suggestCurrency();
    all("[name=unit]").forEach((el) => (el.checked = d.unit === el.value));
    one("#unitField").hidden = wealth;
    one("#wealthUnit").hidden = !wealth;
    one("#introLine").textContent = wealth
      ? "See how your assets minus debts compare."
      : "Compare income close to home and around the world.";
    overlap();
    updateUnit();
    hideMenu();
    clearError();
  }
  function metric() {
    all("[data-tab]").forEach((el) =>
      el.setAttribute(
        "aria-pressed",
        String((el.dataset.tab === "wealth") === wealth),
      ),
    );
    one("#kind").textContent = wealth ? "net worth" : "income";
    try {
      if (!resume) history.replaceState(history.state, "", "#" + metricName());
    } catch {}
  }
  function erase() {
    adultShare = null;
    opened = null;
    one("#shownCard").replaceChildren();
    one("#yourReply").textContent = "";
    one(".dates").open = false;
    one("#sharedHeadline").textContent = "";
    one("#reflection").textContent = "";
    one("#sourceNote").replaceChildren();
    selected = null;
    place = 0;
    lastContext = "";
    response();
    one("#globalForm").reset();
    one("#worldResult").replaceChildren();
    clearPlanet();
    one("#globalIntro").replaceChildren();
    res.replaceChildren();
    for (const key of [
      "echo",
      "sampleSum",
      "areas",
      "caution",
      "balanceTitle",
      "balanceNote",
      "headline",
      "worldQuestion",
      "reuseYes",
      "response",
      "expected",
      "thoughtLabel",
      "where",
      "coverageNote",
      "nextHelp",
      "rangeData",
      "basis",
      "totalLabel",
      "locations",
    ])
      one("#" + key).replaceChildren();
    all(
      ".ledger,.recipient strong,.c-gap strong,.c-gap p,.c-gap small,.gap>*",
    ).forEach((el) => el.replaceChildren());
    one("#echo").hidden = true;
    scenario(0);
    delete document.body.dataset.sample;
  }
  function reset() {
    identity = "";
    viewed = false;
    drafts = {};
    chosen = "";
    query.value = "";
    erase();
    wealth = false;
    one("#moneyForm").reset();
    metric();
    restore();
    show("home");
  }
  function entry() {
    erase();
    restore();
    show("entryPage");
  }
  function pick() {
    save();
    erase();
    one("#incomeGroup").hidden = wealth;
    one("#wealthGroup").hidden = !wealth;
    one("#picktitle").textContent = wealth ? "families." : "households.";
    one("#explain").textContent = wealth
      ? "Compare what a family owns with what it owes."
      : "Choose an example to fill the form. You can change any value.";
    one("#unitnote").textContent = wealth
      ? "U.S. family net worth in 2025 dollars."
      : "Annual household income before tax in 2024 U.S. dollars.";
    show("pick");
  }
  one(".brand").onclick = (e) => {
    e.preventDefault();
    reset();
  };
  all("[data-clear]").forEach((el) => (el.onclick = reset));
  all("[data-tab]").forEach(
    (el) =>
      (el.onclick = () => {
        if (wealth === (el.dataset.tab === "wealth")) return;
        if (current === "entryPage") save();
        wealth = !wealth;
        if (current === "home") metric();
        else {
          all("[data-tab]").forEach((el) =>
            el.setAttribute(
              "aria-pressed",
              String((el.dataset.tab === "wealth") === wealth),
            ),
          );
          one("#kind").textContent = wealth ? "net worth" : "income";
        }
        if (current !== "home") entry();
        else visit("home");
      }),
  );
  all(".answers button").forEach(
    (btn) =>
      (btn.onclick = () => {
        identity = btn.textContent;
        entry();
      }),
  );
  one("#skip").onclick = () => {
    identity = "";
    entry();
  };
  all("[data-edit]").forEach((el) => (el.onclick = entry));
  one("#backhome").onclick = entry;
  one("#examples").onclick = one("#otherExample").onclick = pick;
  const examples = {
    dayton: [DAYTON, 105000],
    seattle: [SEATTLE, 150000],
    homeowner: [US, 225000],
    debt: [US, -15000],
  };
  all("[data-id]").forEach(
    (el) =>
      (el.onclick = () => {
        const [area, amt] = examples[el.dataset.id];
        if (!wealth || countryFor(chosen) !== "US")
          setLocation(
            area,
            area === DAYTON
              ? { county: "05000US39113" }
              : area === SEATTLE
                ? { place: "16000US5363000" }
                : {},
          );
        drafts[metricName()] = {
          raw: amt.toLocaleString("en-US"),
          currency: "USD",
          unit: wealth ? "family" : "household",
        };
        entry();
      }),
  );
  let results = [],
    active = -1;
  const menu = one("#locationMenu"),
    listing = one("#locations");
  function hideMenu() {
    menu.hidden = true;
    active = -1;
    query.setAttribute("aria-expanded", "false");
    query.removeAttribute("aria-activedescendant");
  }
  function overlap(defaults) {
    boundaries.sync(chosen, wealth, defaults);
    one("#clearPlace").hidden = !query.value;
  }
  function suggestCurrency() {
    if (!manualCurrency && (!currency.value || !cash.value.trim()))
      currency.value = countries[countryFor(chosen)]?.[1] || "";
  }
  function setLocation(k, defaults) {
    chosen = k;
    query.value = label(k);
    overlap(defaults);
  }
  function choose(k) {
    setLocation(k);
    suggestCurrency();
    clearError();
    query.focus();
    hideMenu();
  }
  function suggest() {
    active = -1;
    results = places.search(query.value);
    listing.replaceChildren();
    one("#noMatches").hidden = !!results.length;
    if (!results.length)
      one("#noMatches").textContent =
        "No match. Try another spelling, your country or a blank location.";
    results.forEach((k, i) => {
      const option = document.createElement("div");
      option.id = "option" + i;
      option.setAttribute("role", "option");
      option.setAttribute("aria-selected", "false");
      const a = document.createElement("span"),
        b = document.createElement("small");
      a.textContent = label(k);
      b.textContent = cityText(k);
      option.append(a, b);
      option.onmousedown = (e) => e.preventDefault();
      option.onclick = () => choose(k);
      listing.append(option);
    });
    menu.hidden = false;
    query.setAttribute("aria-expanded", "true");
    query.removeAttribute("aria-activedescendant");
    menu.scrollTop = 0;
  }
  query.oninput = () => {
    chosen = "";
    if (!manualCurrency && !cash.value.trim()) currency.value = "";
    overlap();
    clearError();
    suggest();
  };
  query.onclick = () => {
    if (chosen) query.select();
    suggest();
  };
  query.onkeydown = (e) => {
    if (e.key === "Escape") {
      hideMenu();
      return;
    }
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (menu.hidden) suggest();
      if (!results.length) return;
      active =
        active < 0
          ? e.key === "ArrowDown"
            ? 0
            : results.length - 1
          : (active + (e.key === "ArrowDown" ? 1 : -1) + results.length) %
            results.length;
      [...listing.children].forEach((el, i) =>
        el.setAttribute("aria-selected", String(active === i)),
      );
      query.setAttribute("aria-activedescendant", "option" + active);
      listing.children[active].scrollIntoView({ block: "nearest" });
    } else if (e.key === "Enter" && !menu.hidden) {
      e.preventDefault();
      if (active >= 0) choose(results[active]);
      else if (results.length === 1) choose(results[0]);
      else if (results.length) resolve();
      else hideMenu();
    }
  };
  query.onblur = (e) => {
    if (e.relatedTarget !== menu) hideMenu();
  };
  menu.onblur = (e) => {
    if (e.relatedTarget !== query) hideMenu();
  };
  menu.onkeydown = (e) => {
    if (e.key === "Escape") {
      e.preventDefault();
      hideMenu();
      query.focus();
      return;
    }
    if (["ArrowUp", "ArrowDown", "Enter"].includes(e.key)) {
      query.focus();
      query.onkeydown(e);
    }
  };
  one("#clearPlace").onclick = () => {
    choose("");
    query.focus();
    suggest();
  };
  one("#coverage").onclick = () => one("#availability").showModal();
  one("#closeScope").onclick = () => one("#availability").close();
  function resolve() {
    hideMenu();
    if (query.value.trim() && !chosen) {
      const value = normalize(query.value);
      const matched = places
        .search(value)
        .filter((k) =>
          [
            normalize(label(k)),
            normalize(areaName(k)),
            geography.states[k]?.[1].toLowerCase(),
            k === US ? "us" : k.toLowerCase(),
          ].includes(value),
        );
      if (matched.length === 1) choose(matched[0]);
      else {
        invalid(query, "Choose a specific suggestion or clear the location.");
        return false;
      }
    }
    const missing = boundaries.missing();
    if (!wealth && missing) {
      invalid(
        missing,
        "This area crosses geographic boundaries. Choose an area or leave that level out.",
      );
      return false;
    }
    return true;
  }
  const order = boundaries.order;

  const sourceFX = (code) => {
    const nation = Object.keys(countries).find((k) => countries[k][1] === code);
    return wid[nation]?.[metricName()]?.fx;
  };
  const toUSD = (n, code) => {
    const fx = sourceFX(code);
    return fx > 0 ? n / fx : null;
  };
  const localYear = () => (wealth ? "2025" : "2024");
  function rowFor(key, value, u) {
    return {
      key,
      name: areaName(key),
      median: u === "individual" ? null : (acs.rows[key]?.[0] ?? null),
      ...estimate(acs, key, value, u),
    };
  }
  function ranges(key, u) {
    const bins = rangeBins(acs, key, u);
    if (!bins) return ["Unavailable", "Unavailable"];
    return bins.map(([lo, hi]) =>
      hi == null
        ? money(lo) + " or more"
        : lo == null
          ? "below " + money(hi)
          : money(lo) + " to " + money(hi - 1),
    );
  }

  function browsePlace() {
    clearError();
    if (!resolve()) return;
    const k = chosen,
      co = countryFor(k),
      u = unit() || "household";
    save();
    viewed = true;
    let copy = "";
    if (co === "US" && wealth) {
      const bounds = [0, 2].map((col) => {
        const v = scf.implicates.map((row) => row[col]);
        return money(Math.min(...v)) + " to " + money(Math.max(...v));
      });
      copy =
        "<h2>U.S. family net worth</h2><p>Estimated median · " +
        money(scf.pooled[1]) +
        "</p><p>Lower to middle boundary · " +
        bounds[0] +
        "<br>Middle to upper boundary · " +
        bounds[1] +
        "</p><p>We show both possible brackets in these ranges because the survey’s five imputations give different estimates. This comparison covers families, including people who manage their finances alone.</p><p>Federal Reserve SCF · " +
        scf.year +
        " USD</p>";
    } else if (co === "US") {
      copy =
        "<h2>" +
        unitName(u) +
        "</h2><p>U.S. Census · ACS 2020–2024 · 2024 USD. The estimates below are ranges that contain each cutoff. " +
        (!unit()
          ? "Showing household data. Choose Individual on the form to change the comparison."
          : "") +
        "</p>";
      copy += order()
        .map((k, i) => {
          const a = acs.rows[k],
            r = ranges(k, u);
          return (
            "<details " +
            (!i ? "open" : "") +
            "><summary>" +
            areaName(k) +
            (u === "household"
              ? " · " + money(a?.[0]) + (a?.[0] ? " median" : "")
              : " · People aged 15+") +
            "</summary><p>Lower to middle boundary · " +
            r[0] +
            "<br>Middle to upper boundary · " +
            r[1] +
            "</p></details>"
          );
        })
        .join("");
    } else {
      const list = co ? [co] : Object.keys(countries);
      copy =
        "<h2>Country and world</h2><p>Approximate boundaries per adult in " +
        localYear() +
        " prices. Each pair marks the middle and upper cutoffs. We calculate with unrounded values. Grade 0 wealth estimates rely on modeled income inequality.</p>";
      list.forEach((k) => {
        const off = wid[k][metricName()],
          code = countries[k][1];
        copy +=
          "<details " +
          (co ? "open" : "") +
          "><summary>" +
          countries[k][0] +
          " · " +
          code +
          "</summary>";
        for (const side of ["country", "world"])
          copy +=
            "<p>" +
            (side === "country" ? "Country" : "World") +
            " · " +
            off[side].map((t) => money(t, code)).join(" and ") +
            "<br>Median · " +
            money(off[side + "Median"], code) +
            " · WID grade " +
            off[side + "Quality"] +
            "</p>";
        copy += "</details>";
      });
    }
    one("#rangeData").innerHTML = copy;
    show("browsePage");
  }
  one("#browse").onclick = browsePlace;
  one("#moneyForm").onsubmit = (e) => {
    e.preventDefault();
    clearError();
    if (!resolve()) return;
    if (!unit())
      return invalid(
        one("[name=unit]"),
        "Choose Individual or Household before comparing.",
      );
    const n = parseValue(cash.value),
      c = currency.value;
    if (n === null)
      return invalid(
        cash,
        "Enter a number such as 45,000 or −1,200, with up to two decimal places.",
      );
    if (!c) return invalid(currency, "Select the currency of the amount.");
    save();
    erase();
    viewed = true;
    const co = countryFor(chosen),
      total = toUSD(n, c);
    selected = { co, code: c, input: n, total, u: unit(), rows: [] };
    if (co !== "US" || total === null) {
      one("#where").textContent = co
        ? countries[co][0]
        : "No residence selected";
      one("#coverageNote").textContent = !co
        ? "Add a country for a national comparison. " +
          (wealth
            ? "You can also compare net worth worldwide without naming a country."
            : "We need a country to adjust income for purchasing power.")
        : "There is no local " +
          (wealth ? "net worth" : "income") +
          " table for this selection. A separate comparison covers adults in " +
          countries[co][0] +
          " and worldwide.";
      one("#nextHelp").textContent =
        money(n, c) + " · " + unitName(unit()) + " · " + localYear() + " " + c;
      show("limited");
      return;
    }
    if (!wealth) selected.rows = order().map((k) => rowFor(k, total, unit()));
    else selected.bracket = familyBracket(scf, total);
    display();
  };
  function selectPlace(i) {
    place = i;
    const r = selected.rows[i],
      v = selected.total;
    one(".lens").dataset.place = r.key === US ? 2 : i === 0 ? 0 : 1;
    all("#areas button").forEach((e, k) =>
      e.setAttribute("aria-pressed", String(k === i)),
    );
    const gap = v - r.median,
      diff = Math.abs(gap),
      pct = (100 * diff) / r.median;
    const label = r.key === US ? "U.S." : r.name;
    one(".gap strong").textContent = r.median
      ? (Math.round(gap * 100) > 0 ? "+" : "") + money(gap)
      : r.b;
    one(".gap span").textContent = r.median
      ? (Math.round(diff * 100) === 0
          ? "At the "
          : v / r.median >= 2
            ? (v / r.median).toFixed(1) + "× the "
            : (pct < 1 ? "Under 1" : Math.round(pct)) +
              "% " +
              (gap > 0 ? "above" : "below") +
              " the ") +
        label +
        " median"
      : label +
        (selected.u === "individual"
          ? " · Individual income"
          : " · Household income");
    one(".gap small").textContent = r.median
      ? r.b + " · " + money(r.median) + " median"
      : selected.u === "individual"
        ? "People aged 15+, including those with no income"
        : "Median unavailable";
    one("#caution").setAttribute("role", "status");
    one("#caution").hidden = !r.reason;
    one("#caution").textContent = r.reason;
  }
  function display() {
    const x = selected;
    document.body.dataset.sample = chosen === DAYTON ? "dayton" : "";
    one("#contextNote").textContent = wealth
      ? "Home equity can raise net worth without increasing cash on hand."
      : "Rent can stretch a budget. The people around us can shape what feels typical.";
    one("#echo").hidden = !identity;
    one("#echo").textContent = identity
      ? "You chose “" +
        identity +
        "” for yourself. The comparison below measures " +
        (wealth ? "wealth." : "income.")
      : "";
    one("#bank").hidden = one(".balance").hidden = !wealth;
    one(".scape").toggleAttribute("hidden", wealth);
    one("#loc").hidden = wealth;
    one("#sampleSum").textContent =
      unitName(x.u) +
      " · " +
      money(x.input, x.code) +
      (wealth ? "" : " per year before tax") +
      " · " +
      localYear() +
      " " +
      x.code;
    one("#source").textContent = wealth
      ? "Federal Reserve · SCF 2025"
      : "U.S. Census · ACS 2020–2024";
    if (wealth) {
      one("#headline").innerHTML =
        "<em>" + x.bracket + "</em> net worth bracket in the U.S.";
      one("#balanceTitle").textContent =
        x.total < 0 ? "More debt than assets" : "Snapshot of family wealth";
      one(".ledger").innerHTML = [
        ["Net worth in USD", x.total],
        ["Estimated U.S. median", scf.pooled[1]],
        ["Difference", x.total - scf.pooled[1]],
      ]
        .map(
          ([l, n]) =>
            "<div><span>" + l + "</span><b>" + money(n) + "</b></div>",
        )
        .join("");
      one("#balanceNote").textContent =
        (!reliable(x.bracket)
          ? "The estimated boundary varies across imputations. Both brackets are possible. "
          : "") +
        (x.total < 0
          ? "Negative net worth means debts exceed assets."
          : "Assets can include your home and retirement accounts. Debts include your mortgage.") +
        " This survey supports a national comparison only.";
      one(".gap strong").textContent = money(x.input, x.code);
      one(".gap span").textContent = "Family net worth";
      one(".gap small").textContent = "2025 " + x.code;
    } else {
      const first = x.rows[0],
        last = x.rows.at(-1);
      one("#headline").innerHTML =
        (first === last
          ? ""
          : "<span><em>" + first.b + "</em> in " + first.name + ".</span> ") +
        "<span><em>" +
        last.b +
        "</em> in the U.S.</span>";
      one("#compareTitle").textContent =
        x.u === "individual"
          ? "Compare with people in…"
          : "Compare with households in…";
      const group = one("#areas");
      group.replaceChildren();
      x.rows.forEach((r, i) => {
        const btn = document.createElement("button");
        btn.innerHTML =
          '<span class="' +
          (r.median ? "" : "single") +
          '">' +
          r.name +
          "</span><b>" +
          r.b +
          "</b>" +
          (r.median ? "<small>" + money(r.median) + " median</small>" : "");
        btn.onclick = () => selectPlace(i);
        group.append(btn);
      });
      selectPlace(0);
    }
    one("#basis").textContent =
      "Estimated brackets · " +
      (x.code !== "USD"
        ? "Converted to " +
          money(x.total) +
          " USD at the " +
          localYear() +
          " market rate. "
        : "") +
      (wealth
        ? "Weighted survey estimates. Sample uncertainty remains."
        : "Grouped survey data. Margins of error are approximate where available.");
    show("reveal");
  }
  const topics = all(".c-hand button"),
    original = one("#c-scene").textContent;
  function scenario(i) {
    topics.forEach((btn, k) =>
      btn.setAttribute("aria-pressed", String(i === k)),
    );
    one("#c-scene").textContent = wealth
      ? (selected?.total < 0
          ? [
              "How might unpaid leave affect your next loan payment?",
              "Could you cover a car repair without borrowing more?",
              "How might rising rent affect your ability to pay down debt?",
            ]
          : [
              "Could you take unpaid leave if much of your wealth were hard to access?",
              "If something broke tomorrow, how much of your wealth could you use right away?",
              "How might a mortgage affect the amount of equity in a home?",
            ])[i]
      : topics[i].dataset.scene || original;
  }
  topics.forEach((btn, i) => (btn.onclick = () => scenario(i)));
  let lastContext = "";
  function response(i = -1) {
    all(".votes button").forEach((e, k) =>
      e.setAttribute("aria-pressed", String(k === i)),
    );
    one("#response").textContent =
      i === -1
        ? ""
        : [
            "Lower than expected. Which group did you have in mind?",
            "As expected. Would a different comparison group surprise you?",
            "Higher than expected. Which options might be easy to take for granted?",
          ][i] + " Select again to clear.";
  }
  one("#reflect").onclick = () => {
    const x = selected;
    const r = wealth
      ? { name: "United States", key: US, median: scf.pooled[1], b: x.bracket }
      : x.rows[place];
    const area = r.key === US ? "the U.S." : r.name,
      gap = x.total - r.median;
    one("#thoughtLabel").textContent =
      unitName(x.u) + " · " + area + " · " + localYear() + " USD";
    one("#thinkTitle").innerHTML = wealth
      ? "What can money <em>buy today?</em>"
      : "Who do you <em>compare with?</em>";
    one("#lead").textContent = wealth
      ? "Net worth adds up assets and subtracts debt. It can tell a different story from available cash."
      : "Friends and coworkers can shape what feels normal. Rent, debt and care costs can change what an income buys.";
    one(".c-gap strong").textContent = r.median
      ? money(Math.abs(gap))
      : money(x.total);
    one(".c-gap p").textContent = !r.median
      ? "a year before tax."
      : (gap === 0 ? "difference from" : gap > 0 ? "above" : "below") +
        " the " +
        (wealth ? "estimated family" : "household") +
        " median in " +
        area +
        ".";
    one(".c-gap small").textContent = !r.median
      ? x.u === "individual"
        ? "We compare your own income with people aged 15 or older, including those with no income."
        : "The survey does not provide a usable median here."
      : "Compare " +
        money(x.total) +
        " with " +
        money(r.median) +
        ". " +
        (wealth
          ? x.total < 0
            ? "The balance alone tells us little about cash on hand."
            : "Some assets can be hard to spend."
          : "What might change if you had the other income?");
    one(".biaslink").hidden = wealth;
    if (r.key !== lastContext) {
      response();
      scenario(0);
      lastContext = r.key;
    }
    one(".feedback").hidden = !reliable(r.b);
    one("#expected").textContent =
      "How did the " +
      r.b.toLowerCase() +
      " bracket in " +
      area +
      " compare with your expectations?";
    show("thought");
  };
  one("#backResult").onclick = () => show("reveal");
  all(".votes button").forEach(
    (el, i) =>
      (el.onclick = () =>
        response(el.getAttribute("aria-pressed") === "true" ? -1 : i)),
  );

  const quote = one("#quote"),
    art = one("#cardArt"),
    saveCard = one("#saveCard");
  function renderPost(data) {
    const preview = social(data, quote.checked && identity);
    art.alt = preview.alt;
    art.src = preview.url;
    one("#readCard").textContent = preview.alt;
    saveCard.disabled = false;
  }
  saveCard.onclick = async () => {
    const stamp = generation;
    try {
      await art.decode();
      if (stamp !== generation) return;
      const canvas = document.createElement("canvas");
      canvas.width = 1200;
      canvas.height = 630;
      canvas.getContext("2d").drawImage(art, 0, 0);
      const a = document.createElement("a");
      a.download = "money-brackets.png";
      a.href = canvas.toDataURL("image/png");
      a.click();
    } catch {
      if (stamp === generation)
        one("#copyStatus").textContent =
          "The image could not be saved. Try again or copy the result instead.";
    }
  };
  quote.onchange = syncPreview;

  const editions = [catalog.current, ...Object.keys(catalog.editions)],
    names = {
      h: "Household income",
      i: "Individual income",
      f: "Family net worth",
      a: "Income per adult",
      w: "Net worth per adult",
    };
  const bucket = buckets;
  const rangeId = (label) =>
    Object.keys(bucket).find((k) => bucket[k] === label);
  const levelName = { l: "Local", n: "National", w: "Worldwide" };
  const geoNames = Object.fromEntries(
    Object.entries(places.names).filter(([id]) =>
      /^(040|050|160)00US/.test(id),
    ),
  );
  const sheet = one("#share"),
    unitPicker = one("#set"),
    geo = one("#geo");
  let adultShare = null,
    payload = "",
    opened = null,
    sets = [],
    generation = 0;
  function decode(s) {
    const m =
      /^MB\/(\d{4}\.\d{1,3})\/([hifaw])\/([lnw][LMUABX](?:\.[nw][LMUABX])?)(?:\/([A-Z0-9]{2,20}))?$/.exec(
        s,
      );
    if (!m || m[0] !== s) return null;
    const [, ed, u, r, id] = m;
    if (!editions.includes(ed)) return { unknown: true };
    const rows = r
        .split(".")
        .map((pair) => ({ k: pair[0], b: bucket[pair[1]] })),
      levels = rows.map((o) => o.k).join("");
    const adult = "aw".includes(u);
    if (
      !(
        adult ? ["n", "w", "nw"] : u === "f" ? ["n"] : ["l", "n", "ln"]
      ).includes(levels)
    )
      return null;
    if ((adult || u === "f") && r.includes("X")) return null;

    if (id) {
      const row = rows.find((o) => o.k === (id.length === 2 ? "n" : "l"));
      if (!row) return null;
      const archive = catalog.editions[ed].names;
      if (archive && Object.hasOwn(archive, id)) row.name = archive[id];
      else if (row.k === "l" && Object.hasOwn(geoNames, id))
        row.name = geoNames[id];
      else if (
        row.k === "n" &&
        Object.hasOwn(countries, id) &&
        (adult || id === "US")
      )
        row.name = countries[id][0];
      else return null;
    }
    return { ed, u, rows };
  }
  const invalidReason = (obj) =>
    obj?.unknown
      ? "This edition isn’t available here. Ask for a newer result or try your own comparison."
      : "This code is incomplete or invalid. Ask for a fresh copy.";
  function ticket({ ed, u, rows }) {
    const uncertain = rows.some((r) => r.b.includes(" or ")),
      missing = rows.some((r) => r.b === bucket.X);
    return (
      '<article class="pass"><div class="passTitle"><svg viewBox="0 0 330 300" aria-hidden="true"><use href="#coin"/></svg><div><small>Shared brackets</small><h2>' +
      names[u] +
      "</h2></div></div>" +
      rows
        .map(
          ({ k, b, name }) =>
            '<div class="passRow"><span>' +
            levelName[k] +
            (name ? "<small>" + name + "</small>" : "") +
            "</span><strong>" +
            b +
            "</strong></div>",
        )
        .join("") +
      (uncertain
        ? '<div class="miniNote">Two possible brackets mean the data can’t resolve a cutoff.</div>'
        : "") +
      (missing
        ? '<div class="miniNote">The survey can’t narrow this result to one or two brackets.</div>'
        : "") +
      '<div class="passFoot">Self-reported · Estimate · ' +
      (ed === editions[0] ? "Edition " : "Archive ") +
      ed +
      "</div></article>"
    );
  }
  function preview(fromWorld = false) {
    const x = selected,
      home = x.rows.length
        ? {
            u: x.u === "individual" ? "i" : "h",
            rows: [
              x.rows[0],
              ...(x.rows.length > 1 ? [x.rows.at(-1)] : []),
            ].map((r) => ({
              k: r.key === US ? "n" : "l",
              b: r.b,
              id: r.key === US ? "US" : geography.zctas[r.key] ? null : r.key,
            })),
          }
        : x.bracket
          ? { u: "f", rows: [{ k: "n", b: x.bracket, id: "US" }] }
          : null;
    sets = (fromWorld ? [adultShare, home] : [home, adultShare]).filter(
      Boolean,
    );
    if (!sets.length) return;
    unitPicker.replaceChildren(...sets.map((s) => new Option(names[s.u], s.u)));
    one("#whichUnit").hidden = sets.length === 1;
    quote.checked = false;
    one("#allowQuote").hidden = !identity;
    one("#quoteName").textContent = identity
      ? "Add “I thought I was " +
        identity.toLowerCase() +
        " class” to the image"
      : "";
    setRows();
    sheet.showModal();
    sheet.scrollTop = 0;
  }
  function setRows() {
    const { rows } = sets[unitPicker.selectedIndex];
    const excluded = "ih".includes(unitPicker.value)
      ? selected.rows.slice(1, -1).map((r) => cityText(r.key).toLowerCase())
      : [];
    one("#omitted").hidden = !excluded.length;
    one("#omitted").textContent =
      "This card leaves out " +
      new Intl.ListFormat("en").format(excluded) +
      " results.";
    one("#chooseRows").hidden = rows.length < 2;
    one("#chooseRows div").innerHTML = rows
      .map(
        ({ k }) =>
          '<label><input type="checkbox" checked value="' +
          k +
          '"> ' +
          levelName[k] +
          "</label>",
      )
      .join("");
    all("#chooseRows input").forEach(
      (el) =>
        (el.onchange = () => {
          if (!one("#chooseRows input:checked")) {
            el.checked = true;
            one("#copyStatus").textContent = "Keep at least one comparison.";
            return;
          }
          updateNames();
        }),
    );
    updateNames();
  }
  function visibleRows() {
    return sets[unitPicker.selectedIndex].rows.filter(
      (r, i) => all("#chooseRows input")[i].checked,
    );
  }
  function updateNames() {
    const rows = visibleRows().filter((r) => r.id);
    geo.replaceChildren(
      new Option("Keep names private", ""),
      ...rows.map(
        (r) =>
          new Option(
            r.k === "l" ? "Show local name" : "Show country name",
            r.id,
          ),
      ),
    );
    one("#namePlace").hidden = !rows.length;
    syncPreview();
  }
  function clearCopy() {
    generation++;
    one("#copyStatus").textContent = "";
    one("#manual").hidden = true;
    one("#copyText").value = "";
  }
  function syncPreview() {
    clearCopy();
    const rows = visibleRows(),
      s =
        "MB/" +
        editions[0] +
        "/" +
        unitPicker.value +
        "/" +
        rows.map((r) => r.k + rangeId(r.b)).join(".") +
        (geo.value ? "/" + geo.value : "");
    const card = decode(s);
    if (!card || card.unknown) throw Error("Unsupported comparison");
    const href = location.href.split(/[?#]/)[0] + "#/c/" + s.slice(3);
    renderPost(card);
    one("#linkCard").innerHTML = ticket(card);
    const exact =
      "faw".includes(card.u) && card.rows.some((r) => r.b.includes(" or "));
    one("#exactNote").hidden = !exact;
    one("#exactNote span").textContent = exact
      ? "A result near a published cutoff can reveal a narrow range or the exact comparison amount." +
        (card.rows.length > 1 ? " Deselect that row to leave it out." : "")
      : "";
    one("#asFriend").href = href;
    payload = href;
    one("#warning").textContent =
      "Anyone seeing the result can infer a range. " +
      ("ihf".includes(card.u) ? "The data source identifies the U.S. " : "") +
      (geo.value ? "A place name can identify you. " : "") +
      "The " +
      "link" +
      " excludes your class answer, amount, ZIP and adult count.";
    one("#copy").textContent = "Copy result link";
  }
  one("#dismissShare").onclick = () => sheet.close();
  sheet.onclose = () => {
    one("#linkCard").replaceChildren();
    one("#linkPreview").open = false;
    one("#exactNote").hidden = true;
    clearCopy();
    payload = "";
    sets = [];
    one("#asFriend").removeAttribute("href");
    art.removeAttribute("src");
    art.alt = "";
    quote.checked = false;
    one("#readCard").textContent = "";
    one("#quoteName").textContent = "";
    geo.replaceChildren();
    unitPicker.replaceChildren();
    one("#chooseRows div").replaceChildren();
  };
  unitPicker.onchange = setRows;
  geo.onchange = syncPreview;
  one("#copy").onclick = async () => {
    clearCopy();
    const stamp = generation;
    try {
      await navigator.clipboard.writeText(payload);
      if (stamp === generation)
        one("#copyStatus").textContent = "Result link copied.";
    } catch {
      if (stamp !== generation) return;
      one("#manual").hidden = false;
      one("#copyText").value = payload;
      one("#copyText").focus();
      one("#copyText").select();
    }
  };
  one("#preview").onclick = one("#directShare").onclick = () => preview();
  one("#worldShare").onclick = () => preview(true);
  function invite(s) {
    const data = decode(s);
    opened = null;
    one("#shownCard").replaceChildren();
    one("#yourReply").textContent = "";
    if (!data || data.unknown) {
      one("#whyBad").textContent = invalidReason(data);
      show("invalidInvite");
      return;
    }
    opened = data;
    revealFriend();
  }
  function revealFriend(reply = "") {
    const { ed, u, rows } = opened,
      old = ed !== editions[0],
      income = "hia".includes(u),
      version = catalog.editions[ed],
      year = income ? version.income : version.wealth;
    one("#yourReply").textContent = reply
      ? "You chose “" + reply + "” for yourself."
      : "";
    one("#reflection").textContent =
      (rows.length === 2 && rows[0].b !== rows[1].b
        ? "Same amount, different comparison groups. "
        : "") +
      (income
        ? "Friends shape what feels normal. With similar expenses, a higher income can make saving for emergencies easier."
        : "A home can raise someone’s net worth while leaving little cash for everyday spending.");
    one("#sharedHeadline").innerHTML = rows
      .map(
        ({ k, b }) =>
          "<span><em>" +
          b +
          "</em> " +
          { l: "locally", n: "nationally", w: "worldwide" }[k] +
          ".</span>",
      )
      .join(" ");
    one("#shownCard").innerHTML = ticket(opened);
    const notice = one("#oldNotice");
    notice.replaceChildren();
    notice.hidden = !old;
    if (old) {
      notice.textContent =
        "Archived edition " +
        ed +
        ". These are the original labels. " +
        (version.correctedBy
          ? "Corrected in edition " + version.correctedBy + ". "
          : "");
      const link = document.createElement("a");
      link.className = "under";
      link.href =
        "https://github.com/mxbaylee/money-brackets/tree/data-" +
        (version.correctedBy || ed);
      link.textContent = version.correctedBy
        ? "See corrected edition ↗"
        : "See archived data ↗";
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      notice.append(link);
    }
    one("#cardSource").hidden = old;
    const source = "hi".includes(u)
      ? version.acs +
        " · U.S. Census ACS " +
        (u === "i" ? "B19325, people aged 15+." : "B19001, households.")
      : u === "f"
        ? year + " · Federal Reserve SCF, families."
        : year +
          " · World Inequality Database, modeled estimates for adults aged 20+.";
    one("#sourceNote").innerHTML =
      "<p>Our " +
      version.method +
      " split defines financial brackets. It cannot determine social class. Anyone can edit a shared result.</p><p>Data covers " +
      source +
      " " +
      year +
      " prices.</p><p>Data updated · " +
      version.published +
      "</p>";
    show("opened");
  }

  all(".own").forEach(
    (btn) =>
      (btn.onclick = () => {
        const isWealth = opened && "fw".includes(opened.u);
        reset();
        if (isWealth) {
          wealth = true;
          metric();
          restore();
        }
        entry();
      }),
  );

  function boot() {
    const hash = location.hash;
    restore();
    if (hash.startsWith("#/")) {
      invite("MB/" + (hash.startsWith("#/c/") ? hash.slice(4) : ""));
      return;
    }
    metric();
    visit("home");
    one("#home").hidden = false;
    document.body.dataset.stage = "home";
  }
  window.addEventListener("hashchange", () => {
    if (!history.state?.step) location.reload();
  });

  const res = one("#residence"),
    adults = one("#adults"),
    allAmount = one("#allAmount");
  function world() {
    adultShare = null;
    clearError();
    one("#globalForm").reset();
    one("#globalForm").hidden = false;
    one("#newTotal").hidden = true;
    res.replaceChildren(
      new Option(wealth ? "World only" : "Select a country", ""),
      ...Object.entries(countries).map(([id, [name]]) => new Option(name, id)),
    );
    res.value = selected.co || countryFor(chosen);
    one("#worldResidence").hidden = !!selected.co;
    one("#globalIntro").innerHTML =
      "<p><b>" +
      money(selected.input, selected.code) +
      " · " +
      unitName(selected.u) +
      "</b><br>Compare per adult, aged 20 or over. " +
      (selected.co ? "Residence · " + countries[selected.co][0] : "") +
      "</p>";
    one("#worldQuestion").textContent =
      selected.u === "individual"
        ? "Is this your whole household’s income and are you its only adult?"
        : "Does everyone in your household share finances, and does this amount cover everyone?";
    one("#reuseYes").textContent =
      selected.u === "individual"
        ? "Yes, I’m the only adult and this is all of it"
        : "Yes, we share this total";
    one("#totalLabel").textContent =
      "Household " +
      (wealth ? "net worth" : "annual income before tax") +
      " · " +
      localYear() +
      " " +
      selected.code;
    one("#countRow").hidden = false;
    one("#worldResult").textContent = "";
    one("#separateInfo").hidden = true;
    one("#globalForm .go").firstChild.textContent = "See comparison ";
    one("#global").showModal();
    one("#global").scrollTop = 0;
  }
  let lastSplit = null,
    globalReady = false,
    worldOrigin = "reveal";
  const globalModal = one("#global");
  function clearPlanet() {
    lastSplit = null;
    globalReady = false;
    adultShare = null;
    for (const id of [
      "internationalEcho",
      "planetTitle",
      "planetMetric",
      "math",
      "distance",
      "worldResult",
    ])
      one("#" + id).replaceChildren();
    one("#world span").textContent = "Compare worldwide";
    one("#jumpWorld").lastChild.textContent = "Compare worldwide →";
    one("#globalOnly").firstChild.textContent = "Compare worldwide ";
  }
  function openPlanet() {
    if (globalReady) {
      show("planet");
      return;
    }
    worldOrigin = current;
    world();
  }
  function publishWorld({ co, n, count, per, local, wr, any, line }) {
    const x = selected;
    const moneyType = wealth ? "Net worth" : "Income",
      name = co ? countries[co][0] : "";
    const country = wr.find((r) => r.k === "n"),
      globe = wr.find((r) => r.k === "w");
    one("#planetMetric").textContent =
      moneyType + " per adult · " + localYear() + " " + x.code;
    const part = (b, where) => "<span><em>" + b + "</em> " + where + ".</span>";
    one("#planetTitle").innerHTML =
      (country
        ? part(
            country.b,
            "in " + (co === "US" ? "the U.S" : co === "GB" ? "the U.K" : name),
          ) + " "
        : "") + (globe ? part(globe.b, "worldwide") : "") ||
      "No supported comparison";
    one("#internationalEcho").textContent =
      worldOrigin === "limited" && identity
        ? "You chose “" + identity + "” for yourself."
        : "";
    const amt = "<strong>" + money(per, x.code) + "</strong><b>per adult</b>";
    const division =
      money(n, x.code) +
      " ÷ " +
      count +
      (count === 1 ? " adult" : " adults") +
      " · " +
      x.code;
    one("#math").innerHTML = amt + "<small>" + division + "</small>";
    const intro = (co ? line("country", name) : "") + line("world", "World");
    const estimate = any
      ? (co && x.code !== countries[co][1]
          ? "About " +
            money(local, countries[co][1]) +
            " per adult in local currency. "
          : "") +
        (wealth
          ? "World wealth uses market exchange rates. Estimates are especially uncertain for wealth."
          : "This estimate adjusts world income for purchasing power. The World Inequality Database also counts benefits like the rental value of a home you own.")
      : "We lack a verified conversion for one or more comparisons.";
    const quality = wid[co || "US"][metricName()];
    const grades =
      "WID data quality · " +
      (co ? name + " " + quality.countryQuality + " · " : "") +
      "World " +
      quality.worldQuality;
    const notes = wr.some((r) => !reliable(r.b))
      ? "<p>At a cutoff, either neighboring bracket is possible.</p>"
      : "";
    one("#worldResult").innerHTML =
      "<h2>Compared with adults aged 20+</h2>" +
      intro +
      notes +
      "<p>" +
      estimate +
      "</p><p>" +
      grades +
      ". " +
      (quality.worldQuality === 0 || quality.countryQuality === 0
        ? "Grade 0 wealth is modeled from income inequality with limited direct evidence."
        : "See the source for limitations.") +
      "</p>";
    one("#distance").textContent =
      (worldOrigin === "reveal"
        ? "We switched from " +
          {
            family: "families",
            individual: "people aged 15+",
            household: "households",
          }[x.u] +
          " to adults aged 20+. "
        : "") +
      (count > 1
        ? "We split the household total equally. "
        : "One adult receives the whole household total in this estimate. ") +
      (country && globe && country.b !== globe.b
        ? "The same amount per adult falls in different brackets at home and worldwide."
        : "Your costs and debts can change what that amount means for you.");
    one("#worldBack span").textContent =
      worldOrigin === "limited"
        ? "Back to my inputs"
        : "Back to " + (wealth ? "family net worth" : x.u + " income");
    one("#planetBias").hidden = wealth;
    one("#world span").textContent = "View world result";
    one("#jumpWorld").lastChild.textContent = "View world result →";
    one("#globalOnly").firstChild.textContent = "View world result ";
    lastSplit = {
      co,
      answer: one("[name=reuse]:checked").value,
      count: adults.value,
      total: allAmount.value,
    };
    globalReady = true;
    globalModal.close();
    show("planet");
  }
  one("#globalOnly").onclick =
    one("#world").onclick =
    one("#jumpWorld").onclick =
      openPlanet;
  one("#closeWorld").onclick = one("#worldNo").onclick = () =>
    globalModal.close();
  one("#worldBack").onclick = () => {
    if (worldOrigin === "limited") entry();
    else show("reveal");
  };
  one("#worldEdit").onclick = () => {
    clearError();
    res.value = lastSplit.co;
    adults.value = lastSplit.count;
    allAmount.value = lastSplit.total;
    const prev = one("[name=reuse][value=" + lastSplit.answer + "]");
    prev.checked = true;
    prev.onchange();
    globalModal.showModal();
    globalModal.scrollTop = 0;
  };
  one("#thoughtWorld").onclick = () => {
    if (globalReady) {
      show("planet");
      return;
    }
    worldOrigin = "reveal";
    world();
  };

  all("[name=reuse]").forEach(
    (el) =>
      (el.onchange = () => {
        clearError();
        one("#newTotal").hidden = el.value !== "no";
        const separate = el.value === "separate";
        one("#countRow").hidden =
          separate || (selected.u === "individual" && el.value === "yes");
        one("#separateInfo").hidden = !separate;
        one("#globalForm .go").firstChild.textContent = separate
          ? "Skip this comparison "
          : "See comparison ";
      }),
  );

  allAmount.onblur = () => formatAmount(allAmount);
  one("#globalForm").onsubmit = (e) => {
    e.preventDefault();
    clearError();
    const no = (el, t) => invalid(el, t, "#globalError"),
      co = res.value;
    if (one("[name=reuse]:checked")?.value === "separate") {
      globalModal.close();
      clearPlanet();
      if (current === "planet") {
        if (worldOrigin === "limited") entry();
        else show("reveal");
      }
      return;
    }
    if (!wealth && !co)
      return no(res, "Select a residence for purchasing power adjustment.");
    const reuse = one("[name=reuse]:checked")?.value;
    if (!reuse) return no(one("[name=reuse]"), "Choose which total to use.");
    const n = reuse === "yes" ? selected.input : parseValue(allAmount.value);
    if (n === null)
      return no(
        allAmount,
        "Enter the full household total, including zero or a negative amount if applicable.",
      );
    const count = one("#countRow").hidden ? 1 : Number(adults.value);
    if (!one("#countRow").hidden && (!/^\d+$/.test(adults.value) || count < 1))
      return no(adults, "Enter a whole number of adults, at least one.");
    if (!selected.co) {
      setLocation(co === "US" ? US : co);
      one("#where").textContent = co
        ? countries[co][0]
        : "No residence selected";
      one("#coverageNote").textContent = co
        ? "Your country is set for both tabs. Edit inputs to see the available comparisons."
        : "Choose a country for a national comparison.";
    }
    const base = wid[co || "US"][metricName()],
      usd = toUSD(n, selected.code),
      per = n / count,
      local =
        usd === null
          ? null
          : selected.code === wid[co || "US"].currency
            ? per
            : (usd * base.fx) / count;
    const line = (side, name) =>
      '<div class="worldLine"><span>' +
      name +
      "</span><b>" +
      (base[side] && local !== null
        ? bracket(local, base[side])
        : "Conversion unavailable") +
      "</b></div>";
    const any = local !== null && !!base.world;
    const wr = [];
    if (co && local !== null && base.country)
      wr.push({ k: "n", b: bracket(local, base.country), id: co });
    if (any) wr.push({ k: "w", b: bracket(local, base.world) });
    adultShare = wr.length ? { u: wealth ? "w" : "a", rows: wr } : null;
    one("#worldShare").hidden = !adultShare;
    publishWorld({ co, n, count, per, local, wr, any, line });
  };
  one("#scopeList").innerHTML =
    "<p><b>Countries and currencies</b><br>" +
    Object.values(countries)
      .map(([name, c]) => name + " (" + c + ")")
      .join(", ") +
    ".</p><p><b>Local income</b><br>U.S. states, the District of Columbia, Puerto Rico, counties, places and ZIP areas with usable Census data. City and county boundaries can overlap.</p><p><b>Net worth</b><br>U.S. family estimates are national. For other countries and worldwide comparisons we estimate net worth per adult.</p>";
  boot();
}
