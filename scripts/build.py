"""Build the captured market edition without network requests."""

from html import escape
import json
from pathlib import Path
import re
import shutil
import tempfile
import subprocess
import sys
from records import stat_cells, write_records
from search_metadata import add_search_metadata
from words import word_panel

ROOT = Path(__file__).resolve().parents[1]


def highlights(records, checked):
    cards = []
    def link(names, window, metric, title, text):
        href = (f'?tld={names[0]}&compare={names[1]}&also={names[2]}'
                f'&period={window}&measure={metric}#board')
        cards.append(f'<a href="{escape(href)}"><strong>{escape(title)} →</strong>{escape(text)}</a>')

    def stats(ext, window):
        return records.get(ext, {}).get("periods", {}).get(window, {})

    ai, org = stats(".ai", "1y"), stats(".org", "1y")
    if all(stats(ext, "1y").get("sale_count") for ext in (".ai", ".org", ".net")):
        link(("ai", "org", "net"), "1y", "price_sum", "Which ending brought in more money?",
             f'Past year · .ai had {ai["sale_count"]:,} sales worth ${ai["price_sum"]:,}. '
             f'.org had {org["sale_count"]:,} worth ${org["price_sum"]:,}. Switch between Sales and Total USD.')
    com = stats(".com", "1y")
    if com.get("price_sum") and all(x in records for x in (".ai", ".io")):
        share = 100 * com["price_max"] / com["price_sum"]
        link(("com", "ai", "io"), "1y", "price_max", "How much can one sale move the total?",
             f'Past year · The highest reported .com sale was ${com["price_max"]:,}. '
             f'That one price accounts for {share:.1f}% of the reported .com total.')
    ca = stats(".ca", "all")
    if ca.get("sale_count") and all(x in records for x in (".de", ".co.uk")):
        link(("ca", "de", "co.uk"), "all", "price_max", "How high has .ca gone?",
             f'All years · NameBio lists {ca["sale_count"]:,} .ca sales. The highest was ${ca["price_max"]:,}. '
             'Compare the Canadian, German and UK records.')
    if not cards:
        return ""
    return (f'<section class="highlights" id="highlights"><h2>Sales worth a closer look</h2>'
            f'<p>NameBio figures checked {escape(checked)}. All amounts are US dollars. Private sales can be missing.</p>'
            f'<div class="highlight-grid">{"".join(cards)}</div>'
            '<p>The extension totals do not identify the buyer, seller or domain. A high sale can pull the average up.</p></section>')


def build_timeline(root, stage, records):
    timeline = root / "merged/tldtimeline"
    subprocess.run([sys.executable, "scripts/build.py"], cwd=timeline, check=True)
    site = stage / "tldtimeline"
    shutil.copytree(timeline / "dist", site)
    settings = json.loads((site / "data/settings.json").read_text())
    latest = settings["editions"][-1]
    history = json.loads((site / "data" / f"{latest}.json").read_text())
    # A compound market suffix like .co.uk has no separate IANA root date.
    market = {ext[1:] for ext in records if ext.startswith(".") and "." not in ext[1:]}
    shared = market.intersection(row[0] for row in history["rows"])
    index = site / "index.html"
    page = index.read_text()
    if not shared or page.count('data-market=""') != 1:
        raise ValueError("Cannot link extension sales to the registry timeline")
    names = escape(" ".join(sorted(market)))
    index.write_text(page.replace('data-market=""', f'data-market="{names}"'))
    return shared


def build(root=ROOT):
    edition = json.loads((root / "data/market.json").read_text(encoding="utf-8"))
    defaults = json.loads((root / "config/market.json").read_text())
    tool = json.loads((root / "tool.json").read_text())
    rows = edition["records"]
    records = {r["extension"]: r for r in rows}
    if (
        len(records) != len(rows)
        or len({r["slug"] for r in rows}) != len(rows)
        or not all(re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", r["slug"]) for r in rows)
    ):
        raise ValueError("Invalid or duplicate extension route")
    period = defaults["period"]
    if (
        len(defaults["defaults"]) != 3
        or set(defaults["defaults"]) - set(records)
        or period not in edition["definitions"]
    ):
        raise ValueError("Default comparison does not exist in this capture")
    edition["presets"] = defaults
    output = root / "dist"
    source = root / "web"
    if output.is_symlink() or source.is_symlink() or any(p.is_symlink() for p in source.rglob("*")):
        raise ValueError("Unsafe symlink in website paths")
    with tempfile.TemporaryDirectory(dir=root) as temp:
        stage = Path(temp) / "site"
        shutil.copytree(source, stage)
        (stage / "data").mkdir()
        (stage / "data/market.json").write_text(
            json.dumps(edition, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8"
        )
        (stage / "data/status.json").write_text(
            json.dumps({"checked_at": edition["checked_at"], "extensions": len(rows)}) + "\n"
        )
        # Build the fixed keyword edition separately. Never let a failed
        # validation on either side replace a complete deployment.
        sales = root / "merged/domainsales"
        subprocess.run([sys.executable, "scripts/build.py"], cwd=sales, check=True)
        shutil.copytree(sales / "dist", stage / "domainsales")
        saved = json.loads((stage / "domainsales/data/index.json").read_text())
        shared = build_timeline(root, stage, records)
        write_records(stage, edition, shared)
        default_rows = []
        highest = max(records[e]["periods"][period]["sale_count"] for e in defaults["defaults"])
        for ext in defaults["defaults"]:
            r = records[ext]
            default_rows.append(
                f'<tr><th scope="row"><a href="./records/{r["slug"]}/">{escape(ext)}</a></th>{stat_cells(r["periods"][period], highest, preview=True)}</tr>'
            )
        picks = highlights(records, edition["checked_at"])
        replacements = {
            **word_panel(stage / "domainsales/data", saved, defaults["wordPairs"]),
            "HIGHLIGHTS": picks,
            "TIMELINE": escape(" ".join(sorted(shared))),
            "JUMP": '<a href="#highlights">See standout sales ↓</a>' if picks else "",
            "TITLE": escape(tool["title"]).replace(" Almanac"," <em>Almanac</em>"),
            "DESCRIPTION": escape(tool["description"], quote=True),
            "CHECKED_AT": edition["checked_at"],
            "KEYWORDS": f"{saved['keywords']:,}",
            "SAVED_AT": escape(saved["retrieved"]),
            "COUNT": f"{len(rows):,}",
            "DEFAULT_COMPARISON": "".join(default_rows),
            "DEFAULT_PERIOD": escape(edition["definitions"][period]),
            "SOURCE_URL": escape(tool["source"], quote=True),
            "VISIT_COUNTER": '<script defer src="/assets/tool-metrics.js" referrerpolicy="no-referrer"></script>',
            "ISSUE_LINK": '<a href="https://coolcode.ca/report/?tool=domainalmanac" referrerpolicy="no-referrer">Report an issue</a>',
        }
        template = stage / "index.html"
        page = template.read_text(encoding="utf-8")
        for k, v in replacements.items():
            page = page.replace("{{" + k + "}}", v)
        if "{{" in page:
            raise ValueError("Unresolved homepage template marker")
        template.write_text(
            add_search_metadata(page, tool, category="FinanceApplication"), encoding="utf-8"
        )
        (stage / ".nojekyll").touch()
        if output.exists():
            shutil.rmtree(output)
        stage.rename(output)
    print(f"Built {len(rows):,} extension records, the directory and the market comparison")


if __name__ == "__main__":
    build()
