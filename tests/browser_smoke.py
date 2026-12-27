"""Test the comparison, navigation, fallback and phone layout under a real project subpath."""

from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from functools import partial
import json
import os
from pathlib import Path
import shutil
from runpy import run_path
from tempfile import TemporaryDirectory
from threading import Thread
from playwright.sync_api import sync_playwright
from registrar_browser import check_registrar
from directory_browser import check_directory
from market_browser import check_market

ROOT = Path(__file__).resolve().parents[1]


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def check_retail(page, url):
    page.set_viewport_size({"width": 360, "height": 840})
    page.goto(url + "?tld=org&compare=ca&also=&period=3m")
    page.locator("#controls").wait_for()
    page.get_by_role("link", name="Retail keywords").click()
    page.fill("#keyword", "LINUX")
    page.get_by_role("button", name="Find retail sales").click()
    entry = page.locator('#keyword-rows [data-position="start"]')
    entry.wait_for()
    assert 'linux' not in page.url
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    page.select_option("#period", "1m")
    entry.click()
    page.locator("#impact strong").first.wait_for()
    assert page.url.startswith(url + "domainsales/?")
    assert page.locator("#keyword").input_value() == "linux"
    assert page.locator("#position").input_value() == "start"
    assert page.locator("#extension-list").input_value() == ".org,.ca"
    assert page.locator("#period").input_value() == "1m"
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    page.goto(url + "?tld=org&compare=ca&also=&period=3m")
    page.locator("#edition-link").click()
    page.locator("#extension-results.paired tbody tr").first.wait_for()
    assert page.locator("#extension-results tbody tr").count() == 4
    assert page.locator("#period").input_value() == "3m"
    assert "Almanac" in page.locator("#extension-results").inner_text()
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")


def check_timeline(browser, url, width):
    page = browser.new_page(viewport={"width": width, "height": 820})
    page.goto(url + "?tld=ca&compare=com&also=co.uk#board")
    page.click("#timeline-link")
    page.wait_for_selector("#difference strong")
    assert page.url.endswith("/tldtimeline/#left=ca&right=com")
    assert "WHOIS" in page.inner_text("#difference")
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    page.click("#switch")
    page.click("#sales")
    page.wait_for_selector("#bars a")
    assert page.locator("#bars strong").all_text_contents() == [".com", ".ca"]
    assert page.locator("#period").input_value() == "all"
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    page.goto(url + "tldtimeline/#left=shaw&right=rogers")
    page.wait_for_selector("#difference strong")
    assert page.locator("#sales").is_hidden()
    page.goto(url + "?tld=co.uk&compare=ca&also=#board")
    page.wait_for_selector("#bars a")
    assert page.locator("#timeline-link").is_hidden()
    page.close()


def main():
    screenshots = ROOT / "browser-checks"
    screenshots.mkdir(exist_ok=True)
    with TemporaryDirectory() as temp:
        shutil.copytree(ROOT / "dist", Path(temp) / "domainalmanac")
        server = ThreadingHTTPServer(("127.0.0.1", 0), partial(Quiet, directory=temp))
        Thread(target=server.serve_forever, daemon=True).start()
        url = f"http://127.0.0.1:{server.server_port}/domainalmanac/"
        try:
            with sync_playwright() as pw:
                browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
                # Exercise the same nested files the parent actually publishes.
                timeline = run_path(str(ROOT / "merged/tldtimeline/tests/browser_smoke.py"))
                for width in (1280, 768, 390, 320):
                    timeline["exercise"](browser, url.removesuffix("domainalmanac/"), width)
                for width in (320, 1200):
                    check_timeline(browser, url, width)
                    fees = browser.new_page(viewport={"width": width, "height": 800})
                    fees.goto(url + "registrar-fees/?extension=net")
                    fees.wait_for_selector("#results")
                    assert fees.locator("#registryBar").bounding_box()["height"] > 10
                    assert "$111,100.00" in fees.inner_text("#summary")
                    fees.select_option("[name=period]", "mar")
                    fees.click('[data-count="1000000"]')
                    assert "$1,090,000.00" in fees.inner_text("#difference")
                    fees.select_option("[name=accreditation]", "new")
                    assert fees.inner_text("#fixed") == "$7,500.00"
                    assert fees.evaluate("document.documentElement.scrollWidth <= innerWidth")
                    fees.fill("[name=count]", "0")
                    assert fees.is_hidden("#results")
                    fees.close()
                page = browser.new_page(viewport={"width": 1150, "height": 820})
                errors = []
                page.on("pageerror", lambda e: errors.append(str(e)))
                page.goto(url+"?tld=com&compare=ca&also=&period=3m#outlier")
                page.locator("#impacts article").first.wait_for()
                assert page.locator("#impacts article").count()==2
                assert page.locator("#sales-handoff").get_attribute("href").endswith("?extensions=.com%2C.ca&period=3m#extensions")
                page.locator("#impacts summary").first.click()
                assert "÷" in page.locator("#impacts").inner_text()
                assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
                page.goto(url)
                page.locator("#controls").wait_for()
                assert page.locator("#results tr").count() == 3
                page.get_by_label("First extension", exact=True).fill(".com")
                page.get_by_label("Third extension", exact=True).fill("")
                page.locator("#period").select_option("3m")
                page.get_by_role("button", name="Compare sales").click()
                assert "tld=com" in page.url and "period=3m" in page.url
                assert page.locator("#results tr").count() == 2
                page.reload()
                page.locator("#controls").wait_for()
                assert (
                    page.locator("#tld").input_value() == ".com"
                    and page.locator("#period").input_value() == "3m"
                )
                page.get_by_role("button", name="Average USD").press("Enter")
                assert "measure=price_avg" in page.url
                page.reload()
                page.locator("#bars a").first.wait_for()
                assert page.get_by_role("button", name="Average USD").get_attribute("aria-pressed") == "true"
                assert page.locator("#bars b").first.inner_text() == page.locator("#results tr").first.locator("td").nth(2).inner_text()
                page.locator("#bars a").first.click()
                assert page.locator("tr:target").get_attribute("id") == "period-3m"
                assert page.locator("h1").text_content() == ".com domain sales"
                page.get_by_role("link", name="Compare .com with another extension").click()
                page.locator("#controls").wait_for()
                assert page.locator("#tld").input_value() == ".com"
                page.locator("#also").fill(".no-such-extension-example")
                page.get_by_role("button", name="Compare sales").click()
                assert "No published extension" in page.locator("#feedback").text_content()
                page.goto(url)
                page.locator("#controls").wait_for()
                page.screenshot(path=str(screenshots / "desktop.png"))
                page.set_viewport_size({"width": 320, "height": 780})
                assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
                page.get_by_role("button", name="Highest USD").click()
                page.locator("#bars a").first.click()
                assert page.locator("tr:target").get_attribute("id") == "period-1y"
                assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
                page.go_back()
                page.locator("#controls").wait_for()
                page.screenshot(path=str(screenshots / "mobile.png"))
                off = browser.new_context(java_script_enabled=False, viewport={"width": 360, "height": 780})
                static = off.new_page()
                static.goto(url)
                assert 'Toronto leads' in static.locator('#word-title').text_content()
                assert 'Vancouver leads' in static.locator('#alt-title').text_content()
                assert '$1,542.75' in static.locator('#alt-prices').text_content()
                assert not static.locator('#reverse-position').is_visible()
                assert static.locator("#results tr").count() == 3
                assert static.locator("#results tr td:nth-child(5)").count() == 3
                assert static.evaluate("document.documentElement.scrollWidth <= innerWidth")
                static.get_by_role("link", name=".ca", exact=True).click()
                assert static.locator("h1").text_content() == ".ca domain sales"
                assert static.locator("tbody tr").count() == 10
                check_retail(page, url)
                check_market(page, url)
                check_directory(page, url)
                check_registrar(page, url)
                assert not errors, errors
                browser.close()
        finally:
            server.shutdown()
    print("Passed desktop, mobile, shared URL, input, directory/profile and no-JavaScript browser checks.")


if __name__ == "__main__":
    main()
