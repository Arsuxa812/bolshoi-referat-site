"""python -X utf8 -m unittest -v test_referat_site"""
import json
import re
import sys
import unittest
from pathlib import Path
from urllib.parse import urlparse, parse_qs
from xml.etree import ElementTree
from playwright.sync_api import sync_playwright
from bs4 import BeautifulSoup

root = Path(__file__).resolve().parent
sys.path.insert(0, str(Path.home()/'.gemini/antigravity/scratch/bolshoi-geo-engine'))
import crawler

url = 'https://referat.bolshoistore.site/'


def local(link):
    path = root / (urlparse(link).path.strip('/') or 'index.html')
    return crawler.Page(link, 200, path.read_text('utf8'))


class Site(unittest.TestCase):
    def test_geo(self):
        for city in ['Москва', 'Екатеринбург']:
            a = crawler.audit(url, city, local)
            print(city, a.score, a.axes)
            self.assertGreaterEqual(a.score, 85)
            self.assertTrue(all(a.agents.values()))
            self.assertFalse(any(a.schema.values()))
        self.assertEqual((root/'CNAME').read_text().strip(), urlparse(url).hostname)
        self.assertEqual(ElementTree.parse(root/'sitemap.xml').findtext('.//{*}loc'), url)

    def test_faq(self):
        soup = BeautifulSoup(local(url).body, 'html.parser')
        self.assertEqual(soup.select_one('link[rel=canonical]')['href'], url)
        graph = json.loads(soup.select_one('script[type="application/ld+json"]').string)['@graph']
        self.assertEqual([(i.summary.text, i.p.text) for i in soup.select('details')],
                         [(q['name'], q['acceptedAnswer']['text']) for q in graph[-1]['mainEntity']])
        self.assertFalse(re.search('[a-zA-Z–—]', soup.body.get_text()))
        self.assertIsNotNone(soup.select_one('a[href="https://t.me/bolshoistore"]'))

    def setUp(self):
        if self._testMethodName in ['test_geo', 'test_faq']:
            return
        pw = sync_playwright().start()
        self.addCleanup(pw.stop)
        browser = pw.chromium.launch()
        self.addCleanup(browser.close)
        self.page = browser.new_page(color_scheme='light')
        self.errors = []
        self.page.on('pageerror', lambda e: self.errors.append(str(e)))
        self.page.goto((root/'index.html').as_uri())

    def tearDown(self):
        self.assertFalse(getattr(self, 'errors', []))

    def test_prices(self):
        p = self.page
        for i, price in enumerate([499,999,1499]):
            p.locator('input[type=radio]').nth(i).check()
            for extra in [False, True]:
                p.locator('#extra').set_checked(extra)
                total = ('от ' if i == 2 else '') + f'{price+390*extra:,} ₽'.replace(',', ' ')
                self.assertEqual(p.inner_text('#total'), total)
                link = urlparse(p.get_attribute('#send','href'))
                self.assertEqual(link.netloc + link.path, 't.me/Projectreferat174_bot')
                draft = parse_qs(link.query)['text'][0]
                self.assertIn(total, draft)
                self.assertEqual(extra, 'речь' in draft)

    def test_check(self):
        p = self.page
        requests = []
        p.on('request', lambda r: requests.append(r.url))
        link = p.get_attribute('#send', 'href')
        p.fill('#draft','я'*1800)
        self.assertIn('1,0',p.inner_text('#pages'))
        p.click('#sample')
        self.assertEqual(p.inner_text('#score'),'58/100')
        self.assertIn('как известно',p.inner_text('#style'))
        p.fill('#draft','Введение\nОсновная цель работы\nЗадачи\nЗаключение\nСписок литературы\n'+'У школы растут клёны и дубы. Мы измерили площадь тени от каждого дерева утром и вечером, затем отметили на карте прохладные места вдоль ограды и у входа.')
        self.assertEqual(p.inner_text('#score'),'100/100')
        p.fill('#draft','<img src=x> '+ 'лес '*40)
        self.assertIn('лес × 40',p.inner_text('#style'))
        self.assertEqual(p.get_attribute('#send', 'href'),link)
        p.click('#clear')
        self.assertEqual(p.inner_text('#score'),'0/100')
        self.assertFalse(requests)

    def test_layout(self):
        for width in [320,390,768,860,1280]:
            self.page.set_viewport_size(dict(width=width,height=820))
            self.page.click('#theme')
            self.assertTrue(self.page.evaluate('document.documentElement.scrollWidth <= innerWidth'))
            self.assertEqual(self.page.locator('html').get_attribute('class') == 'dark',
                             self.page.get_attribute('#theme','aria-pressed') == 'true')
            

if __name__ == '__main__':
    unittest.main()