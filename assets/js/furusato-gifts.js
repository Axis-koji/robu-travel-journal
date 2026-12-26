(function () {
  'use strict';
  const gifts = {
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
      link_domain: link.hostname,
      page_language: document.documentElement.lang
    });
  }

  document.addEventListener('click', recordGiftClick);
  document.addEventListener('auxclick', recordGiftClick);
}());
