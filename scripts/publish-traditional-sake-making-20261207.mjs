import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DRAFT = 'E:\\Documents\\Codex\\2026-08-01\\robuse-selection-drafts\\Draft\\2026-12-06\\2026-12-06-02-robus-selection-traditional-sake-making-v1';
const SLUG = 'traditional-sake-making-koji-unesco';
const DATE = '2026-12-07';
const BASE = 'https://www.axis-jp.net';
const IMAGES = [
  'traditional-sake-koji-craft-editorial-v1.png',
  'traditional-sake-community-editorial-v1.png',
];
const SOURCES = [
  'https://www.nta.go.jp/traditional_sake_making/index.htm',
  'https://www.nta.go.jp/taxes/sake/koujikin/02.htm',
  'https://ich.unesco.org/en/RL/traditional-knowledge-and-skills-of-sake-making-with-koji-mold-in-japan-01977',
  'https://www.kodansha.co.jp/book/products/0000419187',
];
const KEYWORDS = {
  ja: '伝統的酒造り, 麹, 杜氏, 蔵人, ユネスコ無形文化遺産, 国税庁, 日本文化',
  en: 'traditional sake-making, koji, toji, kurabito, UNESCO intangible cultural heritage, National Tax Agency, Japanese culture',
};

const read = (file) => fs.readFileSync(file, 'utf8');
const write = (file, value) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, value.replace(/\r?\n/g, '\r\n'), 'utf8');
};
const esc = (value) => value
  .replaceAll('&', '&amp;')
  .replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;')
  .replaceAll('"', '&quot;')
  .replaceAll("'", '&#x27;');

function frontmatter(file) {
  const block = read(file).match(/^---\s*\r?\n([\s\S]*?)\r?\n---/)[1];
  const value = (key) => block.match(new RegExp(`^${key}:\\s*"(.*)"$`, 'm'))?.[1];
  return {
    title: value('title'),
    description: value('description'),
    seoTitle: value('seoTitle') || value('title'),
  };
}

function content(lang) {
  const file = lang === 'ja' ? 'article-local-preview.html' : 'article-local-preview-en.html';
  let body = read(path.join(DRAFT, file)).match(/<div class="article-content">([\s\S]*?)<\/div><\/article>/)[1];
  for (const image of IMAGES) {
    body = body.replaceAll(`./${image}`, `/assets/images/articles/${SLUG}/${image}?v=20261207`);
  }
  return body;
}

function page(lang) {
  const isJapanese = lang === 'ja';
  const prefix = isJapanese ? '' : 'en/';
  const meta = frontmatter(path.join(DRAFT, isJapanese ? 'article.md' : 'article-en.md'));
  const url = `${BASE}/${prefix}articles/${SLUG}/`;
  const japaneseUrl = `${BASE}/articles/${SLUG}/`;
  const englishUrl = `${BASE}/en/articles/${SLUG}/`;
  const hero = `${BASE}/assets/images/articles/${SLUG}/${IMAGES[0]}?v=20261207`;
  const locale = isJapanese ? 'ja_JP' : 'en_US';
  const category = isJapanese
    ? "Robu's Selection / 日本文化"
    : "Robu's Selection / Japanese Culture";
  const disclosure = isJapanese
    ? '記事内にはAI生成の編集画像とアフィリエイトリンクを含みます。'
    : 'This article includes AI-generated editorial images and affiliate links.';
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: meta.title,
    description: meta.description,
    datePublished: DATE,
    dateModified: DATE,
    inLanguage: lang,
    mainEntityOfPage: url,
    image: IMAGES.map((image) => `${BASE}/assets/images/articles/${SLUG}/${image}`),
    isAccessibleForFree: true,
    author: { '@type': 'Person', name: 'ろぶー' },
    publisher: { '@type': 'Organization', name: 'ろぶーの気になる事', url: BASE },
    citation: SOURCES,
  };

  return `<!doctype html><html lang="${lang}" translate="no"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="google" content="notranslate"><meta name="robots" content="index,follow,max-image-preview:large"><meta name="referrer" content="strict-origin-when-cross-origin"><meta name="social:publish" content="false"><meta name="social:ai-image" content="true"><meta name="social:disclosure" content="${esc(disclosure)}">
<title>${esc(meta.seoTitle)}</title><meta name="description" content="${esc(meta.description)}"><meta name="keywords" content="${esc(KEYWORDS[lang])}"><link rel="canonical" href="${url}"><link rel="alternate" hreflang="ja" href="${japaneseUrl}"><link rel="alternate" hreflang="en" href="${englishUrl}"><link rel="alternate" hreflang="x-default" href="${japaneseUrl}">
<meta property="og:type" content="article"><meta property="og:locale" content="${locale}"><meta property="og:site_name" content="ろぶーの気になる事"><meta property="og:title" content="${esc(meta.title)}"><meta property="og:description" content="${esc(meta.description)}"><meta property="og:url" content="${url}"><meta property="og:image" content="${hero}"><meta property="og:image:alt" content="${esc(meta.title)}"><meta property="article:section" content="${esc(category)}"><meta property="article:published_time" content="${DATE}T00:00:00+09:00"><meta property="article:modified_time" content="${DATE}T00:00:00+09:00"><meta name="twitter:card" content="summary_large_image">
<link rel="stylesheet" href="/assets/css/contact-feedback-ees-standard.css?v=3" data-contact-feedback-style><link rel="stylesheet" href="/assets/css/draft-article-preview.css?v=20260930-publish-five-1"><link rel="stylesheet" href="/assets/css/robus-selection-theme.css?v=20261025-standard-5" data-robu-selection-theme><style>.robu-article-layout>main.draft-main{max-width:820px}article{overflow-wrap:anywhere}.article-content img{display:block;max-width:100%;width:auto;height:auto;margin:auto;border-radius:10px}.article-content>p>em{display:block;font-size:.9rem;line-height:1.7}</style><script type="application/ld+json">${JSON.stringify(schema)}</script><script defer src="/assets/js/shared-shell.js?v=20261126-article-language-stable"></script></head><body class="draft-preview selection-preview robus-selection-page robu-published-article"><main class="draft-main" data-contact-page><article><div class="robu-selection-label">Robu's Selection</div><div class="selection-subcategory" data-article-category>${esc(category)}</div><div class="article-content">${content(lang)}</div></article></main><script src="/assets/js/contact-feedback.js?v=20260907-1"></script></body></html>`;
}

const metadata = {
  ja: frontmatter(path.join(DRAFT, 'article.md')),
  en: frontmatter(path.join(DRAFT, 'article-en.md')),
};

for (const lang of ['ja', 'en']) {
  write(path.join(ROOT, ...(lang === 'ja' ? [] : ['en']), 'articles', SLUG, 'index.html'), page(lang));
}

const imageDir = path.join(ROOT, 'assets', 'images', 'articles', SLUG);
fs.mkdirSync(imageDir, { recursive: true });
for (const image of IMAGES) {
  fs.copyFileSync(path.join(DRAFT, image), path.join(imageDir, image));
}

const articleId = `${SLUG}-${DATE}`;
const indexPath = path.join(ROOT, 'index.html');
let index = read(indexPath);
if (!index.includes(articleId)) {
  const card = {
    id: articleId,
    date: DATE,
    dateLabel: '2026.12.07',
    category: "Robu's Selection / 日本文化",
    title: metadata.ja.title,
    digestTitle: metadata.ja.title,
    digestLead: metadata.ja.description,
    excerpt: metadata.ja.description,
    enTitle: metadata.en.title,
    enExcerpt: metadata.en.description,
    image: `assets/images/articles/${SLUG}/${IMAGES[0]}`,
    url: `/articles/${SLUG}/`,
    imageAlt: '木の麹室で職人が米麹を手入れする様子を表したAI生成の横長編集用イラスト',
  };
  index = index.replace('const articles = [', `const articles = [\n      ${JSON.stringify(card)},`);
  index = index.replace('const articleFilters = {', `const articleFilters = {\n      '${articleId}': ['selection'],`);
  write(indexPath, index);
}

const sitemapPath = path.join(ROOT, 'sitemap.xml');
let sitemap = read(sitemapPath);
if (!sitemap.includes(`${BASE}/articles/${SLUG}/`)) {
  const block = `<url><loc>${BASE}/articles/${SLUG}/</loc><lastmod>${DATE}</lastmod><xhtml:link rel="alternate" hreflang="ja" href="${BASE}/articles/${SLUG}/"/><xhtml:link rel="alternate" hreflang="en" href="${BASE}/en/articles/${SLUG}/"/><xhtml:link rel="alternate" hreflang="x-default" href="${BASE}/articles/${SLUG}/"/></url>\n<url><loc>${BASE}/en/articles/${SLUG}/</loc><lastmod>${DATE}</lastmod><xhtml:link rel="alternate" hreflang="ja" href="${BASE}/articles/${SLUG}/"/><xhtml:link rel="alternate" hreflang="en" href="${BASE}/en/articles/${SLUG}/"/><xhtml:link rel="alternate" hreflang="x-default" href="${BASE}/articles/${SLUG}/"/></url>\n`;
  write(sitemapPath, sitemap.replace('</urlset>', `${block}</urlset>`));
}

const htmlSitemapPath = path.join(ROOT, 'sitemap', 'index.html');
let htmlSitemap = read(htmlSitemapPath);
if (!htmlSitemap.includes(`/articles/${SLUG}/`)) {
  const items = `<ul><li><a href="/articles/${SLUG}/">${esc(metadata.ja.title)}</a></li><li><a href="/en/articles/${SLUG}/">${esc(metadata.en.title)}</a></li></ul>`;
  write(htmlSitemapPath, htmlSitemap.replace("<h2>Robu's Selection</h2>", `<h2>Robu's Selection</h2>${items}`));
}

write(path.join(ROOT, 'records', '2026', '12', '2026-12-07-traditional-sake-making-publication.md'), `# 伝統的酒造り記事 公開記録

- 公開日: 2026-12-07
- 原稿日: 2026-12-06
- 公開承認: ユーザーが購入欄を含む改訂版を全ページ確認後、明示的に公開承認
- 分類: Robu's Selection / 日本文化
- 日本語・英語: 承認済み原稿を変更せず使用
- 承認済み原稿SHA-256: 57ba9595455037593d95e132df6759bdd158425677c9b05b7e6fc57fd02b948d
- 承認済み英語原稿SHA-256: 29afb1bf4ae69690314a64760e50d164f7674906ea8545bd33db0bdc71a58ed9
- 画像: AI生成の編集用画像2枚。本文中に実物・現地写真ではない旨を明記
- アフィリエイト: 講談社ブルーバックス『最新 日本酒の科学 水・米・麹の伝統の技』のISBN一致導線をAmazon、楽天市場、Yahoo!ショッピングへ掲載し、通常テキストの広告表示を配置
- 公式・一次情報: 国税庁、UNESCO、講談社の4件
- SNS: 記事公開のみ。投稿は未承認のため公開メタデータを無効化
`);

for (const file of [indexPath, sitemapPath, htmlSitemapPath]) {
  write(file, read(file));
}

console.log('Published traditional sake-making production files');
