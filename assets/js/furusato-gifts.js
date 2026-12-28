(function () {
  'use strict';
  const gifts = {
    B0GS51M77S: 'scallop',
    B0GT8SHQFD: 'roastbeef',
    B0DNZDS5J4: 'karatsu',
    B0FP2NBYF8: 'koshihikari',
    B0DQ566VRD: 'negitoro',
    B0DMLJDJG6: 'muscat',
    B0DL5S8W5J: 'isumi',
    B0DNMBFVMK: 'katsuo',
    B0DP47LF36: 'box_tissue',
    B0F3WZLJ2H: 'unagi',
    B07SJ4GZ2S: 'shrimp',

    B0BTLHNCK1: 'gyutan',
    B0HGFLFSST: 'ginzake',
    B0DJQVTWDY: 'gyoza',
    B0GGPZ43F7: 'rice',
    B0DNFM8MBW: 'hamburg',
    B0DMV7L1Q1: 'amaou',
    B0DKWYYK87: 'peach',
    B0FNW7JSW5: 'tissue',
    B0C23Z912K: 'packrice',
    B0DP7H7TRT: 'porkcurry'
  };

  function recordGiftClick(event) {
    if (event.type === 'auxclick' && event.button !== 1) return;
    const link = event.target.closest('.video-gifts a[data-product]');
    if (!link || typeof window.gtag !== 'function') return;
    const id = link.dataset.product;
    if (!Object.hasOwn(gifts, id)) return;
    try {
      if (localStorage.getItem('robu_google_consent_v1') !== 'granted') return;
    } catch {
      return;
    }
    window.gtag('event', 'furusato_' + gifts[id] + '_click', {
      item_id: id,
      gift_section: link.closest('section').getAttribute('aria-labelledby'),
      link_domain: link.hostname,
      page_language: document.documentElement.lang
    });
  }

  document.addEventListener('click', recordGiftClick);
  document.addEventListener('auxclick', recordGiftClick);
}());
