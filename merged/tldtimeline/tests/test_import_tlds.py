from pathlib import Path
import sys
import unittest
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
from import_tlds import normalize,delegations,parse_created,read_registry,reports

class Import(unittest.TestCase):
    def test_labeled_icann_names(self):
        self.assertEqual(normalize('삼성 (xn―cg4bki) – Korean'),'xn--cg4bki')
        self.assertEqual(normalize('xn—cckwcxetd (アマゾン)'),'xn--cckwcxetd')
        self.assertEqual(normalize('QUEBEC'),'quebec')
        with self.assertRaises(ValueError):normalize('foo/bad')
        text='<tr><td>16 April 2014</td><td>QUEBEC</td></tr>'
        self.assertEqual(delegations(text),{'quebec':'2014-04-16'})
        with self.assertRaises(ValueError):delegations(text*2)

    def test_whois_source_must_match(self):
        self.assertEqual(parse_created('ca','domain: CA\ncreated: 1987-05-14\n'),'1987-05-14')
        self.assertEqual(parse_created('xn--unup4y','domain: 游戏\ncreated: 2013-10-10\n'),'2013-10-10')
        self.assertIsNone(parse_created('web','domain: WEB\nchanged: 2026-07-23\n'))
        with self.assertRaises(ValueError):parse_created('org','domain: NET\ncreated: 1985-01-01')
        with self.assertRaises(ValueError):parse_created('org','domain: ORG\ncreated: 1985-01-45')

    def test_visible_report_date_instead_of_url(self):
        row='<tr><td>2016-09-15</td><td><a href="/reports/c.2.9.2.d/20160914-fido">Delegation of the .fido domain</a></td></tr>'
        self.assertEqual(reports(row,{'fido':['fido']})['fido'][0][0],'2016-09-15')
        with self.assertRaises(ValueError):reports(row,{})

    def test_skip_ineligible_and_assert_matching_label(self):
        row='<tr><td><a href="/domains/root/db/ca">.ca</a></td><td>Active</td><td>Country Code</td><td>CIRA</td><td>Latn</td><td>Latin</td></tr>'
        self.assertEqual(read_registry(row),{'ca':['ca','Country Code','Active','Latin']})
        self.assertEqual(read_registry(row.replace('Active','Eligible')),{})
        with self.assertRaises(ValueError):read_registry(row.replace('>.ca','>.com'))
