# Technical design

Money Brackets is a static GitHub Pages project under `/money-brackets/`. All matching, classification and image generation happen in the browser. Visitors never need a publisher account or API key.

## Client

- Vite builds the HTML, CSS, SVG art and scripts. TypeScript handles search, geographic relationships, data loading and bracket calculations. React manages optional area choices and the result charts. The rest of the flow uses DOM events and native dialogs.
- The browser requests the same public tables before the form becomes interactive. Production builds gzip the two largest tables as binary files. Browsers without streaming decompression load JSON. Data failures show a retry action.
- The location is shared in memory. Drafts remain separate by metric. Browser navigation carries the view and metric. Financial input, number of adults and self-description stay out of URLs, browser storage and requests. The host still receives ordinary static file requests. Browser extensions, history, screenshots, downloads and the clipboard are outside this guarantee.
- Place matches come from the local search index. An exact ZIP area can overlap several places or counties. Only compatible, confirmed areas appear. Each ACS row holds household and individual pairs of median and margin, or null for an unavailable unit. The results name missing areas and start with the first usable row.
- The local and per-adult charts share one history entry. Edits to the worldwide section update only the per-adult chart and its sharing options. For the world comparison, the shared total is divided by the adult count. We classify the unrounded amount in the residence currency. The chart converts the national and worldwide medians and thresholds back into the currency entered, using the same rate. With no residence, only worldwide wealth is available.
- System appearance and reduced motion use CSS media queries. Screen text conveys the result independently of the illustrations. Native controls, labeled radio groups, a keyboard combobox and focus restoration support navigation.

## Sharing contract

A link such as [this example](https://mxbaylee.github.io/money-brackets/#/c/2026.1/a/nM.wU) carries the edition, unit and ordered comparison rows in the fragment. Pages receives the same document request for every result. Fragments are readable by recipients and any software handling the full URL.

| Field | Values |
| --- | --- |
| Unit | h household income, i individual income, f family wealth, a income per adult, w wealth per adult |
| Geography | l local, n national, w worldwide |
| Label | L lower, M middle, U upper, A lower or middle, B middle or upper, X insufficient detail |
| Optional final component | One explicitly selected country, state, county or place. ZIP areas are excluded. |

For income in editions with method `income-median-v1`, A and B indicate proximity to the lower and upper cutoffs respectively, and X indicates uncertainty across both. Archived 30/40/30 editions retain the original wording. The decoder accepts a limited grammar, valid unit and geography combinations and known identifiers. The page treats every card as self-reported. Anyone can edit it. Place and bracket together can narrow the range substantially. The preview shows the exact rows before copying. The PNG is generated separately on a canvas. Platforms that fetch a link without executing JavaScript see the generic invitation image. Attach the PNG to post a personalized reveal.

## Delivery and maintenance

Run the commands in the [README](../README.md) from the repository root. The Pages workflow builds with Node 24 and Python 3.12, runs both unit suites and exercises the production build in Chromium, Firefox and WebKit with Playwright and axe. Pull requests run the checks. A passing main build publishes the Pages artifact. Keep the base path, canonical URL, social metadata and repository links in sync if moving the project.

The [release guide](data.md) describes the monthly workflow. Data changes require review and receive an edition. Check timestamps can change independently. Archived cards use stored labels rather than rerunning calculations with new thresholds.

Automated coverage includes the local and world journeys, overlapping areas, uncertainty, ambiguous codes, privacy of requests and storage, sharing, browser history and accessibility checks. Manual review should include phones, actual assistive technology and a social platform preview.
