# TLD Timeline

This section is maintained and published in [Domain Market Almanac](../../README.md#tld-timeline). Run the section commands below from `merged/tldtimeline/`. Only the parent build connects the historical records to the current market capture. The sales link uses known top-level labels only. An address typed into the search field stays on your device.

[Compare .quebec and .xyz](https://coolcode.ca/domainalmanac/tldtimeline/#left=quebec&right=xyz&month=2014-04) · [What happened to .shaw?](https://coolcode.ca/domainalmanac/tldtimeline/#view=retired&ending=shaw&edition=2026-12-24) · [Data](web/data/2026-12-24.json) · [Edition configuration](config/edition.json)

<!-- coolcode:guide -->
Compare .quebec and .xyz, delegated 56 days apart. Then open Retired endings and pick .shaw. Of the 340 endings delegated in 2016, 77 had retired by December 24, 2026. Try .rogers or .fido to see two that stayed active.
<!-- /coolcode:guide -->

## Reading the timeline

Each top-level domain has several possible dates. The comparison uses ICANN’s delegation date where both names appear in its 2012 expansion list. Otherwise it uses IANA WHOIS creation dates if both are available. There is no day count between unlike events. The early view includes 311 active TLDs with creation dates through 2012, excluding any retired names. The expansion replay totals recorded delegations, including domains that later retired. Counts for a past month describe that month’s additions, with retirement status from the chosen edition. They do not measure registrations or the total size of the root zone at that time.

The December 24, 2026 edition includes 1,590 active or retired records, 1,235 ICANN delegation dates, 338 WHOIS creation dates and 1,639 change reports. All 1,435 active records match the IANA root file. Of 155 retired records, 134 are on the ICANN list. The edition retains historical test domains. Reserved and eligible entries are excluded. It has 23 entries without a comparable creation or delegation date.

## Which endings retired?

Pick a delegation year, switch between retired and active endings, then choose any member of the group. Each bar represents one year’s ICANN delegations. Its striped share is the percentage marked retired in the selected IANA edition. The 21 retired labels outside the ICANN list still appear in the full directory. Later groups have had less time to retire, and 2021 and 2022 each have only one entry.

ICANN delegated .shaw on March 22, 2016. IANA published its [revocation report](https://www.iana.org/reports/tld-transfer/20240709-shaw) on July 9, 2024, 3,031 days later. This concerns the top-level ending .shaw. A name like shaw.ca belongs to .ca. Use the shortcuts below the chart to compare the shortest and longest intervals in this edition, [.orientexpress](https://coolcode.ca/domainalmanac/tldtimeline/#view=retired&ending=orientexpress&edition=2026-12-24) at 293 days and [.goo](https://coolcode.ca/domainalmanac/tldtimeline/#view=retired&ending=goo&edition=2026-12-24) at 3,993 days.

The interval requires a retired record with an ICANN delegation date and exactly one IANA revocation report on or after that date. The report date may differ from the day of removal. These dates alone establish neither a website’s lifespan nor a reason for retirement. Use **See 77 retired** with .shaw selected to open the corresponding directory. The CSV contains the full selection across all result pages, including edition, revocation report date, days between the two records and IANA record link. Missing intervals stay blank.

## Data and limits

- [IANA Root Zone Database](https://www.iana.org/domains/root/db) and [root file](https://data.iana.org/TLD/tlds-alpha-by-domain.txt) give the edition’s registry status, category, DNS spelling and script. IANA registration status alone does not imply availability or public access.
- [ICANN Delegated Strings](https://newgtlds.icann.org/en/program-status/delegated-strings) covers the 2012 application round only. ICANN cautions that this page is updated intermittently. The importer normalizes two nonstandard separators in internationalized A-labels. There are months with zero recorded delegations. The replay runs from the earliest listed month to the last.
- [IANA WHOIS](https://www.iana.org/whois) provides a separate creation field for active names outside that ICANN list and a small selection of other examples. In this edition .web and .merck had no creation field. A creation date is not proof that registrations opened that day. Multiple early records use January 1. No contact information is saved.
- [IANA reports](https://www.iana.org/reports) provide dates for notices about delegations, revocations, transfers and redelegations. We retain the visible index dates, including cases where a date embedded in a URL differs. This selection requires an individual TLD in the modern report path and a matching name in its title. It excludes a collective transfer and older URL patterns. Additional selected reports, RFCs and announcements are linked in each record’s history.
- The directory can export its entire filtered set as UTF-8 CSV. The JSON row layout is ASCII label, Unicode label, category, status, script, WHOIS creation date or null, ICANN delegation date or null, and IANA report triples of date, event and relative path. Original sources are linked from the application.
- Search and comparison stay local. Address parsing uses the last DNS label only. No network request goes to an address entered by a visitor. A comparison link contains only the selected public labels, month, edition and view.

## Expand or customize

The app and tests build offline. Change example pairs in config/edition.json before a new import. Edit web/data/settings.json to add dated source notes or change the initial month and page size. To feature another ending, append its lowercase ASCII DNS label without a dot to `spotlights`, for example `"quebec"`. The first available label opens by default. Each edition supplies its own years, counts and menus. Earlier data remain selectable. A link can include left, right (DNS labels without dots), month (YYYY-MM) or year (YYYY), edition (YYYY-MM-DD), and view (wave or compare). Use `#view=retired&ending=shaw` to open an ending in the latest edition. The link next to the chart title includes the exact edition.

For a fresh edition set the date to the actual capture date, then use a new cache outside the repository. Use Python 3.11 or later, curl and Node 22 or later. The command below stores only the public source tables and short date pairs. It pauses between WHOIS checks, stops on network errors and resumes in the same cache. Check any changed coverage totals or missing dates against the source documents before updating expected values in the config. Never replace the prior edition. The importer validates all inputs before writing the new file.

```sh
python3 scripts/import_tlds.py /tmp/tld-new-edition
python3 scripts/import_tlds.py /tmp/tld-new-edition --offline
```

Append the new date to the editions array in web/data/settings.json. Update documentation and test cases as needed. Install tests/browser-requirements.txt and Playwright Chromium for the browser checks.

```sh
node --test tests/*.test.mjs
python3 -m unittest discover -s tests -v
python3 scripts/build.py
python3 tests/browser_smoke.py
python3 -m http.server -d dist 8000
```

Check both comparison modes, non-Latin labels, mobile, the empty-month control, the retirement chart and its filtered CSV before committing reviewed changes to main. Keep the generated dist directory, browser screenshots and raw source caches out of Git. Return to the [parent project](../../README.md#expand-or-customize) and run its tests and build before publishing. Pages deploys all sections from the main branch of Domain Market Almanac. Follow the [catalogue lifecycle](https://github.com/jsdyer/jsdyer.github.io/blob/main/docs/tool-lifecycle.md) and import the parent guide with `python3 scripts/sync_guides.py --tool domainalmanac`, followed by `python3 scripts/sync_readme.py`. Check the live section, original links, catalogue, search, visual gallery, datasets and old-web guide. This historical edition uses no recurring job.
