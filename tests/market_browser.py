"""Check the same selections across charts, exports and the filtered directory."""
import csv
from playwright.sync_api import expect
from urllib.parse import urlsplit, parse_qs

def check_market(page, base):
    page.set_viewport_size({"width": 360, "height": 820})
    page.goto(base)
    example = page.locator('#examples button').nth(1)
    example.click()
    expect(page.locator('#bars a')).to_have_count(3)
    page.locator('[value="price_avg"]').click()
    expect(page.locator('#basis')).to_contain_text('at least')
    first = page.locator('#ranked strong').first.inner_text()
    picks = [s.lstrip('.') for s in page.locator('#bars strong').all_text_contents()]
    assert parse_qs(urlsplit(page.locator('#directory-pick').get_attribute('href')).query)['pick'] == picks
    with page.expect_download() as export:
        page.click('#export')
    with open(export.value.path(), encoding='utf-8-sig') as f:
        lines = list(csv.DictReader(f))
        assert [r['Extension'][1:] for r in lines] == picks
    page.click('#all-ranked')
    expect(page.locator('#dir-sort')).to_have_value('price_avg')
    expect(page.locator('#dir-min')).not_to_have_value('0')
    expect(page.locator('main')).to_contain_text(first)
    page.go_back()
    expect(page.locator('#bars a')).to_have_count(3)
    page.fill('#tld', 'no-such-tld-xyz-0000')
    page.fill('#compare-input', '')
    page.fill('#also', '')
    page.click('#controls button[type=submit]')
    expect(page.locator('#board')).to_be_hidden()
    expect(page.locator('#feedback')).to_contain_text('No published extension')
    page.locator('#examples button').first.click()
    expect(page.locator('#board')).to_be_visible()
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
