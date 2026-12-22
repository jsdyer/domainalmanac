"""The interactive index enhances a working alphabetical directory."""
from urllib.parse import urljoin
from playwright.sync_api import expect


def check_directory(page, base):
    viewport = page.viewport_size
    page.set_viewport_size({"width": 320, "height": 800})
    directory = base + 'records/'
    page.goto(directory + '?period=1y&min=2&sort=price_avg&pick=ca')
    expect(page.locator('#dir-picks button')).to_have_count(1)
    expect(page.locator('#dir-sort')).to_have_value('price_avg')
    expect(page.locator('#dir-min')).to_have_value('2')
    page.fill('#dir-filter', '.com')
    assert 'q=' not in page.url
    page.click('#dir-rows button[value=".com"]')
    page.select_option('#dir-period', '3m')
    page.fill('#dir-filter', 'not-a-published-extension-example')
    expect(page.locator('#dir-empty')).to_be_visible()
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    page.click('#dir-reset')
    expect(page.locator('#dir-picks button')).to_have_count(2)
    page.fill('#dir-filter', '.games')
    page.click('#dir-rows button[value=".games"]')
    page.fill('#dir-filter', '')
    expect(page.locator('#dir-rows button:not([aria-pressed=true])').first).to_be_disabled()
    page.get_by_role('button',name='Remove .games',exact=True).click()
    page.select_option('#dir-period','3m')
    page.select_option('#dir-sort','price_max')
    url = urljoin(page.url, page.locator('#dir-link').get_attribute('href'))
    page.goto(url)
    expect(page.locator('#dir-picks button')).to_have_count(2)
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    page.click('#dir-go')
    expect(page.locator('#controls')).to_be_visible()
    assert page.locator('#tld').input_value() == '.ca'
    assert page.locator('#compare-input').input_value() == '.com'
    assert page.locator('#also').input_value() == ''
    assert page.locator('#period').input_value() == '3m'
    assert 'measure=price_max' in page.url
    page.goto(directory)
    expect(page.locator('#directory')).to_be_visible()
    if page.locator('#dir-more').is_visible():
        initial = page.locator('#dir-rows a').count()
        page.click('#dir-more')
        assert page.locator('#dir-rows a').count() > initial
    page.set_viewport_size(viewport)
    page.select_option('#dir-period', '1w')
    page.locator('#dir-rows a').first.click()
    expect(page.locator('tr:target')).to_have_attribute('id','period-1w')
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    static=page.context.browser.new_page(java_script_enabled=False,viewport={'width':320,'height':800})
    try:
        static.goto(directory+'#group-C')
        static.get_by_role('link',name='.ca',exact=True).click()
        expect(static.locator('tbody tr')).to_have_count(10)
        assert static.evaluate('document.documentElement.scrollWidth <= innerWidth')
    finally:
        static.close()
