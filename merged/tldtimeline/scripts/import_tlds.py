#!/usr/bin/env python3
"""Build a dated TLD index from ICANN and IANA. Keep only dates from WHOIS."""
import argparse
from collections import Counter
from datetime import date,datetime
from html.parser import HTMLParser
import json
from pathlib import Path
import re
import subprocess
import time

ROOT=Path(__file__).resolve().parents[1]
KEY=re.compile(r'[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?')
class Records(HTMLParser):
    def __init__(self,html):
        super().__init__()
        self.rows=[]
        self.row=None
        self.cell=None
        self.slug=None
        self.feed(html)
        self.close()
    def handle_starttag(self,tag,attrs):
        if tag=='tr':
            self.row=[]
            self.slug=None
        elif tag=='td' and self.row is not None:
            self.cell=''
        elif tag=='a' and self.cell is not None:
            path=dict(attrs).get('href','')
            m=re.fullmatch(r'/domains/root/db/([a-z0-9-]+)(?:\.html)?',path)
            if m:self.slug=m[1]
            elif path.startswith('/reports/'):self.slug=path
    def handle_data(self,data):
        if self.cell is not None:self.cell+=data
    def handle_endtag(self,tag):
        if tag=='td' and self.cell is not None:
            self.row.append(' '.join(self.cell.split()))
            self.cell=None
        elif tag=='tr' and self.row is not None:
            if self.row:self.rows.append((self.slug,self.row))
            self.row=None

def normalize(label):
    # Two ICANN A-labels use a horizontal bar or em dash in place of two hyphens.
    label=label.lower().replace('xn—','xn--').replace('xn―','xn--')
    match=re.search(r'xn--[a-z0-9-]+',label)
    name=match[0]if match else label.lower().strip().lstrip('.')
    if not KEY.fullmatch(name):raise ValueError('Unexpected string '+name)
    return name

def delegations(text):
    results={}
    for _,cols in Records(text).rows:
        if len(cols)!=2:raise ValueError('ICANN table shape changed')
        day=datetime.strptime(cols[0],'%d %B %Y').date().isoformat()
        label=normalize(cols[1])
        if label in results:raise ValueError('Repeated ICANN label '+label)
        results[label]=day
    return results

def read_registry(text):
    results={}
    for key,cols in Records(text).rows:
        if not key or cols[1] not in {'Active','Retired'}:continue
        if key in results:raise ValueError('Repeated registry label '+key)
        if normalize(cols[0])!=key:raise ValueError('Registry link and label disagree '+key)
        # Decode directly to display the U-label. The A-label remains authoritative.
        display=key[4:].encode('ascii').decode('punycode') if key.startswith('xn--') else key
        results[key]=[display,cols[2],cols[1],cols[5]]
    return results

def reports(html,reg):
    items={}
    for path,cells in Records(html).rows:
        if not path:continue
        match=re.fullmatch(r'/reports/(?:tld-transfer|c\.2\.9\.2\.d)/\d{8}-([a-z0-9-]+)',path)
        if not match:continue
        key=match[1]
        if key=='binkymoon':continue  # A collective transfer, not a TLD name.
        if key not in reg:raise ValueError('Unknown record '+key)
        title=''.join(cells[1].lower().split())
        if not any('.'+name in title for name in (key,reg[key][0])):
            raise ValueError('Report title disagrees '+key)
        event=cells[1].split()[0]
        if event not in {'Transfer','Revocation','Delegation','Redelegation'}:
            raise ValueError('Check report type '+event)
        # Use the visible index date. Some URL dates differ.
        items.setdefault(key,[]).append([date.fromisoformat(cells[0]).isoformat(),event,path])
    return items

def parse_created(label,text):
    field=lambda key:re.search('^'+key+r':[ \t]*(\S+)[ \t]*$',text,re.M|re.I)
    domain=field('domain')
    display=label[4:].encode('ascii').decode('punycode') if label.startswith('xn--') else label
    if not domain or domain[1].lower() not in {label,display}:raise ValueError('Mismatched WHOIS record '+label)
    record=field('created')
    if not record:return None
    return date.fromisoformat(record[1]).isoformat()

def get(url):
    # Run sequentially and stop on any HTTP error. Never archive WHOIS responses.
    return subprocess.check_output(['curl','--fail','--silent','--show-error','--location',
        '--max-time','45','--user-agent','CoolCode TLD Timeline (+https://coolcode.ca/domainalmanac/tldtimeline/)',url]).decode()

def build(cfg,cache,offline):
    day=date.fromisoformat(cfg['edition']).isoformat()
    def source(key):
        path=cache/key
        if not path.exists() and not offline:path.write_text(get(cfg[key]),encoding='utf-8')
        return path.read_text(encoding='utf-8')
    reg=read_registry(source('iana'))
    rnd=delegations(source('icann'))
    roots=source('root').splitlines()
    version=re.match(r'^# Version (\d{10}),',roots[0])[1]
    active={s.lower()for s in roots[1:]if s}
    if {k for k,v in reg.items()if v[2]=='Active'}!=active:
        raise ValueError('Active IANA records disagree with the root file')
    if rnd.keys()-reg.keys():raise ValueError('ICANN entry missing from IANA')
    totals=dict(active=len(active),retired=len(reg)-len(active),delegated=len(rnd),retiredInRound=len(rnd.keys()-active))
    if totals!=cfg['expected']:raise ValueError('Review coverage before updating '+str(totals))
    if any(x>day for x in rnd.values()):raise ValueError('Unexpected future event')
    links=reports(source('reports'),reg)
    count=sum(map(len,links.values()))
    if count!=cfg['reportsExpected']:raise ValueError('Check IANA reports '+str(count))
    dates=cache/'dates'
    dates.mkdir(exist_ok=True)
    coverage=sorted((active-rnd.keys())|set(cfg['alsoCheck']))
    created={}
    omissions=[]
    for k in coverage:
        if k not in active:raise ValueError('Additional label is not active '+k)
        path=dates/k
        if not offline and not path.exists():
            value=parse_created(k,get(cfg['whois']+k))
            path.write_text(json.dumps([k,value]))
            time.sleep(1)
        if not path.exists():raise ValueError('Missing WHOIS capture '+k)
        label,value=json.loads(path.read_text())
        if label!=k:raise ValueError('Invalid WHOIS cache key')
        if value is None:
            omissions.append(k)
            continue
        if date.fromisoformat(value).isoformat()>day:raise ValueError('Creation after edition')
        created[k]=value
    if sorted(omissions)!=sorted(cfg.get('withoutDate',[])):raise ValueError('Check missing dates '+str(omissions))
    if set(cfg['requireCreated'])-created.keys():raise ValueError('Missing required date')
    if any(name not in reg for pair in cfg['examples']for name in pair):raise ValueError('Unknown example')
    rows=[[k,*reg[k],created.get(k),rnd.get(k),sorted(links.get(k,[]))]for k in sorted(reg)]
    print(totals,'WHOIS dates',len(created),'scripts',len(Counter(x[4]for x in rows)))
    return {'edition':day,'version':version,'sources':{key:cfg[key]for key in ('icann','iana','root','whois','reports')},
            'examples':cfg['examples'],'withoutDate':omissions,'rows':rows}

if __name__=='__main__':
    ap=argparse.ArgumentParser()
    ap.add_argument('cache',type=Path)
    ap.add_argument('--offline',action='store_true')
    opts=ap.parse_args()
    config=json.loads((ROOT/'config/edition.json').read_text())
    opts.cache.mkdir(exist_ok=True,parents=True)
    data=build(config,opts.cache,opts.offline)
    path=ROOT/'web/data'/(data['edition']+'.json')
    body=json.dumps(data,separators=(',',':'),ensure_ascii=False)+'\n'
    if path.exists() and path.read_text()!=body:raise ValueError('Keep previous edition, choose a fresh date')
    path.write_text(body,encoding='utf-8')
