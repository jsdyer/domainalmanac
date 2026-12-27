"""Check the same selections across charts, exports and the filtered directory."""
import csv, re
from playwright.sync_api import expect
from urllib.parse import urlsplit, parse_qs

def check_market(page, base):
    page.set_viewport_size({"width": 360, "height": 820})
    page.goto(base)
    chart = page.locator('#word-chart')
    expect(chart).to_contain_text('$8,551.39')
    expect(chart).to_contain_text('22 sales')
    assert chart.bounding_box()['y']+chart.bounding_box()['height'] < 530
    expect(page.locator('#word-title')).to_have_text('Toronto leads at the start')
    expect(page.locator('#alt-title')).to_have_text('Vancouver leads at the end')
    expect(page.locator('#alt-prices')).to_contain_text('4 sales')
    reverse = page.locator('#reverse-position')
    expect(reverse).to_be_in_viewport(ratio=1)
    reverse.press('Enter')
    expect(reverse).to_be_focused()
    expect(page.locator('#place')).to_have_value('end')
    expect(page.locator('#word-title')).to_have_text('Vancouver leads at the end')
    expect(chart).to_contain_text('$1,542.75')
    expect(page.locator('#alt-prices')).to_contain_text('$8,551.39')
    assert 'place=end' in page.locator('#word-link').get_attribute('href')
    reverse.click()
    page.check('#trim')
    expect(page.locator('#alt-prices')).to_contain_text('3 sales')
    expect(chart).to_contain_text('$2,576.45')
    expect(chart).to_contain_text('22 sales · Removed $140,000')
    page.select_option('#pair',label='Hockey vs Maple')
    page.select_option('#place','end')
    expect(chart).to_contain_text('No sales left')
    expect(page.locator('#word-title')).to_have_text('Words at the end')
    saved = page.locator('#word-link').get_attribute('href')
    page.goto(base + saved)
    expect(page.locator('#trim')).to_be_checked()
    expect(chart).to_contain_text('…Hockey')
    page.click('#other-words')
    page.fill('#one','cloud')
    page.fill('#two','Home')
    page.click('#word-form button')
    expect(chart).to_contain_text('…cloud')
    assert 'cloud' not in page.url
    assert 'first=cloud' in page.locator('#word-link').get_attribute('href')
    reverse.click()
    expect(chart).to_contain_text('cloud…')
    expect(page.locator('#alt-prices')).to_contain_text('…cloud')
    expect(page.locator('#trim')).to_be_checked()
    page.set_viewport_size({"width":320,"height":720})
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    page.goto(base)
    example = page.locator('#examples button').nth(1)
    example.click()
    expect(page.locator('#bars a')).to_have_count(3)
    page.locator('[value="price_avg"]').click()
    expect(page.locator('#basis')).to_contain_text('at least')
    # The adjusted figures match the existing detailed panel for every selection.
    for i in range(3):
        adjusted = page.locator('#results tr').nth(i).locator('td').nth(3).inner_text()
        if adjusted != '—':
            expect(page.locator('#bars a').nth(i).locator('.top-sale')).to_contain_text(adjusted)
            expect(page.locator('#impacts article').nth(i).locator('b').last).to_have_text(adjusted)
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

    # Exercise the live selectors with known counts, independent of the daily capture.
    def fixture(route):
        original=route.fetch()
        market=original.json()
        sample={'.ca':(3,205,100),'.com':(1,400,400),'.io':(0,0,0)}
        for record in market['records']:
            if record['extension'] in sample:
                n,total,high=sample[record['extension']]
                record['periods']['1y'].update(sale_count=n,price_sum=total,price_max=high,
                                               price_avg=round(total/n,2) if n else 0)
        route.fulfill(response=original,json=market)
    source=base+'data/market.json'
    page.route(source,fixture)
    try:
        page.goto(base+'?tld=ca&compare=com&also=io&period=1y&measure=price_avg#board')
        bars=page.locator('#bars a')
        expect(bars.first).to_contain_text('$52.5 · 23.2% lower')
        expect(bars.first).to_have_accessible_name(re.compile('Without top sale.*23.2% lower'))
        expect(bars.nth(1)).to_contain_text('No sales left')
        expect(bars.nth(2)).to_contain_text('No sales')
        expect(bars.nth(2).locator('.top-sale')).to_have_count(0)
        expect(page.locator('#results tr td:nth-child(5)')).to_have_text(['$52.5','—','—'])
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        page.locator('[value="sale_count"]').click()
        expect(page.locator('#bars .top-sale')).to_have_count(0)
        page.locator('[value="price_avg"]').click()
        expect(bars.first).to_contain_text('23.2% lower')
        page.select_option('#period','1m')
        expect(page.locator('#board-title')).to_contain_text('past month')
        expect(page.locator('#bars')).not_to_contain_text('$52.5 · 23.2% lower')
    finally:
        page.unroute(source,fixture)
