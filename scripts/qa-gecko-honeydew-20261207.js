const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('C:/Users/yrt11/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');

const base = process.env.QA_BASE_URL || 'http://127.0.0.1:18772';
const slug = 'gecko-planthopper-honeydew-madagascar';
const evidence = 'E:/Documents/Codex/2026-08-01/review-evidence-2026-12-07';
fs.mkdirSync(evidence, { recursive: true });

(async () => {
  const browser = await chromium.launch({
    headless: true,
    executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  });
  const results = [];

  for (const language of ['ja', 'en']) {
    for (const profile of [
      { name: 'desktop', width: 1440, height: 1000 },
      { name: 'mobile', width: 390, height: 844 },
    ]) {
      const page = await browser.newPage({ viewport: profile });
      const prefix = language === 'ja' ? '' : 'en/';
      const url = `${base}/${prefix}articles/${slug}/`;
      const response = await page.goto(url, { waitUntil: 'networkidle' });
      await page.evaluate(async () => {
        window.scrollTo(0, document.documentElement.scrollHeight);
        await Promise.all([...document.images].map((image) => image.complete
          ? Promise.resolve()
          : new Promise((resolve) => {
              image.addEventListener('load', resolve, { once: true });
              image.addEventListener('error', resolve, { once: true });
            })));
        window.scrollTo(0, 0);
      });
      const result = await page.evaluate(() => {
        const images = [...document.querySelectorAll('.article-content img')];
        return {
          title: document.querySelector('h1')?.textContent?.trim(),
          language: document.documentElement.lang,
          translate: document.documentElement.getAttribute('translate'),
          googleNotranslate: document.querySelector('meta[name="google"]')?.content,
          canonical: document.querySelector('link[rel="canonical"]')?.href,
          alternateJa: document.querySelector('link[rel="alternate"][hreflang="ja"]')?.href,
          alternateEn: document.querySelector('link[rel="alternate"][hreflang="en"]')?.href,
          robots: document.querySelector('meta[name="robots"]')?.content,
          socialPublish: document.querySelector('meta[name="social:publish"]')?.content,
          socialDisclosure: document.querySelector('meta[name="social:disclosure"]')?.content,
          images: images.length,
          brokenImages: images.filter((image) => !image.complete || !image.naturalWidth).length,
          purchaseButtons: document.querySelectorAll('.purchase-button, .robu-marketplace-button').length,
          opening: document.querySelector('.article-content p')?.textContent?.trim(),
          header: Boolean(document.querySelector('header')),
          toc: Boolean(document.querySelector('.robu-article-toc, [aria-label="この記事の目次"], [aria-label="Article table of contents"]')),
          contact: Boolean(document.querySelector('[data-contact-feedback], .contact-feedback, #contact-feedback')),
          footer: Boolean(document.querySelector('footer')),
          horizontalOverflow: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
        };
      });

      const expectedCanonical = language === 'ja'
        ? `https://www.axis-jp.net/articles/${slug}/`
        : `https://www.axis-jp.net/en/articles/${slug}/`;
      const expectedTitle = language === 'ja'
        ? 'ヤモリがハゴロモの甘露を待つ？マダガスカルで見つかった不思議な関係'
        : 'Why Are Geckos Waiting for Planthopper Honeydew? A Curious Relationship in Madagascar';
      const failures = [];
      if (!response || response.status() !== 200) failures.push('http status');
      if (result.title !== expectedTitle) failures.push('title');
      if (result.language !== language) failures.push('language');
      if (result.translate !== 'no' || result.googleNotranslate !== 'notranslate') failures.push('translation guards');
      if (result.canonical !== expectedCanonical) failures.push('canonical');
      if (!result.alternateJa || !result.alternateEn) failures.push('alternates');
      if (!result.robots?.includes('index,follow') || result.robots.includes('noindex')) failures.push('robots');
      if (result.socialPublish !== 'false') failures.push('social scope');
      const expectedNonAffiliate = language === 'ja' ? 'アフィリエイトリンクはありません' : 'no affiliate';
      if (!result.socialDisclosure?.toLowerCase().includes(expectedNonAffiliate.toLowerCase())) failures.push('non-affiliate disclosure');
      if (result.images !== 2 || result.brokenImages !== 0) failures.push('images');
      if (result.purchaseButtons !== 0) failures.push('unexpected purchase buttons');
      if (language === 'ja' && result.opening !== 'こんにちは、ろぶーです。') failures.push('Japanese opening');
      if (language === 'en' && result.opening !== "Hi, I'm Roboo.") failures.push('English opening');
      if (!result.header || !result.toc || !result.contact || !result.footer) failures.push('shared shell');
      if (result.horizontalOverflow) failures.push('horizontal overflow');
      if (failures.length) throw new Error(`${language}/${profile.name}: ${failures.join(', ')}: ${JSON.stringify(result)}`);

      await page.screenshot({
        path: path.join(evidence, `gecko-honeydew-published-preview-${language}-${profile.name}.png`),
        fullPage: true,
      });
      results.push({ language, profile: profile.name, ...result });
      await page.close();
    }
  }

  await browser.close();
  console.log(JSON.stringify(results, null, 2));
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
