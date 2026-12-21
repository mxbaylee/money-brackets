import { mountResults, mountWorld } from "./Results.tsx";
import { difference, usd } from "./comparisons.ts";
import { mountOverlap } from "./Overlap.tsx";
import { createIndex, normalize, DAYTON, SEATTLE, US } from "./places.ts";
import {
  estimate,
  surveyMedian,
  incomeCuts,
  incomeLabel,
  worldCuts,
  worldBracket,
  familyBracket,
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
    '[data-guide], #coverage, #preview, #directShare, #worldShare, #world, #thoughtWorld, input[type="radio"]',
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
  const renderWorld = mountWorld(one("#worldResult"));
  const renderResult = mountResults(one("#comparison"), scf, (i) => {
    place = i;
  });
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
      if (
        step === "thought" &&
        one("#thoughtLabel").textContent &&
        selected &&
        (selected.rows.length || selected.bracket)
      ) {
        show(step);
        return;
      }
      if (step === "reveal" && selected) {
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
        opened: "Shared brackets",
        invalidInvite: "Challenge unavailable",
        home: "Compare",
        entryPage: "Your numbers",
        reveal: "Results",
        thought: "Reflection",
        pick: "Sample round",
        browsePage: "Explore",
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
        ? "Your own income. U.S. comparisons include people aged 15+ with income."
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
    const previous = drafts[metricName()];
    const keepSplit =
      previous &&
      previous.unit === unit() &&
      previous.currency === currency.value &&
      parseValue(previous.raw) === parseValue(cash.value);
    drafts[metricName()] = {
      split: keepSplit ? previous.split : undefined,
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
    all("[name=unit]").forEach(
      (el) => (el.checked = (d.unit || "individual") === el.value),
    );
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
    renderResult(null);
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
    one("#splitPreview").textContent = "";
    clearPlanet();
    res.replaceChildren();
    for (const key of [
      "echo",
      "sampleSum",
      "totalHint",
      "response",
      "expected",
      "thoughtLabel",
      "coverageNote",
      "rangeData",
      "basis",
      "totalLabel",
      "locations",
    ])
      one("#" + key).replaceChildren();
    all(".recipient strong,.c-gap strong,.c-gap p,.c-gap small").forEach((el) =>
      el.replaceChildren(),
    );
    one("#echo").hidden = true;
    scenario(0);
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
          setLocation(area, area === DAYTON ? { county: "05000US39113" } : {});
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
  function browsePlace() {
    clearError();
    if (!resolve()) return;
    const k = chosen,
      co = countryFor(k),
      u = unit();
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
        "</h2><p>U.S. Census · ACS 2020–2024 · 2024 USD. The middle bracket runs from two-thirds to twice each area’s median. Amounts are rounded for display.</p>";
      copy += order()
        .map((key, i) => {
          const pair = surveyMedian(acs, key, u);
          const desc =
            areaName(key) +
            (u === "individual" ? " · People aged 15+ with income" : "");
          if (!pair)
            return (
              "<p>" + desc + " · No usable median. See a wider area below.</p>"
            );
          const [m, margin] = pair;
          const [lo, hi] = incomeCuts(m);
          return `<details ${i === 0 ? "open" : ""}><summary>${desc} · Median ${usd(m)}</summary><p>Median margin of error · ±${usd(margin)}<br>Middle bracket · about ${usd(lo)} to ${usd(hi)}</p></details>`;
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
            worldCuts(off, side, wealth)
              .map((t) => money(t, code))
              .join(" and ") +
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
    selected.domestic = co === "US" && total !== null;
    if (selected.domestic && !wealth) {
      selected.missing = [];
      for (const key of order()) {
        const row = estimate(acs, key, total, unit());
        if (row) selected.rows.push({ key, name: areaName(key), ...row });
        else selected.missing.push(areaName(key));
      }
    } else if (selected.domestic) selected.bracket = familyBracket(scf, total);
    display();
  };
  function display() {
    const x = selected;
    renderResult(x.domestic ? x : null);
    one("#domestic").hidden = !x.domestic;
    one("#limited").hidden = x.domestic;
    one("#worldBack").hidden = !x.domestic;
    one("#otherExample").hidden = x.domestic;
    one("#gl-title").textContent = x.domestic
      ? "Around the world"
      : "Your share per adult";
    one("#distance").textContent = x.domestic
      ? "This split only changes the per-adult comparison. Your " +
        (wealth ? "family net worth" : x.u + " income") +
        " above stays the same."
      : "We divide the shared total equally among adults aged 20+.";
    if (!x.domestic) updateCoverage(x.co);
    one("#echo").hidden = !identity;
    one("#echo").textContent = identity
      ? "You chose “" +
        identity +
        "” for yourself. The comparison below measures " +
        (wealth ? "wealth." : "income.")
      : "";
    one("#sampleSum").textContent =
      unitName(x.u) +
      " · " +
      money(x.input, x.code) +
      (wealth ? "" : " per year before tax") +
      " · " +
      localYear() +
      " " +
      x.code;
    if (x.domestic) {
      one("#source").textContent = wealth
        ? "Federal Reserve · SCF 2025"
        : "U.S. Census · ACS 2020–2024";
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
          : "Income uses two-thirds to twice the median. Margins of error reflect survey sampling.");
    }
    initWorld();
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
      ? {
          name: "United States",
          key: US,
          median: scf.pooled[1],
          b: x.bracket,
        }
      : x.rows[place];
    const area = r.key === US ? "the U.S." : r.name,
      gap = difference(x.total, r.median, r.margin);
    one("#thoughtLabel").textContent =
      unitName(x.u) + " · " + area + " · " + localYear() + " USD";
    one("#thinkTitle").innerHTML = wealth
      ? "What can money <em>buy today?</em>"
      : "Who do you <em>compare with?</em>";
    one("#lead").textContent = wealth
      ? "Net worth adds up assets and subtracts debt. It can tell a different story from available cash."
      : "Friends and coworkers can shape what feels normal. Rent, debt and care costs can change what an income buys.";
    one(".c-gap strong").textContent = gap.headline;
    one(".c-gap p").textContent = gap.detail;
    one(".c-gap small").textContent =
      "Compare " +
      money(x.total) +
      " with " +
      usd(r.median) +
      ". " +
      (wealth
        ? "Some assets can be hard to spend."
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
  function usesMedian(ed, u) {
    return (
      "iha".includes(u) && catalog.editions[ed].method === "income-median-v1"
    );
  }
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
            (usesMedian(ed, u) ? incomeLabel(b) : b) +
            "</strong></div>",
        )
        .join("") +
      (uncertain
        ? '<div class="miniNote">' +
          (usesMedian(ed, u)
            ? "The survey margin spans a bracket cutoff. "
            : "") +
          "Either neighboring bracket is possible.</div>"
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
    renderPost(
      usesMedian(card.ed, card.u)
        ? {
            ...card,
            rows: card.rows.map((r) => ({ ...r, b: incomeLabel(r.b) })),
          }
        : card,
    );
    one("#linkCard").innerHTML = ticket(card);
    const exact = card.rows.some((r) => !reliable(r.b));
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
          (usesMedian(ed, u) ? incomeLabel(b) : b) +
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
        (usesMedian(ed, u)
          ? u === "i"
            ? "B19326, people aged 15+ with income."
            : "B19013, households."
          : u === "i"
            ? "B19325, people aged 15+."
            : "B19001, households.")
      : u === "f"
        ? year + " · Federal Reserve SCF, families."
        : year +
          " · World Inequality Database, modeled estimates for adults aged 20+.";
    one("#sourceNote").innerHTML =
      "<p>" +
      (usesMedian(ed, u)
        ? "Middle income ranges from two-thirds to twice each group’s median."
        : "Brackets cover the lower 30%, middle 40% and upper 30%.") +
      " These estimates cannot determine social class. Anyone can edit a shared result.</p><p>Data covers " +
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
    slider = one("#adultSlider"),
    allAmount = one("#allAmount");
  function adultCount() {
    return /^\d{1,4}$/.test(adults.value) ? Number(adults.value) : 0;
  }
  let announcement;
  function scheduleSplitSummary() {
    clearTimeout(announcement);
    announcement = setTimeout(() => {
      one("#splitStatus").textContent =
        one("#globalError").textContent ||
        [
          one("#splitPreview").textContent,
          one("#planetTitle").textContent || one("#worldPrompt").textContent,
        ].join(". ");
    }, 450);
  }
  function updateSplit(event) {
    clearError();
    const count = adultCount(),
      total = parseValue(allAmount.value);
    if (event) scheduleSplitSummary();
    drafts[metricName()].split = {
      count: adults.value,
      amount: allAmount.value,
    };
    if (!event || event.target === adults) slider.max = Math.max(10, count);
    slider.value = count || 1;
    slider.setAttribute(
      "aria-valuetext",
      count === 1
        ? "1 adult"
        : count
          ? count + " adults"
          : "Enter an adult count",
    );
    one("#totalHint").textContent =
      count > 1
        ? selected.u === "individual"
          ? "Use the combined income of everyone counted above."
          : "Include only the amounts shared by these adults."
        : count
          ? "This assumes one adult. Use only your own amount."
          : "Include only the amounts shared by these adults.";
    one("#splitPreview").textContent =
      count && total !== null
        ? money(total, selected.code) +
          " ÷ " +
          count +
          " = " +
          money(total / count, selected.code) +
          " per adult"
        : "";

    const co = res.value;
    if (!count || total === null || (!co && !wealth)) {
      renderWorld(null);
      one("#planetTitle").replaceChildren();
      one("#worldBasis").replaceChildren();
      one("#worldNotes").replaceChildren();
      one("#worldDetails").hidden = true;
      one("#worldShare").hidden = true;
      adultShare = null;
      const field = !count ? adults : total === null ? allAmount : null;
      if (field) {
        field.setAttribute("aria-invalid", "true");
        field.setAttribute("aria-errormessage", "globalError");
        one("#globalError").textContent = !count
          ? "Enter a whole number of adults, at least one."
          : "Enter a shared total, such as 45,000. Zero and negative amounts are valid.";
      }
      one("#worldPrompt").hidden = false;
      one("#worldPrompt").textContent =
        !co && !wealth
          ? "Choose a country to compare income."
          : "Your per-adult comparison will appear here when the amount and adult count are valid.";
      return;
    }
    one("#worldPrompt").hidden = true;
    one("#worldDetails").hidden = false;
    const residence = wid[co || "US"],
      base = residence[metricName()],
      per = total / count,
      rate =
        selected.code === residence.currency
          ? 1
          : base.fx / sourceFX(selected.code),
      local = Number.isFinite(rate) && rate > 0 ? per * rate : null;
    const wr = [];
    if (co && local !== null && base.country)
      wr.push({
        k: "n",
        b: worldBracket(local, base, "country", wealth),
        id: co,
      });
    if (local !== null && base.world)
      wr.push({ k: "w", b: worldBracket(local, base, "world", wealth) });
    adultShare = wr.length ? { u: wealth ? "w" : "a", rows: wr } : null;
    one("#worldShare").hidden = !adultShare;

    publishWorld({ co, per, local, wr, base, rate });
  }
  slider.oninput = (event) => {
    adults.value = slider.value;
    updateSplit(event);
  };
  adults.oninput = allAmount.oninput = updateSplit;
  allAmount.onblur = () => formatAmount(allAmount);
  one("#globalForm").onsubmit = (e) => e.preventDefault();
  function updateCoverage(co) {
    one("#coverageNote").textContent =
      co === "US"
        ? "Edit inputs to include U.S. survey results."
        : co
          ? "For " +
            countries[co][0] +
            ", we can compare adults nationally and worldwide. Local data is unavailable."
          : wealth
            ? "Add a country for a national comparison, or compare worldwide only."
            : "We use your country of residence to adjust income for purchasing power.";
  }
  res.onchange = (event) => {
    if (!selected.co) {
      setLocation(res.value === "US" ? US : res.value);
      updateCoverage(res.value);
    }
    updateSplit(event);
  };
  function initWorld() {
    one("#globalForm").reset();
    slider.max = 10;
    res.replaceChildren(
      new Option(wealth ? "World only" : "Select a country", ""),
      ...Object.entries(countries).map(([id, [name]]) => new Option(name, id)),
    );
    res.value = selected.co || "";
    one("#worldResidence").hidden = !!selected.co;
    one("#totalLabel").textContent =
      (wealth ? "Combined net worth" : "Combined annual income before tax") +
      " · " +
      localYear() +
      " " +
      selected.code;
    const split = drafts[metricName()].split;
    adults.value = split?.count ?? "1";
    allAmount.value = split?.amount ?? String(selected.input);
    formatAmount(allAmount);
    updateSplit();
  }
  function clearPlanet() {
    clearTimeout(announcement);
    one("#splitStatus").replaceChildren();
    renderWorld(null);
    slider.max = 10;
    slider.removeAttribute("aria-valuetext");
    one("#worldDetails").open = false;
    for (const id of [
      "planetTitle",
      "distance",
      "worldBasis",
      "worldNotes",
      "globalError",
    ])
      one("#" + id).replaceChildren();
  }
  function jumpToWorld() {
    one("#gl-title").focus({ preventScroll: true });
    one("#planet").scrollIntoView({ block: "start" });
  }
  one("#world").onclick = jumpToWorld;
  one("#worldBack").onclick = () => {
    one("#headline").focus({ preventScroll: true });
    window.scrollTo(0, 0);
  };
  one("#thoughtWorld").onclick = () => {
    show("reveal");
    jumpToWorld();
  };
  function publishWorld({ co, per, local, wr, base, rate }) {
    const x = selected;
    const name = co ? countries[co][0] : "";
    const country = wr.find((r) => r.k === "n"),
      globe = wr.find((r) => r.k === "w");
    const part = (b, where) => "<span><em>" + b + "</em> " + where + ".</span>";
    one("#planetTitle").innerHTML =
      (country
        ? part(
            country.b,
            "in " + (co === "US" ? "the U.S" : co === "GB" ? "the U.K" : name),
          ) + " "
        : "") + (globe ? part(globe.b, "worldwide") : "") ||
      "No supported comparison";
    renderWorld({
      base,
      rate,
      per,
      country: name,
      code: x.code,
      rows: wr,
      wealth,
    });
    one("#worldBasis").textContent = wealth
      ? "World wealth uses market exchange rates. " +
        (country && base.countryQuality === 0
          ? "Both estimates rely heavily on modeling."
          : "The worldwide estimate relies heavily on modeling.")
      : "The world income comparison adjusts for local purchasing power.";
    one("#worldNotes").textContent =
      (co && local !== null && x.code !== countries[co][1]
        ? "Your share is about " +
          money(local, countries[co][1]) +
          " in local currency. "
        : "") +
      (wealth
        ? ""
        : "WID also counts benefits such as the rental value of a home you own. ") +
      "WID data quality · " +
      (country ? name + " " + base.countryQuality + " · " : "") +
      "World " +
      base.worldQuality +
      ". " +
      (base.worldQuality === 0 || (country && base.countryQuality === 0)
        ? "Grade 0 wealth is modeled from income inequality with limited direct evidence."
        : "See the source for limitations.");
  }
  one("#scopeList").innerHTML =
    "<p><b>Countries and currencies</b><br>" +
    Object.values(countries)
      .map(([name, c]) => name + " (" + c + ")")
      .join(", ") +
    ".</p><p><b>Local income</b><br>U.S. states, the District of Columbia, Puerto Rico, counties, places and ZIP areas with usable Census data. City and county boundaries can overlap.</p><p><b>Net worth</b><br>U.S. family estimates are national. For other countries and worldwide comparisons we estimate net worth per adult.</p>";
  boot();
}
