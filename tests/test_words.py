import json
import sys
from pathlib import Path
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts'))
from words import word_panel


class SavedWordTests(unittest.TestCase):
    def test_extra_choice_and_unsafe_selection(self):
        base = ROOT / 'merged/domainsales/web/data'
        index = json.loads((base / 'index.json').read_text())
        pairs = json.loads((ROOT / 'config/market.json').read_text())['wordPairs']
        panel = word_panel(base, index, pairs + [['Home','Cloud']])
        self.assertIn('Home vs Cloud', panel['WORD_OPTIONS'])
        self.assertIn('cloud', json.loads(panel['WORD_DATA'])['groups'])
        self.assertIn('$8,551.39', panel['WORD_BARS'])
        self.assertEqual('Toronto leads at the start', panel['WORD_TITLE'])
        self.assertEqual('Vancouver leads at the end', panel['ALT_TITLE'])
        self.assertIn('$1,542.75', panel['ALT_PRICES'])
        self.assertIn('4 sales', panel['ALT_PRICES'])
        for invalid in [['Toronto','TORONTO'],['<a>','Home'],[]]:
            with self.assertRaises(ValueError):
                word_panel(base, index, [invalid])
