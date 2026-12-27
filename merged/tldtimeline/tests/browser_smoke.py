"""Exercise a built project page offline, including fragment links and CSV export."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import csv
import os
import re
import shutil
import tempfile
import threading
from playwright.sync_api import sync_playwright,expect

ROOT=Path(__file__).resolve().parents[1]

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args):pass

def exercise(browser,base,width):
    page=browser.new_page(viewport={'width':width,'height':900},locale='en-CA',accept_downloads=True)
    errors=[]
    page.on('pageerror',lambda exc:errors.append(str(exc)))
    page.route('**/*',lambda route:route.continue_() if route.request.url.startswith(base) else route.fulfill(body='',content_type='text/javascript'))
    page.set_default_timeout(10000)
    app=base+'domainalmanac/tldtimeline/'
    page.goto(app+'#left=quebec&right=xyz&month=2014-04')
    expect(page.locator('#difference')).to_contain_text('56 days apart')
    expect(page.locator('#volume')).to_have_text('58')
    def fits():
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),width
        assert not errors,errors
    fits()
    page.screenshot(path=f'browser-checks/compare-{width}.png')
    if width==1280:page.screenshot(path='browser-checks/tld-timeline.png',full_page=True)
    page.click('#cardA button')
    page.click('#peak')
    expect(page.locator('#volume')).to_have_text('78')
    expect(page.locator('#selectedMonth')).to_have_text('Jul 2016')
    page.locator('#wave').scroll_into_view_if_needed()
    page.screenshot(path=f'browser-checks/wave-{width}.png')
    page.click('#play')
    expect(page.locator('#play')).to_have_attribute('aria-pressed','true')
    page.click('#play')
    page.click('#start')
    expect(page.locator('#volume')).to_have_text('4')
    fits()
    page.click('#cloud button')
    expect(page.locator('#cardA .spelling')).to_contain_text('xn--')
    page.fill('#inputA','https://coolcode.ca/test/?name=.abc')
    page.click('#pickA button')
    page.fill('#inputB','COM')
    page.click('#pickB button')
    expect(page.locator('#cardA h3')).to_have_text('.ca')
    expect(page.locator('#difference')).to_contain_text('WHOIS')
    expect(page.locator('#historyA')).to_contain_text('upei.ca')
    assert 'coolcode.ca/test' not in page.get_attribute('#permalink','href')
    page.click("#cardA button")
    expect(page.locator("#selectedMonth")).to_have_text("1987")
    expect(page.locator("#volume")).to_have_text("10")
    expect(page.locator("#permalink")).to_have_attribute("href",re.compile(".*year=1987.*"))
    page.fill('#inputA','not-a-valid-thing-98765')
    page.click('#pickA button')
    expect(page.locator('#notice')).to_contain_text('No matching')
    page.click('#switch')
    expect(page.locator('#cardB h3')).to_have_text('.ca')
    page.fill('#q','nothing-matches-this-extension-20261224')
    expect(page.locator('#download')).to_be_disabled()
    page.click('#reset')
    page.select_option('#kind','round')
    page.select_option('#status','Retired')
    expect(page.locator('#total')).to_contain_text('134 of')
    with page.expect_download() as result:
        page.click('#download')
    with result.value.path().open() as handle:
        saved=list(csv.reader(handle))
        assert len(saved)==135
        assert all(r[3]=='Retired' and r[6] for r in saved[1:])
    page.click('#more')
    page.click('#back')
    page.click('#reset')
    page.fill('#q','xn--unup4y')
    page.locator('#results button').first.click()
    expect(page.locator('#cardA .spelling')).to_contain_text('xn--unup4y')
    fits()
    page.goto(app+'#left=web&right=merck&month=2021-03&view=wave')
    expect(page.locator('#volume')).to_have_text('0')
    expect(page.locator('#difference')).to_contain_text('Different records')
    expect(page.locator('#historyA')).to_contain_text('Delegation report')
    fits()
    page.goto(app+'#view=retired&ending=orientexpress')
    expect(page.locator('#reportCard h3')).to_have_text('.orientexpress')
    expect(page.locator('#reportCard .interval')).to_have_text('293 days later')
    page.goto(app+'#view=retired&ending=shaw')
    expect(page.locator('#reportCard h3')).to_have_text('.shaw')
    expect(page.locator('#classShare')).to_have_text('77 of 340 retired · 22.6%')
    expect(page.locator('#member option')).to_have_count(77)
    expect(page.locator('#reportCard .interval')).to_have_text('3,031 days later')
    expect(page.locator('#reportCard a[href$="20240709-shaw"]')).to_have_count(1)
    expect(page.locator('#yearLink')).to_have_attribute('href','#view=retired&ending=shaw&edition=2026-12-24')
    page.locator('#retiredView').screenshot(path=f'browser-checks/retired-{width}.png')
    fits()
    page.click('#inspect')
    expect(page.locator('#total')).to_contain_text('77 of 1,590')
    expect(page.locator('#directoryYear')).to_have_value('2016')
    with page.expect_download() as result:
        page.click('#download')
    with result.value.path().open(encoding='utf-8') as handle:
        rows=list(csv.DictReader(handle))
        assert len(rows)==77
        assert all(r['IANA status']=='Retired' and r['ICANN delegated (2012 round)'].startswith('2016') for r in rows)
        shaw=next(r for r in rows if r['ASCII ending']=='shaw')
        assert shaw['Revocation report']=='2024-07-09'
        assert shaw['Days from delegation to report']=='3031'
        assert shaw['Edition']=='2026-12-24'
    page.select_option('#directoryYear','2014')
    expect(page.locator('#total')).to_contain_text('11 of')
    page.click('#reset')
    expect(page.locator('#directoryYear')).to_have_value('')
    page.click('#spotlights [data-name="rogers"]')
    expect(page.locator('#reportCard h3')).to_have_text('.rogers')
    expect(page.locator('#member option')).to_have_count(263)
    expect(page.locator('#reportCard .interval')).to_have_count(0)
    page.click('#roster [data-status="Retired"]')
    page.select_option('#member','xn--3oq18vl8pn36a')
    expect(page.locator('#reportCard h3')).to_have_text('.大众汽车')
    expect(page.locator('#yearLink')).to_have_attribute('href',re.compile('ending=xn--3oq18vl8pn36a'))
    fits()
    page.click('#cohorts [data-year="2013"]')
    expect(page.locator('#roster [data-status="Retired"]')).to_be_disabled()
    expect(page.locator('#member option')).to_have_count(73)
    page.click('#cohorts [data-year="2014"]')
    expect(page.locator('#classShare')).to_have_text('11 of 406 retired · 2.7%')
    expect(page.locator('#gapScope')).to_contain_text('134 matches')
    page.click('#extremes [data-name="goo"]')
    expect(page.locator('#classYear')).to_have_text('2015')
    expect(page.locator('#reportCard .interval')).to_have_text('3,993 days later')
    page.click('#extremes [data-name="orientexpress"]')
    expect(page.locator('#classYear')).to_have_text('2016')
    expect(page.locator('#reportCard .interval')).to_have_text('293 days later')
    fits()
    page.click('#spotlights [data-name="shaw"]')
    page.click('#place')
    expect(page.locator('#cardA h3')).to_have_text('.shaw')
    page.click('#spotlights [data-name="fido"]')
    page.click('#historyA a[href*="view=retired"]')
    expect(page.locator('#reportCard h3')).to_have_text('.shaw')
    expect(page.locator('#cardA h3')).to_have_text('.shaw')
    fits()
    page.close()

def main():
    Path('browser-checks').mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory()as work:
        shutil.copytree(ROOT/'dist',Path(work)/'domainalmanac/tldtimeline')
        server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=work))
        threading.Thread(target=server.serve_forever,daemon=True).start()
        try:
            with sync_playwright()as pl:
                browser=pl.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'))
                for width in (1280,768,390,320):
                    exercise(browser,f'http://127.0.0.1:{server.server_port}/',width)
                    print('Chromium',width,'passed',flush=True)
                browser.close()
        finally:
            server.shutdown()
            server.server_close()
if __name__=='__main__':main()
