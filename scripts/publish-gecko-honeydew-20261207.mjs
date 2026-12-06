import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DRAFT = 'E:\\Documents\\Codex\\2026-08-01\\robuse-selection-drafts\\Draft\\2026-12-06\\2026-12-06-01-robu-kininaru-gecko-honeydew-v1';
const SLUG = 'gecko-planthopper-honeydew-madagascar';
const DATE = '2026-12-07';
const BASE = 'https://www.axis-jp.net';
const IMAGES = ['gecko-honeydew-editorial-v1.png', 'gecko-night-observation-editorial-v1.png'];
const SOURCES = [
  'https://www.kyoto-u.ac.jp/ja/research-news/2026-12-04',
  'https://doi.org/10.1002/ecy.70632',
];
const KEYWORDS = {
  ja: 'ヤモリ, ハゴロモ, 甘露, マダガスカル, 共生, 京都大学, Ecology',
  en: 'gecko, planthopper, honeydew, Madagascar, symbiosis, Kyoto University, Ecology',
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
    ? 'ろぶーの気になる事 / 科学・自然'
    : "Robu's Curiosities / Science & Nature";
  const disclosure = isJapanese
    ? '記事内にはAI生成の編集画像を含みます。アフィリエイトリンクはありません。'
    : 'This article includes AI-generated editorial images. It contains no affiliate links.';
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'Article',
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
<link rel="stylesheet" href="/assets/css/contact-feedback-ees-standard.css?v=3" data-contact-feedback-style><link rel="stylesheet" href="/assets/css/draft-article-preview.css?v=20260930-publish-five-1"><style>.robu-article-layout>main.draft-main{max-width:820px}article{overflow-wrap:anywhere}.article-content img{display:block;max-width:100%;width:auto;height:auto;margin:auto;border-radius:10px}.article-content>p>em{display:block;font-size:.9rem;line-height:1.7}</style><script type="application/ld+json">${JSON.stringify(schema)}</script><script defer src="/assets/js/shared-shell.js?v=20261126-article-language-stable"></script></head><body class="draft-preview robu-published-article"><main class="draft-main" data-contact-page><article><div class="selection-subcategory" data-article-category>${esc(category)}</div><div class="article-content">${content(lang)}</div></article></main><script src="/assets/js/contact-feedback.js?v=20260907-1"></script></body></html>`;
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
for (const image of IMAGES) fs.copyFileSync(path.join(DRAFT, image), path.join(imageDir, image));

const articleId = `${SLUG}-${DATE}`;
const indexPath = path.join(ROOT, 'index.html');
let index = read(indexPath);
if (!index.includes(articleId)) {
  const card = {
    id: articleId,
    date: DATE,
    dateLabel: '2026.12.07',
    category: 'ろぶーの気になる事 / 科学・自然',
    title: metadata.ja.title,
    digestTitle: metadata.ja.title,
    digestLead: metadata.ja.description,
    excerpt: metadata.ja.description,
    enTitle: metadata.en.title,
    enExcerpt: metadata.en.description,
    image: `assets/images/articles/${SLUG}/${IMAGES[0]}`,
    url: `/articles/${SLUG}/`,
    imageAlt: 'マダガスカルの乾燥林でヤモリがハゴロモの甘露を舐める様子を表したAI生成の横長編集用イラスト',
  };
  index = index.replace('const articles = [', `const articles = [\n      ${JSON.stringify(card)},`);
  index = index.replace('const articleFilters = {', `const articleFilters = {\n      '${articleId}': [],`);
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
  write(htmlSitemapPath, htmlSitemap.replace('<h2>AI・テクノロジー</h2>', `<h2>AI・テクノロジー</h2>${items}`));
}

write(path.join(ROOT, 'records', '2026', '12', '2026-12-07-gecko-honeydew-publication.md'), `# ヤモリとハゴロモの甘露記事 公開記録

- 公開日: 2026-12-07
- 原稿日: 2026-12-06
- 公開承認: ユーザーが完成プレビュー版を明示的に公開承認
- 分類: ろぶーの気になる事 / 科学・自然
- 日本語・英語: 承認済み原稿を変更せず使用
- 承認済み原稿SHA-256: 48c885d9ebc66bb0ccb61a0140563fe3b5a1f8c36c147e537b6f1c8b802e44e0
- 承認済み英語原稿SHA-256: 38b922c5c5bdb99909fcf52e4c048a6e574c9f17f28a38aff1d0318ebfa8c70b
- 画像: AI生成の編集用画像2枚。本文中に実物・現地写真ではない旨を明記
- アフィリエイト: なし
- 公式・一次情報: 京都大学研究成果ニュースとEcology論文DOIの2件
- SNS: 記事公開のみ。投稿は未承認のため公開メタデータを無効化
`);

for (const file of [indexPath, sitemapPath, htmlSitemapPath]) write(file, read(file));

console.log('Published gecko honeydew production files');
