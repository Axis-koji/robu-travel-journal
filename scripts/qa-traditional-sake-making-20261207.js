const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('C:/Users/yrt11/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');

const base = process.env.QA_BASE_URL || 'http://127.0.0.1:18771';
const slug = 'traditional-sake-making-koji-unesco';
const evidence = 'E:/Documents/Codex/2026-08-01/review-evidence-2026-12-07';
const expectedTargets = [
  'https://www.amazon.co.jp/gp/product/4065411696',
  'https://search.rakuten.co.jp/search/mall/9784065411698/',
  'https://shopping.yahoo.co.jp/search?p=9784065411698',
];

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
      await page.goto(url, { waitUntil: 'networkidle' });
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
        const buttons = [...document.querySelectorAll('.purchase-button, .robu-marketplace-button')];
        const images = [...document.querySelectorAll('.article-content img')];
        const disclosure = document.querySelector('.purchase-panel .disclosure, [data-purchase-disclosure]');
        const panel = disclosure?.closest('.purchase-panel');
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
          images: images.length,
          brokenImages: images.filter((image) => !image.complete || !image.naturalWidth).length,
          purchaseButtons: buttons.length,
          purchaseTargets: buttons.map((button) => button.href),
          sponsoredButtons: buttons.filter((button) => button.rel.split(/\s+/).includes('sponsored')).length,
          disclosure: disclosure?.textContent?.trim(),
          panelBackground: panel ? getComputedStyle(panel).backgroundColor : null,
          panelBoxShadow: panel ? getComputedStyle(panel).boxShadow : null,
          panelOrder: panel ? [...panel.children].map((element) => element.className || element.tagName) : [],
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
        ? '「伝統的酒造り」はなぜ世界に選ばれた？麹・杜氏・地域をつなぐ日本の技'
        : 'Why Did UNESCO Choose Traditional Sake-Making? The Japanese Craft Linking Koji, Brewers, and Community';
      const expectedDisclosure = language === 'ja' ? 'アフィリエイトリンク' : 'affiliate links';
      const failures = [];
      if (result.title !== expectedTitle) failures.push('title');
      if (result.language !== language) failures.push('language');
      if (result.translate !== 'no' || result.googleNotranslate !== 'notranslate') failures.push('translation guards');
      if (result.canonical !== expectedCanonical) failures.push('canonical');
      if (!result.alternateJa || !result.alternateEn) failures.push('alternates');
      if (!result.robots?.includes('index,follow') || result.robots.includes('noindex')) failures.push('robots');
      if (result.socialPublish !== 'false') failures.push('social scope');
      if (result.images !== 2 || result.brokenImages !== 0) failures.push('images');
      if (result.purchaseButtons !== 3 || result.sponsoredButtons !== 3) failures.push('purchase buttons');
      if (JSON.stringify(result.purchaseTargets) !== JSON.stringify(expectedTargets)) failures.push('purchase targets');
      if (!result.disclosure?.includes(expectedDisclosure)) failures.push('affiliate disclosure');
      if (result.panelBackground !== 'rgba(0, 0, 0, 0)' || result.panelBoxShadow !== 'none') failures.push('purchase panel presentation');
      if (result.panelOrder.indexOf('purchase-note') > result.panelOrder.indexOf('disclosure')) failures.push('purchase note/disclosure order');
      if (!result.header || !result.toc || !result.contact || !result.footer) failures.push('shared shell');
      if (result.horizontalOverflow) failures.push('horizontal overflow');
      if (failures.length) throw new Error(`${language}/${profile.name}: ${failures.join(', ')}: ${JSON.stringify(result)}`);

      await page.screenshot({
        path: path.join(evidence, `traditional-sake-published-preview-${language}-${profile.name}.png`),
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
