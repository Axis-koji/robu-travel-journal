from pathlib import Path
import unittest

from playwright.sync_api import sync_playwright


BASE = "http://127.0.0.1:18777"
CHROME = r"C:\Program Files\Google\Chrome\Application\chrome.exe"


class BrowserLanguageTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.playwright = sync_playwright().start()
        cls.browser = cls.playwright.chromium.launch(
            executable_path=CHROME,
            headless=True,
        )

    @classmethod
    def tearDownClass(cls):
        cls.browser.close()
        cls.playwright.stop()

    def context(self, locale):
        return self.browser.new_context(locale=locale)

    def test_home_uses_english_browser_language_on_first_visit(self):
        context = self.context("en-US")
        page = context.new_page()
        page.set_default_timeout(10_000)
        page.goto(BASE + "/", wait_until="domcontentloaded")
        self.assertEqual(page.locator("html").get_attribute("lang"), "en")
        href = page.locator('a[href*="sarashina-service-six-models-beta"]').first.get_attribute("href")
        self.assertEqual(href, "/en/articles/sarashina-service-six-models-beta/")
        context.close()

    def test_english_home_article_links_have_existing_destinations(self):
        root = Path(__file__).resolve().parents[1]
        context = self.context("en-US")
        try:
            page = context.new_page()
            page.goto(BASE + "/", wait_until="domcontentloaded")
            cards = page.locator("#articleCards .card-body .article-preview-link")
            self.assertGreater(cards.count(), 0)
            for link in cards.all():
                href = link.get_attribute("href")
                with self.subTest(href=href):
                    self.assertTrue((root / href.lstrip("/") / "index.html").is_file())
                    if href.startswith("/articles/"):
                        self.assertEqual(link.get_attribute("hreflang"), "ja")
                        self.assertEqual(link.text_content(), "Read in Japanese")
        finally:
            context.close()

    def test_home_uses_japanese_browser_language_on_first_visit(self):
        context = self.context("ja-JP")
        page = context.new_page()
        page.set_default_timeout(10_000)
        page.goto(BASE + "/", wait_until="domcontentloaded")
        self.assertEqual(page.locator("html").get_attribute("lang"), "ja")
        href = page.locator('a[href*="sarashina-service-six-models-beta"]').first.get_attribute("href")
        self.assertEqual(href, "/articles/sarashina-service-six-models-beta/")
        context.close()

    def test_explicit_article_urls_keep_their_language(self):
        for locale in ("ja-JP", "en-US"):
            with self.subTest(locale=locale):
                context = self.context(locale)
                page = context.new_page()
                for prefix, lang in (("", "ja"), ("/en", "en")):
                    path = prefix + "/articles/moxy-umeda/"
                    response = page.goto(BASE + path, wait_until="load")
                    self.assertEqual(response.status, 200)
                    self.assertEqual(page.url, BASE + path)
                    self.assertEqual(page.locator("html").get_attribute("lang"), lang)
                    self.assertEqual(
                        page.locator('link[rel="canonical"]').get_attribute("href"),
                        "https://www.axis-jp.net" + path,
                    )
                context.close()

    def test_article_language_picker_links_both_versions(self):
        context = self.context("en-US")
        page = context.new_page()
        page.goto(BASE + "/articles/moxy-umeda/", wait_until="load")
        for target, path in (
            ("en", "/en/articles/moxy-umeda/"),
            ("ja", "/articles/moxy-umeda/"),
        ):
            page.locator("[data-robu-language-picker] summary").click()
            page.locator(f'[data-robu-translation-language="{target}"]').click()
            page.wait_for_url(BASE + path, wait_until="load")
            self.assertEqual(page.locator("html").get_attribute("lang"), target)
        context.close()

    def test_article_shell_images_and_mobile_width(self):
        context = self.browser.new_context(locale="ja-JP", viewport={"width": 390, "height": 844})
        page = context.new_page()
        page.set_default_timeout(10_000)
        page.goto(
            BASE + "/articles/sarashina-service-six-models-beta/",
            wait_until="domcontentloaded",
        )
        self.assertEqual(page.locator("[data-robu-common-header]").count(), 1)
        self.assertEqual(page.locator("[data-robu-common-footer]").count(), 1)
        self.assertEqual(page.locator(".article-content figure").count(), 2)
        self.assertLessEqual(
            page.evaluate("document.documentElement.scrollWidth"),
            page.evaluate("document.documentElement.clientWidth"),
        )
        english_href = page.locator('[data-robu-translation-language="en"]').get_attribute("href")
        self.assertEqual(english_href, "/en/articles/sarashina-service-six-models-beta/")
        context.close()


if __name__ == "__main__":
    unittest.main()
