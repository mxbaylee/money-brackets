import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

async function ready(page: Page) {
  await page.goto("./");
  await expect(page.locator("#home")).toBeVisible({ timeout: 20000 });
}
async function sample(page: Page, id: string) {
  await page.click("#examples");
  await page.click("[data-id=" + id + "]");
  await page.click("#moneyForm .go");
}
async function check(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(violations.map((v) => [v.id, v.nodes.map((n) => n.target)])).toEqual(
    [],
  );
}
test("local, world, preview and clean recipient", async ({ page, context }) => {
  const requests: string[] = [];
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("request", (r) => requests.push(r.url()));
  await ready(page);
  await check(page);
  const count = requests.length;
  await page.click(".answers button:nth-child(3)");
  await sample(page, "dayton");
  await expect(page.locator("#headline")).toContainText("Upper in Dayton");
  await expect(page.locator("#areas button")).toHaveCount(4);
  await expect(page.locator(".gap")).toContainText("2.3");
  await page.click("#reflect");
  await expect(page.locator("#lead")).toContainText("Friends");
  await page.click("#backResult");
  const historyLength = await page.evaluate(() => history.length);
  await expect(page.locator("#planet")).toBeVisible();
  await page.click("#world");
  await expect(page.locator("#gl-title")).toBeFocused();
  await expect(page.locator("#adultSlider")).toHaveValue("1");
  await page.locator("#adultSlider").press("ArrowRight");
  await expect(page.locator("#adults")).toHaveValue("2");
  await expect(page.locator("#splitPreview")).toHaveText(
    "$105,000 ÷ 2 = $52,500 per adult",
  );
  await check(page);
  await expect(page.locator("#planetTitle")).toContainText("Upper worldwide");
  expect(await page.evaluate(() => history.length)).toBe(historyLength);
  await expect(page.locator(".adultMap")).toContainText("4.51×");
  await page.locator("#worldResult button").first().click();
  await expect(page.locator(".adultMap")).toContainText("1.03×");
  await page.locator("#worldResult button").last().click();
  await expect(page.locator(".adultMap")).toContainText("4.51×");
  await expect(page.locator(".adultMap .activeBand")).toHaveText("Upper");
  await page.fill("#adults", "5");
  await expect(page.locator("#splitPreview")).toContainText(
    "$21,000 per adult",
  );
  await expect(page.locator("#headline")).toContainText("Upper in Dayton");
  await expect(page.locator("#worldResult button").last()).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.fill("#adults", "2");
  await page.click("#worldShare");
  await expect(page.locator("#quote")).not.toBeChecked();
  await page.selectOption("#set", "h");
  await page.selectOption("#geo", "16000US3921000");
  await expect(page.locator("#asFriend")).toHaveAttribute("href", /3921000$/);
  await page.selectOption("#set", "a");
  const link = await page.locator("#asFriend").getAttribute("href");
  expect(link).toMatch(/#\/c\/\d{4}\.\d+\/a\/nM.wU$/);
  await page.click("#quote");
  await expect(page.locator("#asFriend")).toHaveAttribute("href", link!);
  const dl = page.waitForEvent("download");
  await page.click("#saveCard");
  expect((await dl).suggestedFilename()).toBe("money-brackets.png");
  await page.click("#linkPreview summary");
  expect(
    await page.evaluate(() => [localStorage.length, sessionStorage.length]),
  ).toEqual([0, 0]);
  expect(new URL(page.url()).hash).toBe("#income");
  expect(requests.slice(count).filter((u) => /^https?:/.test(u))).toEqual([]);
  const opened = context.waitForEvent("page");
  await page.click("#asFriend");
  const friend = await opened;
  await expect(friend.locator("#shownCard")).toHaveText(
    (await page.locator("#linkCard").textContent()) || "",
    { timeout: 15000 },
  );
  await expect(friend.locator("#opened")).not.toContainText(
    /Dayton|105,000|52,500|2 adults|middle class/i,
  );
  await friend.reload();
  await friend.click("#opened .own");
  await expect(friend.locator("#amount")).toHaveValue("");
  await expect(friend.locator("#searchBox")).toHaveValue("");
  expect(errors).toEqual([]);
});
test("skip, switch tabs, negative wealth, help and reset", async ({ page }) => {
  await ready(page);
  await page.click("#skip");
  await sample(page, "seattle");
  await expect(page.locator("#echo")).toBeHidden();
  await expect(page.locator(".gap")).toContainText("14%");
  await page.click("#areas button:last-child");
  await expect(page.locator(".gap")).toContainText("86%");
  await page.click("[data-tab=wealth]");
  await expect(page.locator("#searchBox")).toHaveValue(/98103/);
  await expect(page.locator("#amount")).toHaveValue("");
  await page.fill("#amount", "-15000");
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(page.locator("#amount")).toBeFocused();
  await page.click("#moneyForm .go");
  await expect(page.locator("#headline")).toContainText("Lower");
  await page.click(".how");
  await page.click("#intro [data-guide=privacy]");
  await page.keyboard.press("Escape");
  await expect(page.locator(".how")).toBeFocused();
  await page.click("[data-tab=income]");
  await expect(page.locator("[value=household]")).toBeChecked();
  await expect(page.locator("#amount")).toHaveValue("150,000");
  await page.click("#entryPage [data-clear]");
  await page.click("#skip");
  await expect(page.locator("#amount")).toHaveValue("");
  await expect(page.locator("#searchBox")).toHaveValue("");
  await expect(page.locator("[value=individual]")).toBeChecked();
});
test("Mexico, residence, world and accessibility", async ({ page }) => {
  await ready(page);
  await page.click("#skip");
  await page.fill("#searchBox", "Mexico");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(page.locator("#currency")).toHaveValue("MXN");
  await page.click("[value=household]");
  await page.fill("#amount", "300000");
  await page.click("#moneyForm .go");
  await page.fill("#adults", "2");
  await expect(page.locator("#worldResult")).toContainText("Mexico");
  await expect(page.locator("#worldResult .barName b")).toHaveText([
    "MX$150,000",
    "MX$112,208.62",
    "MX$120,746.11",
  ]);
  await check(page);
  await page.click("#worldShare");
  await expect(page.locator("#allowQuote")).toBeHidden();
  await check(page);
});
test("ZIP spanning counties and uncertain bracket", async ({ page }) => {
  await ready(page);
  await page.click("#skip");
  await page.fill("#searchBox", "98004");
  await page.keyboard.press("Enter");
  await page.click("[value=household]");
  await page.fill("#amount", "365090");
  await page.click("#moneyForm .go");
  await expect(page.locator("#validation")).not.toBeEmpty();
  await page.selectOption("#areaPick", "skip");
  await page.click("#moneyForm .go");
  await expect(page.locator("#headline")).toContainText(
    "Near the upper cutoff",
  );
  await check(page);
  await page.click("#reveal [data-edit]");
  await page.fill("#searchBox", "42223");
  await page.keyboard.press("Enter");
  await expect(page.locator("#countyPick")).toBeVisible();
});
test("state ambiguity and Back preserve the financial drafts", async ({
  page,
}) => {
  await ready(page);
  await page.click("#skip");
  await page.fill("#searchBox", "CA");
  await expect(page.locator("#locations")).toContainText("Canada");
  await expect(page.locator("#locations")).toContainText("California");
  await page.keyboard.press("Enter");
  await expect(page.locator("#validation")).not.toBeEmpty();
  await page.click("#clearPlace");
  await page.keyboard.press("Escape");
  await sample(page, "dayton");
  await page.click("[data-tab=wealth]");
  await page.fill("#amount", "225000");
  await page.goBack();
  await expect(page.locator("#amount")).toHaveValue("105,000");
  await page.click("[data-tab=wealth]");
  await expect(page.locator("#amount")).toHaveValue(/225,?000/);
});

test("old editions keep original labels and unknown or ZIP-bearing links fail closed", async ({
  page,
}) => {
  await page.route("**/data/editions.json*", async (route) => {
    const response = await route.fetch();
    const catalog = await response.json();
    catalog.editions["2001.1"] = {
      ...catalog.editions[catalog.current],
      names: { "16000US3921000": "Historical name" },
      correctedBy: catalog.current,
    };
    await route.fulfill({ response, json: catalog });
  });
  await page.goto("./#/c/2026.3/i/lB.nU");
  await expect(page.locator("#shownCard")).toContainText("Middle or upper");
  await expect(page.locator("#sourceNote")).toContainText("B19325");
  await expect(page.locator("#sourceNote")).toContainText("middle 40%");
  await page.goto("./#/c/2001.1/h/lU.nM/16000US3921000");
  await expect(page.locator("#shownCard")).toContainText("Historical name");
  await expect(page.locator("#opened")).toContainText("Corrected in edition");
  for (const suffix of [
    "2001.1/h/lU/86000US98103",
    "2001.1/f/lU",
    "9999.1/a/nM.wU",
  ]) {
    await page.goto("./#/c/" + suffix);
    await expect(page.locator("#invalidInvite")).toBeVisible();
  }
});

test("98122 includes Seattle automatically, while 98065 offers an optional place", async ({
  page,
}) => {
  await ready(page);
  await page.click("#skip");
  await page.fill("#searchBox", "98122");
  await page.keyboard.press("Enter");
  await expect(page.locator("#overlap")).toBeHidden();
  await page.click("[value=household]");
  await page.fill("#amount", "105000");
  await page.click("#moneyForm .go");
  await expect(page.locator("#areas button")).toHaveCount(5);
  await expect(page.locator("#areas button").nth(1)).toContainText("Seattle");
  await page.click("#reveal [data-edit]");
  await page.fill("#searchBox", "98065");
  await page.keyboard.press("Enter");
  await expect(page.locator("#overlap select")).toHaveCount(0);
  const optional = page.getByRole("checkbox", { name: /Include Snoqualmie/ });
  await expect(optional).not.toBeChecked();
  await check(page);
  await page.click("#moneyForm .go");
  await expect(page.locator("#areas")).not.toContainText("Snoqualmie");
  await page.click("#reveal [data-edit]");
  await optional.check();
  await page.click("#moneyForm .go");
  await expect(page.locator("#areas")).toContainText("Snoqualmie");
});

test("income bars and family wealth map explain the same dollar amount privately", async ({
  page,
}) => {
  await ready(page);
  await page.click("#skip");
  await page.fill("#searchBox", "98122");
  await page.keyboard.press("Enter");
  await expect(page.locator("[value=individual]")).toBeChecked();
  await page.fill("#amount", "105000");
  await page.click("#moneyForm .go");
  await expect(page.locator("#headline")).toHaveText("Middle in 98122.");
  await expect(page.locator("#gapDetail")).toContainText("$37,921");
  await expect(page.locator("#headline")).toHaveAccessibleDescription(
    /Individual income.*105,000.*above.*1.57×/i,
  );
  await expect(page.locator("#areas button").first()).toContainText("$67,079");
  await expect(page.locator("#incomePosition")).toContainText(
    "$44,719 to $134,158",
  );
  await expect(page.locator("#comparison .incomeBands .activeBand")).toHaveText(
    "Middle",
  );
  await expect(page.locator(".national")).toContainText("Upper in the U.S.");
  await expect(page.locator("#areas button")).toHaveCount(5);
  await check(page);
  const us = page.locator("#areas button").last();
  await us.focus();
  await page.keyboard.press("Enter");
  await expect(us).toBeFocused();
  await expect(page.locator("#headline")).toHaveText("Upper in the U.S.");
  await expect(page.locator("#gapDetail")).toContainText("$63,779");
  await expect(page.locator("#incomePosition")).toContainText("2.55×");
  await page.click("#reflect");
  await expect(page.locator(".c-gap")).toContainText("$63,779");
  await page.click("#backResult");
  await page.click("[data-tab=wealth]");
  await expect(page.locator("#amount")).toHaveValue("");
  await page.fill("#amount", "105000");
  await page.click("#moneyForm .go");
  await expect(page.locator("#headline")).toContainText(
    "Middle bracket, below the median",
  );
  await expect(page.locator("#wealthSummary")).toContainText("38 in 100");
  await expect(page.locator("#comparison .rankFlag")).toContainText(
    "38th percentile",
  );
  await expect(page.locator("#comparison .activeBand")).toContainText("Middle");
  await expect(page.locator(".moneyRows")).toContainText("$216,100");
  await expect(page.locator(".moneyRows .dollarTrack")).toHaveCount(4);
  await expect(page.locator(".wealthChart .resultFoot")).toContainText(
    "$111,100 below",
  );
  await page.emulateMedia({ colorScheme: "dark" });
  await check(page);
  await page.click("#directShare");
  await expect(page.locator("#asFriend")).toHaveAttribute(
    "href",
    /#\/c\/\d{4}\.\d+\/f\/nM$/,
  );
  await page.keyboard.press("Escape");
  await page.click("#reveal [data-clear]");
  await expect(page.locator("#comparison")).toBeEmpty();
});
test("wealth handles the median, uncertain cutoffs and both tails at phone width", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await ready(page);
  await page.click("#skip");
  await page.click("[data-tab=wealth]");
  await page.fill("#searchBox", "98122");
  await page.keyboard.press("Enter");
  for (const [value, heading] of [
    ["216100", "at the median"],
    ["55200", "Lower or middle"],
    ["-250000", "Lower bracket"],
    ["99999999", "Upper bracket"],
  ]) {
    await page.fill("#amount", value);
    await page.click("#moneyForm .go");
    await expect(page.locator("#headline")).toContainText(heading);
    await expect(page.locator("#comparison .activeBand")).toHaveCount(
      value === "55200" ? 2 : 1,
    );
    expect(
      await page
        .locator("#comparison .comparison")
        .evaluate((e) => e.scrollWidth <= e.clientWidth + 1),
    ).toBe(true);
    await page.click("#reveal [data-edit]");
  }
});

test("world net worth shows adult medians and keeps edits private", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await ready(page);
  await page.click("#skip");
  await page.click("[data-tab=wealth]");
  await page.fill("#searchBox", "98122");
  await page.keyboard.press("Enter");
  await page.fill("#amount", "105000");
  await page.click("#moneyForm .go");
  await expect(page.locator("#headline em")).toHaveText("Middle");
  await page.click("#world");
  await page.setViewportSize({ width: 1080, height: 800 });
  const sliderX = (await page.locator("#adultSlider").boundingBox())?.x;
  await page.fill("#adults", "0");
  expect((await page.locator("#adultSlider").boundingBox())?.x).toBe(sliderX);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator("#adults")).toBeFocused();
  await expect(page.locator("#worldShare")).toBeHidden();
  await expect(page.locator("#worldResult")).toBeEmpty();
  await expect(page.locator("#globalError")).toContainText("whole number");
  await page.fill("#adults", "14");
  await page.locator("#adultSlider").press("ArrowLeft");
  await page.locator("#adultSlider").press("ArrowRight");
  await expect(page.locator("#adults")).toHaveValue("14");
  await page.fill("#adults", "2");
  await expect(page.locator("#adultSlider")).toHaveValue("2");
  await expect(page.locator("#adultSlider")).toHaveAttribute("max", "10");
  await expect(page.locator("#planetTitle em")).toHaveText(["Middle", "Upper"]);
  await expect(page.locator("#worldResult .barName b")).toHaveText([
    "$52,500",
    "$94,071",
    "$11,166.50",
  ]);
  await expect(page.locator("#worldResult")).toContainText("$41,571 below");
  await expect(page.locator("#worldResult")).toContainText("4.7× the median");
  await page.click("#worldResult summary");
  await expect(page.locator("#worldResult details")).toContainText(
    "$30,522.20",
  );
  await page.emulateMedia({ colorScheme: "dark" });
  await check(page);
  await page.click("#worldShare");
  await expect(page.locator("#asFriend")).toHaveAttribute(
    "href",
    /#\/c\/\d{4}\.\d+\/w\/nM.wU$/,
  );
  await page.keyboard.press("Escape");
  await page.fill("#allAmount", "-5000");
  await expect(page.locator("#worldResult")).toContainText("−$2,500");
  await expect(page.locator("#planetTitle em")).toHaveText(["Lower", "Lower"]);
  await page.click("#worldBack");
  await expect(page.locator("#headline")).toBeFocused();
  await expect(page.locator("#headline em")).toHaveText("Middle");
  await expect(page.locator("#allAmount")).toHaveValue("-5,000");
  await expect(page.locator("#sampleSum")).toContainText("$105,000");
  await page.click("#reveal [data-clear]");
  await expect(page.locator("#worldResult")).toBeEmpty();
  await expect(page.locator("#splitPreview")).toBeEmpty();
});

test("a near-cutoff result explains the margin, while high incomes clear it", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 850 });
  await ready(page);
  await page.click("#skip");
  await page.fill("#searchBox", "98122");
  await page.keyboard.press("Enter");
  await page.fill("#amount", "134000");
  await page.click("#moneyForm .go");
  await expect(page.locator("#headline")).toHaveText(
    "Near the upper cutoff in 98122.",
  );
  await expect(page.locator(".caution")).toContainText("$128,054 and $140,262");
  await expect(page.locator("#comparison .incomeMap")).toContainText(
    "Just under 2×",
  );
  await expect(page.locator(".incomeMap .striped")).toHaveCount(1);
  await page.click("#directShare");
  await expect(page.locator("#asFriend")).toHaveAttribute(
    "href",
    /#\/c\/\d{4}\.\d+\/i\/lB.nU$/,
  );
  await expect(page.locator("#linkCard")).toContainText(
    "Near the upper cutoff",
  );
  await page.keyboard.press("Escape");
  await page.click("#reveal [data-edit]");
  await page.fill("#amount", "500000");
  await page.click("#moneyForm .go");
  await expect(page.locator("#headline")).toHaveText("Upper in 98122.");
  await expect(page.locator("#comparison .incomeMap")).toContainText("7.45×");
  await expect(page.locator("#comparison .incomeMap")).toContainText(
    "beyond the right edge",
  );
  await check(page);
});

test("missing ZIP median uses the nearest available area and explains the fallback", async ({
  page,
}) => {
  await ready(page);
  await page.click("#skip");
  await page.fill("#searchBox", "01066");
  await page.keyboard.press("Enter");
  await page.fill("#amount", "105000");
  await page.click("#moneyForm .go");
  await expect(page.locator(".gap")).toContainText(
    "No usable median for 01066",
  );
  await expect(page.locator("#headline")).toContainText("Hampshire County");
  await expect(page.locator("#areas button").first()).toContainText(
    "Hampshire County",
  );
  await page.click("#reflect");
  await expect(page.locator("#thoughtLabel")).toContainText("Hampshire County");
});

test("no residence allows inline country selection and world-only wealth", async ({
  page,
}) => {
  await ready(page);
  await page.click("#skip");
  await page.selectOption("#currency", "USD");
  await page.fill("#amount", "105000");
  await page.click("#moneyForm .go");
  await expect(page.locator("#residence")).toBeVisible();
  await expect(page.locator("#worldShare")).toBeHidden();
  await page.selectOption("#residence", "MX");
  await expect(page.locator("#worldResult")).toContainText("Mexico");
  await page.selectOption("#residence", "");
  await expect(page.locator("#worldResult")).toBeEmpty();
  await page.click("[data-tab=wealth]");
  await page.selectOption("#currency", "USD");
  await page.fill("#amount", "105000");
  await page.click("#moneyForm .go");
  await expect(page.locator("#worldResult button")).toHaveCount(1);
  await expect(page.locator("#worldResult")).toContainText("World median");
  await expect(page.locator("#worldShare")).toBeVisible();
  await page.fill("#allAmount", "");
  await expect(page.locator("#worldShare")).toBeHidden();
  await expect(page.locator("#worldResult")).toBeEmpty();
});

test("each metric remembers only its own split until original inputs change or the visit resets", async ({
  page,
}) => {
  await ready(page);
  await page.click("#skip");
  await sample(page, "dayton");
  await page.fill("#adults", "2");
  await page.fill("#allAmount", "120000");
  await expect(page.locator("#splitStatus")).toContainText("$60,000 per adult");
  await page.click("#reveal [data-edit]");
  await page.click("#moneyForm .go");
  await expect(page.locator("#splitPreview")).toContainText(
    "$60,000 per adult",
  );
  await page.click("[data-tab=wealth]");
  await page.fill("#amount", "105000");
  await page.click("#moneyForm .go");
  await expect(page.locator("#adults")).toHaveValue("1");
  await page.fill("#adults", "3");
  await page.click("[data-tab=income]");
  await page.click("#moneyForm .go");
  await expect(page.locator("#splitPreview")).toContainText(
    "$60,000 per adult",
  );
  await page.goBack();
  await page.fill("#amount", "90000");
  await page.click("#moneyForm .go");
  await expect(page.locator("#splitPreview")).toContainText(
    "$90,000 per adult",
  );
  await page.fill("#adults", "4");
  await page.click("#reveal [data-clear]");
  await expect(page.locator("#splitStatus")).toBeEmpty();
  await page.click("#skip");
  await sample(page, "dayton");
  await expect(page.locator("#adults")).toHaveValue("1");
});
