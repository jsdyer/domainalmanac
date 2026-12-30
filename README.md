# Domain Market Almanac

<!-- coolcode:guide -->
Which city name averaged more in domain sales? Toronto led at the start of a name in the December 6, 2026 NameBio sample. Choose **Show endings** to see Vancouver take the lead on just four sales. Remove each word’s top sale or try two words of your own. The city names describe the domains. Buyers could live anywhere.

Try .com against .ca over the past year. Set aside one top sale in each extension to see whether the highest average changes. Choose **Compare with** to match these extensions and the same time window across two dates. Under **Retail keywords**, enter “cloud” and choose a position to test the effect of the largest sale on the average.

Compare the past year for .ca, .games and .lol, then switch from sales counts to average or highest prices. Open any bar to see the corresponding period highlighted in the extension record. Read the number of reported transactions beside the dollar average. A single sale can move a small sample considerably.

Choose **TLD Timeline** to compare the registry dates of .ca and .com, then follow the sales link to compare their all-time reported sales totals. Open **Retired endings** to see the 3,031 days between delegation of .shaw and IANA’s revocation report.
<!-- /coolcode:guide -->

[Open the comparison](https://coolcode.ca/domainalmanac/) · [Browse extension records](https://coolcode.ca/domainalmanac/records/)

Try the [past year's average prices for .com, .ai and .io](https://coolcode.ca/domainalmanac/?tld=com&compare=ai&also=io&period=1y&measure=price_avg#board). Changing the measure also updates the market leaders for the entire edition. The average price list requires ten reported sales in that window to keep a single transaction from leading it. Other rankings require at least one. The directory and direct comparisons still show smaller samples. Copy the comparison link or download the selected rows as CSV with the date and figures after removing one high sale.

Search the [directory](https://coolcode.ca/domainalmanac/records/) by suffix, set a minimum count or average and pick up to three extensions, even across different searches. The directory link includes the search, filters and picks. Open a profile to see its complete table. The alphabetical list and all profiles also work without JavaScript.

## Comparing words in domain names

[Start with Toronto and Vancouver](https://coolcode.ca/domainalmanac/?first=Toronto&second=Vancouver&place=start#word-prices). The first chart uses reported retail sales of US$100 or more across extensions from the separately dated keyword snapshot. The ellipsis marks other text in the domain before its extension. The two groups can overlap. A missing group means the saved file has no such record. A dash after removing the only sale leaves no average. Both bars scale from zero to the larger displayed mean. The calculation uses the sum divided by the count. Removing the highest subtracts one maximum and one sale, even in a tie.

**Show endings** moves the final-word figures into the main chart. **Show starts** brings the initial words back. The smaller comparison always shows the other position, or starts if the chart is set to whole names or the middle. Both update when you change the pair or remove each word’s top sale. Each position has its own sample. A heading names the larger average only when both groups have prices and their averages differ at cent precision.

Edit `wordPairs` in `config/market.json` to offer more choices, for example `["Cloud","Home"]`. Use two distinct alphanumeric keywords from the saved edition. Both opening words must have a start record. Rebuild as below and check the opening bars, links and updated values before publishing. The initial rows and all preset figures are embedded in the HTML. For other words the browser fetches only the matching first-character files. Typing or submitting a word pair does not add it to the URL. Following a chart or detail link puts those words in the address.

## Sensitivity to the largest sale

Choose **Average USD** for the average after removing one highest sale under each bar. The percentage compares that amount with the mean of all sales using unrounded totals. The bars still show the original reported averages. **Sales at a glance** puts both amounts side by side for any measure, including the default selection without JavaScript. A dash means that no adjusted average is available. Open **Remove the highest sale** and expand **Check the math** for the exact amounts.

[Open the two-extension comparison](https://coolcode.ca/domainalmanac/?tld=com&compare=ca&also=&period=1y&measure=price_avg#outlier). Each row subtracts the published high once from the reported USD total and divides by one fewer sale. Rankings use averages rounded to cents among extensions with at least two valid sales. A single transaction leaves no comparison. A tie at the high removes exactly one. The source supplies aggregates and cannot identify which transaction was removed. The extension and keyword captures use NameBio and retain their individual retrieval dates.

## Retail keywords and saved editions

[Search the retail edition](https://coolcode.ca/domainalmanac/#retail) · [Compare the saved and daily files](https://coolcode.ca/domainalmanac/domainsales/?extensions=.ca,.com&period=1y&paired=1#extensions) · [Try the Linux whole-name example](https://coolcode.ca/domainalmanac/domainsales/?keyword=linux&position=exact#retail)

The retail panel and the saved Domain Sales page share one lookup module and a dated archive of NameBio retail sales of US$100 or more. A lookup requests a static file by first character. The input stays in the browser until someone opens a linked result. That address includes the word, its position, the selected extensions and the comparison period. Retail counts cover all extensions in the saved sample. The extension controls above the panel only affect the comparison carried into the saved page.

The full [Domain Sales edition](merged/domainsales/README.md) was imported from [the preserved source](https://github.com/jsdyer/domainsales/tree/3afac0928ffde23eae54927fc6502c2e30df9653). Its independent date, data files, keyword profiles, links and tool ID remain available under `/domainalmanac/domainsales/`. The hub routes earlier `/domainsales/` links to this location. The same `extensions`, `period`, `keyword` and `position` parameters and anchors still work. Adding `paired=1` asks the comparison to fetch the latest local Almanac edition on load. The retail panel on the main page uses no additional pageview counter.

## TLD Timeline

[Compare the registry dates of .ca and .com](https://coolcode.ca/domainalmanac/tldtimeline/#left=ca&right=com) or [follow the retirement of .shaw](https://coolcode.ca/domainalmanac/tldtimeline/#view=retired&ending=shaw&edition=2026-12-24). The timeline compares like events only. A WHOIS creation date, ICANN delegation, and the first registration under an ending can differ. The 2026-12-24 edition contains 1,590 IANA records. Its source date stays independent of the market refresh.

The sales chart links the first two selected extensions with exact DNS labels in the latest timeline. Compound suffixes like .co.uk have no separate root entry. Each matching extension profile also links to its history. The timeline links back to the all-time sales of the selected endings present in the market capture. A missing match says nothing about the value or availability of a name.

The [timeline application and datasets](merged/tldtimeline/README.md) came from [the original source](https://github.com/jsdyer/tldtimeline/tree/af96ce62fc737d5d4760d0c57d1f98e2ca2059cf). The parent Pages build owns the section at `/domainalmanac/tldtimeline/`. Old `/tldtimeline/` links redirect there with their original parameters, fragments and file paths. The page retains one `tldtimeline` counter so the dashboard can roll up visits under Domain Market Almanac and keep its section history.

## What is measured

The app reads the public [NameBio TLDStats documentation](https://api.namebio.com/docs/) and takes one daily copy of the [publisher’s complete aggregate CSV](https://api.namebio.com/tldstats-download). Each extension with at least one all-time recorded transaction receives a static profile. The CSV includes compound suffixes as well as top-level domains. The December 22, 2026 edition split .bot across two rows because of a trailing space. NameBio corrected the export on December 29. The December 30 download contains one .bot row. Older downloads still reproduce the same comparison when their reporting periods are split. The importer normalises the spelling, keeps each populated window once and rejects overlapping populated windows. Amounts and totals are in USD. All-time retail and wholesale have separate source categories. The rolling windows combine reported sales and overlap one another. Private, unreported transactions are outside the sample. A zero count is meaningful, but a price average or highest price from zero sales is undefined. Prices charged for registration or renewal and unsold asking prices are different measures.

The comparison accepts any published extension, including IDNs. Its query parameters are `tld`, `compare`, `also`, `period` and `measure`. The chart scales all selected extensions from zero to their largest value for the chosen measure and period. Each profile includes a complete window table, source links and links to neighbouring extensions by all-time sample size. The site also links to a separate documented transaction, the $30 million cash sale of Voice.com detailed in [MicroStrategy’s SEC filing](https://www.sec.gov/Archives/edgar/data/1050446/000156459019026999/R19.htm), and to [CIRA’s Canadian registry report](https://www.cira.ca/en/resources/documents/about/fiscal-year-26-annual-report-to-members/). Registry portfolio counts describe registrations under management. They do not give a count of aftermarket transactions.

## Source and refresh

NameBio permits incorporation of its free aggregate endpoints into products with linked attribution. NameBio calculates its TLD statistics hourly at half past the hour and limits complete CSV downloads to one per hour. CoolCode schedules one download daily at 07:47 UTC and records the UTC capture date and SHA-256. No registration or paid API key is needed. Individual NameBio transactions, comparables, and daily-sale APIs are outside this edition. This app links to NameBio's own download for spreadsheet access. Source terms are in its [API documentation](https://api.namebio.com/docs/).

The offline build reads the last validated `data/market.json`. An unsuccessful download, malformed column, conflicting extension statistics, or unexpectedly small capture stops the scheduled workflow before any replacement or new deployment. The previous published site remains available. Git retains past committed editions. The browser reads a local snapshot after the page loads, and selections remain in the URL for sharing. Opening an explicitly linked external source visits its publisher.

## Expand or customize

To add a timeline edition follow the [section import steps](merged/tldtimeline/README.md#expand-or-customize) from `merged/tldtimeline/`. Preserve existing files and append the reviewed date to its settings. Return to the repository root and run the test and build commands below. The parent runners include timeline model, importer, builder and browser checks. The parent build regenerates the links from both datasets and the sitemap. No new scheduled workflow is needed.

For the saved edition, use the [manual import and verification procedure](merged/domainsales/README.md#expand-or-customize) from `merged/domainsales/`. Keep the old snapshot in Git before any replacement. The daily collector only updates `data/market.json`. Run the commands below at repository root to validate and publish all sections together. Skip the collector when changing the interface. The main sitemap includes every saved keyword profile.

Edit `config/market.json` to set `defaults` and `period`. Add up to three published suffixes per group in `examples`. Set the positive integer `leaderRows` for the number of leaders, `averageMinimum` for their minimum sample when sorting by average price, and `directoryPageSize` for each batch of search results. In `web/registrar-fees/settings.mjs`, add a whole-number volume from 1 to 100,000,000. Visitors can also enter a custom volume, compare .com with .net at the same volume and save the fee breakdown locally. For interface changes use the saved edition, skip the collector command, run the checks and build below, then run `python tests/browser_smoke.py` before publishing to main.

The [registrar fee calculator](https://coolcode.ca/domainalmanac/registrar-fees/) compares dated Verisign wholesale schedules and an ICANN FY27 budget assumption. It runs locally and does not send the inputs. Keep these examples independent of the daily aftermarket feed. Before the March 2027 .net change and each July ICANN budget rollover, check the linked filings, accreditation guidance and budget. Preserve previous periods in `web/registrar-fees/model.mjs`, add the matching option, explanation and review date in `index.html`, then update examples and tests. Only advance the review reminder in `.github/workflows/refresh.yml` after checking the sources. Its separate job flags an overdue review without blocking resale updates. Run the build and tests below plus `python tests/browser_smoke.py` before publishing.

```sh
python collectors/namebio.py
python -m unittest discover -s tests -v
node --test tests/*.test.mjs
(cd merged/domainsales && node --test tests/*.test.mjs && python -m unittest discover -s tests -v)
python scripts/build.py
python tests/browser_smoke.py
python merged/domainsales/tests/browser_smoke.py
python -m http.server 8000 --directory dist
```

For an already downloaded authentic CSV, use `python collectors/namebio.py --csv FILE --as-of YYYY-MM-DD` with its actual capture date. The output path defaults to `data/market.json`. To change entry presets, edit `config/market.json`; every extension available in the capture remains selectable. The build workflow validates source, runs Chromium on the project subpath and preserves a deployable artifact. Successful main builds in the domainalmanac repository deploy the tested artifact to https://coolcode.ca/domainalmanac/ through GitHub Pages. PRs build and test locally retained data. The weekly schedule guard monitors only the two identified workflows and preserves manual disabling.

Each extension profile shows the share of reported dollars accounted for by one highest-priced sale. Where other sales exist, it also calculates their mean from the remaining dollar total and count. Profiles with no trailing-year sale use the explicitly labelled all-time sample.
