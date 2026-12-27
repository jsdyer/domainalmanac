"""Build the no-JavaScript edition and the child sitemap from published statistics."""

from collections import defaultdict
from decimal import Decimal, ROUND_HALF_UP
from html import escape
from urllib.parse import urlencode, quote
from xml.etree import ElementTree as ET

BASE = "https://coolcode.ca/domainalmanac/"
ORDER = ("1w", "1m", "3m", "1y", "2y", "3y", "5y", "all", "all_retail", "all_wholesale")


def usd(value):
    return "${:,.2f}".format(value).removesuffix(".00")


def adjusted_price(stats):
    """No-script comparison, using the same totals as withoutHighest in model.mjs."""
    n, total, top = (stats[k] for k in ("sale_count", "price_sum", "price_max"))
    if n < 2 or total <= 0 or top < 0 or top > total or top*n + 0.01 < total:
        return "—"
    average = (Decimal(str(total)) - Decimal(str(top))) / (n - 1)
    display = average.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    return "$" + f"{display:,.2f}".rstrip("0").rstrip(".")


def stat_cells(stats, highest_count=None, *, preview=False):
    count = stats["sale_count"]
    measure = f"{count:,}"
    adjusted = f"<td>{adjusted_price(stats)}</td>" if preview else ""
    if highest_count:
        width = round(100 * count / highest_count, 1)
        measure = f'<span class="count-value" style="--share:{width}%">{count:,}</span>'
    return (
        f"<td>{measure}</td><td>{usd(stats['price_sum'])}</td>"
        f"<td>{usd(stats['price_avg']) if count else '—'}</td>{adjusted}<td>{usd(stats['price_max']) if count else '—'}</td>"
    )


def frame(route, title, summary, body):
    root = "../../" if route else "../"
    url = BASE + "records/" + route
    module = '' if route else f'<script type="module" src="{root}directory.mjs?v=1"></script>'
    return f'''<!doctype html>
<html lang="en-CA"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="description" content="{escape(summary, quote=True)}">
<title>{escape(title)} · Domain Market Almanac</title>
<link rel="canonical" href="{url}"><meta property="og:url" content="{url}">
<meta property="og:type" content="website"><meta property="og:title" content="{escape(title, quote=True)}">
<meta property="og:description" content="{escape(summary, quote=True)}">
<meta name="theme-color" content="#0d1931"><meta name="referrer" content="no-referrer">
<link rel="icon" href="{root}favicon.svg?v=2"><link rel="stylesheet" href="{root}style.css">
<link rel="stylesheet" href="{root}folio.css?v=1"><link rel="stylesheet" href="{root}records.css?v=1">
<script defer src="/assets/tool-metrics.js" referrerpolicy="no-referrer"></script>{module}</head>
<body class="profile records" data-tool="domainalmanac" data-no-coolcode-discovery>
<a class="record-skip" href="#main">Skip to figures</a>
<header class="mast"><nav>
<a href="{root}">Domain Market Almanac</a>
<div><a href="{root}">Compare</a><a href="{root}records/">Directory</a><a href="{root}registrar-fees/">Registrar fees</a></div>
</nav></header>
<main id="main">{body}</main>
<footer>Reported sales statistics courtesy of <a href="https://namebio.com/">NameBio</a>.
<a href="{root}#sources">Methods and sources</a> · <a href="https://coolcode.ca/">CoolCode.ca</a></footer>
</body></html>'''


def directory_controls():
    return """
<section class="directory-search" id="directory" aria-label="Filter extensions" hidden>
  <div id="dir-fields">
    <label>Extension<input type="search" id="dir-filter" placeholder="Try .ca or .co.uk" autocomplete="off" autocapitalize="none" spellcheck="false"></label>
    <label>Time window<select id="dir-period"></select></label>
    <label>Minimum sales<input id="dir-min" type="number" inputmode="numeric" min="0" placeholder="Any"></label>
    <label>Min. average USD<input id="dir-price" type="number" inputmode="decimal" min="0" step="0.01" placeholder="Any"></label>
    <label>Sort by<select id="dir-sort">
      <option value="sale_count">Most sales</option>
      <option value="price_sum">Highest total</option>
      <option value="price_avg">Highest average</option>
      <option value="price_max">Highest sale</option>
      <option value="extension">Extension A–Z</option>
    </select></label>
  </div>
  <div class="dir-options">
    <p role="status" id="dir-total"></p>
    <a id="dir-link">Link to this view</a>
    <button type="button" id="dir-reset">Reset filters</button>
  </div>
  <div class="dir-compare">
    <div id="dir-picks" role="group" aria-label="Selected extensions"></div>
    <span role="status" id="dir-limit"></span>
    <a id="dir-go" class="record-action" hidden>Compare</a>
  </div>
  <div id="dir-table" role="table" aria-label="Reported sales by extension in US dollars">
    <div id="dir-head" class="dir-row" role="row">
      <span role="columnheader">Extension</span><span role="columnheader">Sales</span>
      <span role="columnheader">Total USD</span><span role="columnheader">Average USD</span>
      <span role="columnheader">Highest USD</span><span role="columnheader">Compare</span>
    </div>
    <div role="rowgroup" id="dir-rows"></div>
  </div>
  <p id="dir-empty" hidden>No extensions match these filters. Try fewer letters or a lower minimum.</p>
  <button type="button" id="dir-more" hidden>Show more</button>
  <p class="small">Zero sales means no transactions reported for that window. An em dash marks an unavailable price. One sale can set the entire average. Increase the minimum sales to look at larger samples.</p>
  <p class="small">Filtering runs in this browser. The view link includes your filters and picks. Opening it uses the latest figures.</p>
</section>
<p class="small" id="dir-error" hidden>Interactive filters could not load. Use the alphabetical directory below.</p>"""


def record_heading(record, date, query):
    name = escape(record["extension"])
    year = record["periods"]["1y"]
    n = year["sale_count"]
    def price(key):
        return usd(year[key]) if n else "—"

    picks = escape(urlencode({"pick": record["extension"][1:]}), quote=True)
    return f'''<div class="record-heading">
    <p>NameBio · Checked {escape(date)}</p>
    <h1>{name} domain sales</h1>
    <div class="record-menu">
      <a class="record-action" href="../../?{escape(query, quote=True)}">Compare {name} with another extension</a>
      <a href="../?{picks}">Pick from the directory</a>
    </div>
    </div>
    <section class="record-year" aria-labelledby="year-title">
      <h2 id="year-title">Past year <span>Reported sales · USD</span></h2>
      <dl>
        <div><dt>Sales</dt><dd>{n:,}</dd></div>
        <div><dt>Total</dt><dd>{usd(year["price_sum"])}</dd></div>
        <div><dt>Average</dt><dd>{price("price_avg")}</dd></div>
        <div><dt>Highest</dt><dd>{price("price_max")}</dd></div>
      </dl>
    </section>'''


def describe(record):
    ext = record["extension"]
    annual = record["periods"]["1y"]
    n = annual["sale_count"]
    if n == 0:
        all_time = record["periods"]["all"]["sale_count"]
        return f"NameBio shows {all_time:,} recorded {ext} sales all-time and zero in the past year."
    unit = "sale" if n == 1 else "sales"
    return f"NameBio reports {n:,} {ext} {unit} totaling US{usd(annual['price_sum'])} in the past year."


def largest_sale(periods):
    key = "1y" if periods["1y"]["sale_count"] else "all"
    stats = periods[key]
    count, total, high = (stats[k] for k in ("sale_count", "price_sum", "price_max"))
    if not count or total <= 0 or not 0 <= high <= total:
        return ""
    window = "past year" if key == "1y" else "full reporting history"
    share = 100 * high / total
    other = count - 1
    if other:
        detail = (f'Across all {count:,} reported sales the mean was US{usd(stats["price_avg"])}. '
                  f'Removing one sale at the highest price leaves {other:,} '
                  f'{"sale" if other == 1 else "sales"} averaging US{usd((total-high)/other)}.')
    else:
        detail = "Only one sale was reported in this window, so it sets the average."
    return (f'<section class="largest-sale"><h2>How much did the biggest sale account for?</h2>'
            f'<p>In the {window}, one US{usd(high)} sale accounted for <strong>{share:.1f}%</strong> '
            f'of the reported dollar total.</p><div class="sale-share" aria-hidden="true">'
            f'<span style="width:{share:.5f}%"></span></div><p>{detail}</p>'
            f'<p class="small">This calculation uses the <a href="#period-{key}">reported totals below</a>. '
            'The comparison cannot tell you the median or value a particular name.</p></section>')


def write_records(stage, edition, shared):
    rows = edition["records"]
    dest = stage / "records"
    dest.mkdir()
    windows = edition["definitions"]
    date = edition["checked_at"]
    ordered = sorted(rows, key=lambda r: (r["periods"]["all"]["sale_count"], r["extension"]))
    directory = defaultdict(list)
    urls = [BASE + "records/", BASE + "registrar-fees/", BASE + "tldtimeline/"]
    # The nested sitemap also remains available at its original relative path.
    sales = BASE + "domainsales/"
    profiles = [node.text for node in ET.parse(stage / "domainsales/sitemap.xml").findall(".//{*}loc")]
    if not profiles or any(not url.startswith(sales + "records/") for url in profiles):
        raise ValueError("Invalid sales archive sitemap")
    urls.extend([sales, *profiles])
    for i, r in enumerate(ordered):
        ext = r["extension"]
        name = escape(ext)
        route = r["slug"] + "/"
        title = ext + " reported domain sales and prices"
        annual = r["periods"]["1y"]
        summary = describe(r)
        if annual["sale_count"]:
            summary += f' The average was US{usd(annual["price_avg"])} and the highest sale was US{usd(annual["price_max"])}.'
        summary += f" Checked {date}."
        nearby = ordered[max(0, i - 1) : i] + ordered[i + 1 : i + 2]
        others = "".join(
            f'<li><a href="../{o["slug"]}/"><b>{escape(o["extension"])}</b> · {o["periods"]["all"]["sale_count"]:,} all-time sales ↗</a></li>'
            for o in nearby
        )
        query = urlencode(
            {
                "tld": ext[1:],
                "compare": nearby[0]["extension"][1:] if nearby else "",
                "also": "",
                "period": "1y",
            }
        )
        period_rows = "".join(
            f'<tr id="period-{p}"><th scope="row">{escape(windows[p])}</th>{stat_cells(r["periods"][p])}</tr>'
            for p in ORDER
        )
        history = ""
        right = "com" if ext == ".ca" else "ca"
        if ext[1:] in shared and right in shared:
            params = escape(urlencode({"left": ext[1:], "right": right}))
            history = (f'<p><a href="../../tldtimeline/#{params}">'
                       f'Trace the registry history of {name} and .{right}</a></p>')
        fees = (
            f'<p>What does a registrar pay to renew a {name}? '
            f'<a href="../../registrar-fees/?extension={ext[1:]}">Compare registry and ICANN fees</a>.</p>'
            if ext in (".com", ".net") else ""
        )
        body = f'''{record_heading(r, date, query)}
<section class="record-windows"><h2>Reported sales by time window</h2>
<div class="table-wrap" tabindex="0" aria-label="{name} sales breakdown">
<table><thead><tr><th scope="col">Window</th><th scope="col">Sales</th><th scope="col">Total USD</th><th scope="col">Average USD</th><th scope="col">Highest USD</th></tr></thead><tbody>{period_rows}</tbody></table>
</div>
<p class="small">Rolling windows overlap. An em dash means the window had zero recorded sales. The retail and wholesale categories are published only for the all-time period.</p></section>
<div class="record-notes">{largest_sale(r["periods"])}
<section class="record-nearby"><h2>Similar sample sizes</h2>
<p>These are the nearest extensions to {name} by all-time sales count.</p><ul>{others}</ul>
<p><a href="../../domainsales/?extensions={quote(ext, safe='')}&amp;period=1y#extensions">Compare {name} with the saved Domain Sales edition</a></p>
{history}{fees}</section></div>
<section class="record-source"><h2>Source and scope</h2>
<p>These figures come from NameBio’s public TLDStats and cover reported aftermarket transactions. The dataset supplies counts and USD aggregates. It does not identify which names sold in a particular window. Individual asking prices and registration fees are separate measures.</p>
<p><a href="{escape(edition["source_url"], quote=True)}">Read NameBio’s definitions</a> · <a href="{escape(edition["download_url"], quote=True)}">Open the publisher’s extension data</a></p></section>'''
        path = dest / r["slug"]
        path.mkdir()
        (path / "index.html").write_text(frame(route, title, summary, body), encoding="utf-8")
        urls.append(BASE + "records/" + route)
        letter = ext[1].upper() if ext[1].isascii() and ext[1].isalpha() else "Other"
        directory[letter].append(r)
    sections = []
    for group, items in sorted(directory.items()):
        links = "".join(
            f'<li><a href="{r["slug"]}/">{escape(r["extension"])}</a> · {r["periods"]["all"]["sale_count"]:,} sales</li>'
            for r in sorted(items, key=lambda r: r["extension"])
        )
        sections.append(
            f'<section id="group-{group}"><h2>{group}</h2><ul class="extension-list">{links}</ul></section>'
        )
    jumps = " ".join(f'<a href="#group-{letter}">{letter}</a>' for letter in sorted(directory))
    summary = f"Explore {len(rows):,} domain extensions with at least one sale reported to NameBio. Each profile includes rolling windows and all-time retail and wholesale statistics."
    body = (
        f'''<div class="record-heading"><p>NameBio · Checked {escape(date)} · USD</p>
        <h1>Domain extension directory</h1>
        <p>Browse {len(rows):,} extensions with reported sales.</p></div>
        {directory_controls()}
        <details id="alphabet" open><summary>All extensions A–Z</summary>
        <p>Counts in the alphabetical directory include all recorded sales.</p>
        <nav class="subnav" aria-label="Jump to letter">{jumps}</nav>'''
        + "".join(sections)
        + '</details>'
    )
    (dest / "index.html").write_text(
        frame("", "Reported domain sales by extension", summary, body), encoding="utf-8"
    )
    sitemap = ET.Element("urlset", xmlns="http://www.sitemaps.org/schemas/sitemap/0.9")
    for url in sorted(urls):
        ET.SubElement(ET.SubElement(sitemap, "url"), "loc").text = url
    ET.ElementTree(sitemap).write(stage / "sitemap.xml", encoding="utf-8", xml_declaration=True)
