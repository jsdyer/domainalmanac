"""Check the rate schedule, calculator reset, local download and error states."""
import csv
from pathlib import Path
from playwright.sync_api import expect


def check_registrar(page, base):
    viewport = page.viewport_size
    page.set_viewport_size({'width': 320, 'height': 800})
    url = base + 'registrar-fees/?extension=net'
    page.goto(url)
    page.locator('#jump').click()
    expect(page.locator('#heading')).to_be_in_viewport()
    page.locator('.back').click()
    page.fill('[name=count]', '217')
    page.fill('[name=retail]', '10.00')
    page.select_option('[name=accreditation]', 'annual')
    page.locator('button[data-period=mar][data-extension=net]').click()
    expect(page.locator('#summary')).to_contain_text('$6,647.40')
    expect(page.locator('#alternative')).to_contain_text('$223.51 less')
    expect(page.locator('#remainder')).to_have_text('-$4,477.40')
    page.click('#switch')
    expect(page.locator('[name=extension]')).to_have_value('com')
    expect(page.locator('[name=period]')).to_have_value('mar')
    expect(page.locator('[name=count]')).to_have_value('217')
    expect(page.locator('#alternative')).to_contain_text('$223.51 more')
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    with page.expect_download() as download:
        page.click('#download')
    with Path(download.value.path()).open(encoding='utf-8-sig') as stream:
        data = {item['Item']: item['Value'] for item in csv.DictReader(stream)}
    assert data['Extension'] == '.com'
    assert data['Volume'] == '217'
    assert data['Selected fees'] == '6423.89'
    assert data['After selected fees'] == '-4253.89'
    assert 'announced' in data['Rate date']
    assert page.url.split('#')[0] == url
    page.fill('[name=retail]', '-1')
    for item in ['#contrast', '#results', '#download', '#jump']:
        expect(page.locator(item)).to_be_hidden()
    expect(page.locator('#input-error')).to_be_visible()
    page.click('button[type=reset]')
    expect(page.locator('[name=extension]')).to_have_value('net')
    expect(page.locator('#summary')).to_contain_text('$111,100.00')
    expect(page.locator('#fixed')).to_have_text('$0.00')
    page.set_viewport_size(viewport)
