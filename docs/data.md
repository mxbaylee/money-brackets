# Data release guide

Edition 2026.4 changes how income is classified. U.S. comparisons use published medians and their 90% margins of error. Worldwide comparisons use the country and world income medians per adult. Wealth retains the 30th and 70th percentile boundaries. The publication date, survey period and last source check are tracked separately.

Income cards from editions 2026.1 through 2026.3 retain their original 30/40/30 labels. Those editions used B19325 for people aged 15+ including people with no income, B19001 for households and WID percentile thresholds for per-adult comparisons. The [2026.3 archive](https://github.com/mxbaylee/money-brackets/tree/data-2026.3) includes the previous builder and uncertainty calculation.

The wealth builder stores weighted quantiles at 0.5%, 1.5%, through 99.5%. Counting thresholds strictly below the submitted amount approximates the percentage of families with less net worth, rounded to a whole point. Retain repeated thresholds so families tied with the visitor stay out of that count. The bracket uses the separate estimates for the 30th and 70th percentiles before rounding. The rank stays on the visitor’s device.

Edition 2026.2 added a flag for ZIP areas whose entire land area is in one matching place. The browser includes that place automatically. For a single partial match, the visitor can opt in. Edition 2026.1 links keep the original results. Edition 2026.2 kept the same income and wealth thresholds.

## Definitions and coverage

| Builder | Observation and source | Treatment |
| --- | --- | --- |
| acs.py | [2020–2024 ACS five-year summary files](https://www.census.gov/programs-surveys/acs/data/summary-file.2024.html) | B19013 household medians and B19326 individual medians for people aged 15+ with income. Both use the first estimate and margin pair. All in 2024 U.S. dollars. |
| geo.py | [Census relationships](https://www.census.gov/geographies/reference-files/2020/geo/relationship-files.html) and ACS geography | Positive land overlap with 2020 ZIP Code Tabulation Areas. The 2024 geography file supplies current place and county relationships. |
| scf.py | [2025 Survey of Consumer Finances summary extract](https://www.federalreserve.gov/econres/scfindex.htm) | U.S. family net worth, weighted by WGT. Each family has five versions with different imputations. |
| wid.py | [WID bulk release](https://wid.world/bulk_download/) of December 18, 2026 | 2024 pretax income and 2025 personal net wealth for equal-split adults aged 20+. Uses 49 selected countries, 39 currencies and separate world series. |

The geographic index contains 52 states or equivalents including the District of Columbia and Puerto Rico, 3,222 counties or equivalents, 32,330 places and 33,772 ZIP areas. With the U.S. total, there are 69,377 income rows. A row does not guarantee usable estimates for both units. The U.S. total excludes Puerto Rico. A postal ZIP may have no corresponding Census area.

### Income

Middle income includes amounts from two-thirds through twice the median of the selected group. Compare before rounding. The multipliers follow [Pew Research Center](https://www.pewresearch.org/2024/05/31/middle-class-methodology/). Pew adjusts for household size and, in metropolitan comparisons, local prices. Money Brackets applies these multipliers directly to each group’s own median. [The OECD](https://www.oecd.org/en/publications/2019/05/under-pressure-the-squeezed-middle-class_f3fa7167/full-report/component-5.html) also uses 200% as its upper boundary, with a 75% lower boundary. These are conventions for describing income.

For an ACS median M and its [90% margin of error](https://www.census.gov/help/topics/faq.do-i-need-to-consider-the-margins-of-error-when-comparing-acs-estimates.html) E, classify at M, M − E and M + E. If the endpoints disagree, show the affected cutoff range, the central estimate and the possible brackets. When both boundaries are crossed, mark all three possible. These checks describe sensitivity to survey sampling. Census special values, negative margins and nonpositive lower endpoints are unusable. Keep the geography and show the nearest available comparison instead. Of 33,772 ZIP areas, 31,679 have individual medians and 30,414 have household medians.

For WID income use the same multipliers on the median after the existing conversions. WID supplies modeled estimates without ACS sampling margins. Preserve the source quality notes.

### Wealth and per-adult data

For SCF the pooled weighted median summarizes all five imputations. The minimum and maximum cutoffs across the five separate estimates define the ambiguous regions. This sensitivity check does not include the full survey sampling error. The family comparison is national only.

WID uses the tptinc992j median and thweal992j percentile thresholds. Compare household resources divided equally among adults with the residence country and world on the same basis. The income concept can include noncash components. Translate worldwide income using purchasing power and adjust prices to 2024. Use market rates for wealth and currency conversions. Compare before rounding. At an exact threshold allow both adjacent labels. Follow the [definitions](https://wid.world/codes-dictionary/) and [data quality guide](https://wid.world/data-quality/). In this edition the world and 47 national wealth estimates have grade zero, with substantial modeling and limited direct evidence. The worldwide distribution is WID’s published world series, independent of which countries are offered in the picker.

## Rebuild

Use Python 3.12, curl and a clean checkout. Run each builder from the repository root. Downloads can exceed half a gigabyte. The ACS builder retains its cache locally. For an independent check, use a fresh cache directory.

```sh
python3 scripts/acs.py --cache .cache/verification
python3 scripts/geo.py
python3 scripts/scf.py
python3 scripts/wid.py
python3 -m unittest discover -s scripts
npm ci
npm run build
npm test
npx playwright install chromium
npm run test:e2e
```

The output is under `public/data/`. Each Git tag preserves the accepted derived tables even if a publisher revises a historical file. Rebuilding from current upstream files may produce different results. Never commit raw survey files.

## Monthly review

[Monthly data](https://github.com/mxbaylee/money-brackets/actions/workflows/monthly.yml) runs on the third at 09:17 UTC. Manual runs default to a dry run. Enable the checkbox to write check dates, manage alerts and propose data changes. Only the main branch can run the job.

- The monitor reads each listing and validates fresh downloads independently. Check dates advance for verified sources on a passing build. Unchanged tables retain their edition and publication date.
- A valid changed table goes to a review branch. The job tests the candidate, reports differences and opens a single pull request. Review it within 30 days. If an older review is obsolete, close it and rerun with updates enabled.
- A new Census or SCF vintage, a new WID price basis, a changed pinned checksum, a schema change or missing coverage requires deliberate review. Inspect the relevant listing and the first failing builder in the run log. Verify the release and definitions before changing a checksum, year, field mapping, country list or expected row count. Check the geography and income tables together. Refresh examples, dates, units, baselines in monitor.py and regression tests as needed.
- Failures open or update an assigned GitHub issue. A healthy run closes it. Staleness limits are 15 months for ACS, 18 months for WID, 42 months for SCF and 11 years for decennial geography. Alerts use release timing, independent of check dates. A site warning appears after 40 days without a successful source check.
- If the schedule goes quiet, verify that Actions and the workflow are enabled. Review recent activity and permissions, then run a manual check. A monitor outside this repository should check by the fifth for missing or unsuccessful runs. GitHub [can disable scheduled workflows in inactive public repositories](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/disable-and-enable-workflows).

## Publish or correct an edition

Before merging, verify the proposed publication date and edition number in editions.json. A manual revision adds a new YYYY.revision entry and changes current. Preserve previous entries. If a place is renamed or retired, add its previous display label to the old edition’s names map keyed by the shareable ID. For corrections, point the affected edition’s correctedBy field to the replacement. Check the archive and current views separately.

The Pages workflow rejects edits to published tables under an existing edition number and checks for missing archive tags. On a successful deployment it creates the new data tag. Preserve older tags. A copied link encodes the original bracket and edition, so the recipient can see exactly which release was used.
