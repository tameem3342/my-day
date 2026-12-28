// ── يومي — Early init: anti-clickjacking + language direction ──
// Runs BEFORE page renders to prevent flash of wrong layout
(function(){
  // ── Anti-clickjacking: escape if embedded in iframe ──
  if(window.self !== window.top) {
    try { window.top.location = window.self.location; } catch(e) {}
    document.addEventListener('DOMContentLoaded', function() {
      if(document.body) document.body.textContent = 'This page cannot be embedded.';
    });
  }
  // ── Language init ──
  try {
    var l = JSON.parse(localStorage.getItem('adaa_v4:guest:zn_cfg_lang') || '"ar"');
    var h = document.documentElement;
    h.setAttribute('lang', l === 'en' ? 'en' : 'ar');
    h.setAttribute('dir',  l === 'en' ? 'ltr' : 'rtl');
  } catch(e) {}
})();
