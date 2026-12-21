# Money Brackets

[Compare your income and net worth](https://mxbaylee.github.io/money-brackets/)

Would the same amount put you in different brackets at home and around the world? Pick how you see yourself, or skip the question and use the calculator. The question is optional and never affects a calculation.

Each tab has one results page. Start close to home, then adjust the shared total and number of adults to see how your share compares nationally and worldwide. Changes in the worldwide section leave the original chart alone.

Money Brackets runs in your browser. It uses Census income medians for U.S. areas, Federal Reserve family wealth estimates, and country and world estimates from the World Inequality Database. Middle income ranges from two-thirds to twice each comparison group’s median. Wealth brackets cover the bottom 30%, middle 40% and top 30%. These choices describe financial position. They cannot determine social class or affordability. [See the methodology](docs/data.md).

## Privacy

The calculator downloads the same public tables for everyone. It sends no amounts, guesses, searches or adult counts to a calculation service. GitHub Pages serves the static files. A copied result can reveal a range. A named place, a result at a cutoff or information already known to the recipient can reveal considerably more. Only add your class description to the image if you want it public.

## Development

Use Node 24 or later, Python 3.12 and curl. The published tables are checked in. Running the site requires no API keys or data downloads from publishers.

```sh
npm ci
npm run dev
npm test
python3 -m unittest discover -s scripts
npm run build
npx playwright install chromium
npm run test:e2e
```

The development and preview path is `/money-brackets/`. See [the product design](docs/product.md), [technical design](docs/technical.md) and [data release guide](docs/data.md). Please use fictional inputs in public issues. Never include personal financial information.

## Sources

- [U.S. Census Bureau, ACS five-year summary files](https://www.census.gov/programs-surveys/acs/data/summary-file.2024.html) and [geographic relationships](https://www.census.gov/geographies/reference-files/2020/geo/relationship-files.html)
- [Federal Reserve Board, Survey of Consumer Finances](https://www.federalreserve.gov/econres/scfindex.htm)
- [World Inequality Database](https://wid.world/) and its [income and wealth comparator](https://wid.world/income-comparator/), which inspired the world view
- [OECD, Does Inequality Matter?](https://www.oecd.org/en/publications/does-inequality-matter_3023ed40-en/full-report/component-6.html), on perceived position in the income distribution

Derived comparisons are by Money Brackets. Original data remain subject to their publishers’ terms. No endorsement is implied.
