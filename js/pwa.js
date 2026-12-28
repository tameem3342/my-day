// ── يومي — PWA: Install banner, Service Worker, background sync
// ── PWA Install Banner ────────────────────────────────────────────
function dismissPWABanner(permanent) {
  const banner = document.getElementById('pwaBanner');
  if(banner) banner.style.display = 'none';
  if(permanent) localStorage.setItem('pwa_banner_dismissed','1');
}

function initPWABanner() {
  // Don't show if: already installed as PWA, already dismissed, or not iOS Safari
  const isStandalone = window.navigator.standalone === true;
  const isDismissed  = localStorage.getItem('pwa_banner_dismissed');
  const isIOS        = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const isSafari     = /safari/i.test(navigator.userAgent) && !/chrome|crios|fxios/i.test(navigator.userAgent);

  if(!isStandalone && !isDismissed && isIOS && isSafari) {
    setTimeout(() => {
      const b = document.getElementById('pwaBanner');
      if(b) b.style.display = 'block';
    }, 8000); // show after 8s so page loads first
  }
}

// ── Service Worker Registration ──────────────────────────────────
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    // Only register SW if the file actually exists (avoids 404 errors when running locally)
    fetch('sw.js', { method: 'HEAD' }).then(r => {
      if(r.ok) navigator.serviceWorker.register('sw.js').catch(() => {});
    }).catch(() => {});
    initPWABanner();
  });
}

async function flushPendingSync() {
  const owner = currentSupaUser?.id;
  if(!_supa || _syncPaused || !isCurrentOwner(owner)) return;
  const pending = Object.entries(_fbTimers).filter(([,entry])=>entry.owner===owner);
  if(!pending.length) return;
  try {
    const {data,error} = await _supa.auth.getSession();
    const session = data?.session;
    if(error || session?.user?.id!==owner || !session.access_token || !isCurrentOwner(owner)) return;
    for(const [k,entry] of pending) {
      if(_fbTimers[k]!==entry || !isCurrentOwner(owner) || entry.inFlight) continue;
      clearTimeout(entry.timer);
      const body=JSON.stringify([{user_id:owner,key:k,value:entry.value,updated_at:new Date().toISOString()}]);
      // Never fall back to an unauthenticated token.
      try {
        entry.inFlight=fetch(`${SUPA_URL}/rest/v1/user_data?on_conflict=user_id%2Ckey`,{
          method:'POST',keepalive:true,headers:{
            'Content-Type':'application/json','apikey':SUPA_KEY,
            'Authorization':'Bearer '+session.access_token,'Prefer':'resolution=merge-duplicates'
          },body
        });
        const response=await entry.inFlight;
        if(response.ok && _fbTimers[k]===entry) delete _fbTimers[k];
      } catch(e) { console.warn('Background sync failed; local copy retained',e); }
      finally { entry.inFlight=null; }
    }
  } catch(e) { console.warn('Could not flush authenticated sync',e); }
}

// Flush when tab goes to background (more reliable than beforeunload on mobile)
// Redraw weight chart on resize
let _wtResizeT = null;
window.addEventListener('resize', () => {
  clearTimeout(_wtResizeT);
  _wtResizeT = setTimeout(() => { if(weightLog.length) drawWeightLineChart(weightLog); }, 200);
});

document.addEventListener('visibilitychange', () => {
  if(document.visibilityState === 'hidden') flushPendingSync();
});
// Also flush on beforeunload (desktop)
window.addEventListener('beforeunload', flushPendingSync);
