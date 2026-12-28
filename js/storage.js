// ── يومي — Storage & Security Layer ── localStorage + Supabase
// ── Security helpers ──────────────────────────────────────────────
const esc = s => String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#x27;');
// Only allow base64 data URLs and https for images — blocks javascript: protocol
// Validate the whole URL; escape at HTML attribute insertion boundaries.
const safeImageUrl = src => {
  if(typeof src !== 'string') return '';
  if(/^data:image\/(?:png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(src)) return src;
  try {
    const u = new URL(src);
    return u.protocol === 'https:' && !u.username && !u.password ? u.href : '';
  } catch { return ''; }
};
const safeImgSrc = src => esc(safeImageUrl(src));
const sanitizeText = (s,max=200) => { if(typeof s!=='string')return''; return s.trim().replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g,'').slice(0,max); };
const sanitizeInt  = (v,min,max) => { const n=parseInt(v,10); return Number.isFinite(n)?Math.max(min,Math.min(max,n)):null; };
const MAX_PAYLOAD  = 200*1024;
const guardStr     = v => { try { const j=JSON.stringify(v); return typeof j !== 'string' || j.length>MAX_PAYLOAD?null:j; } catch { return null; } };
const RATE = { data:{max:120,w:60000}, auth:{max:10,w:15*60000} };
const _rl  = {};
const checkRL = (key,tier='data') => {
  const c=RATE[tier]||RATE.data, now=Date.now();
  _rl[key]=(_rl[key]||[]).filter(x=>now-x<c.w);
  if(_rl[key].length>=c.max){return{ok:false,wait:Math.ceil((c.w-(now-_rl[key][0]))/1000)};}
  _rl[key].push(now); return{ok:true};
};

// ── DOM helpers ───────────────────────────────────────────────────
const $ = id => document.getElementById(id);
const qs = s => document.querySelector(s);
const qsa = s => document.querySelectorAll(s);

// ── Supabase ──────────────────────────────────────────────────────
const SUPA_URL = atob('aHR0cHM6Ly94cXhjZWN1aG90dXdtcHp4YmZ4cS5zdXBhYmFzZS5jbw==');
// publishable anon key — obfuscated (client-side, same level as URL)
const SUPA_KEY = atob('c2JfcHVibGlzaGFibGVfSzRBVFBnaG1SZWRVRDNKeGo1b1hkQV9tenotN0JlNA==');
let _supa = null;
try {
  _supa = window.supabase.createClient(SUPA_URL, SUPA_KEY, {
    auth: {
      persistSession: true,      // يحفظ الجلسة في localStorage
      autoRefreshToken: true,    // يجدد التوكن تلقائياً قبل انتهاؤه
      detectSessionInUrl: true   // يكتشف الجلسة من رابط magic link
    }
  });
} catch(e) {}

const USER_KEY = (()=>{
  const K='zn_uid_v3'; let uid=localStorage.getItem(K);
  if(!uid){uid='u_'+Math.random().toString(36).slice(2)+Date.now().toString(36);localStorage.setItem(K,uid);}
  return uid;
})();

// Logical cloud keys remain unchanged. Only local keys are account scoped.
const validDataKey = k => typeof k === 'string' && (/^zn_day_\d{4}-\d{2}-\d{2}$/.test(k) || /^zn_cfg_[A-Za-z0-9_-]+$/.test(k));
const isScopedKey = k => validDataKey(k) || k === 'zn_audit';
const scopePrefix = id => 'adaa_v4:' + encodeURIComponent(id || 'guest') + ':';
let _storageOwner = null;
let currentSupaUser = null;
let _customAvatarUrl = null;
let _syncPaused = true;
const _fbTimers = Object.create(null);

const physicalKey = (k, owner = _storageOwner) => isScopedKey(k) ? scopePrefix(owner) + k : k;
const migrateLegacyStorage = () => {
  try {
    const oldOwner = localStorage.getItem('zn_active_user') || null;
    const keys = Array.from({length:localStorage.length}, (_,i)=>localStorage.key(i)).filter(isScopedKey);
    // A previous authenticated account's cache must never become guest data.
    for (const k of keys) {
      const dst = physicalKey(k, oldOwner);
      if(localStorage.getItem(dst) === null) localStorage.setItem(dst, localStorage.getItem(k));
      localStorage.removeItem(k); // only after successful copy or an existing scoped copy
    }
    localStorage.removeItem('zn_active_user');
  } catch(e) { console.warn('Local cache migration incomplete', e); }
};
migrateLegacyStorage();

const LS = {
  get(k, def=null) {
    try { const v=localStorage.getItem(physicalKey(k)); return v!==null?JSON.parse(v):def; } catch { return def; }
  },
  set(k, v) {
    try {
      const s = JSON.stringify(v);
      if(typeof s !== 'string' || s.length>MAX_PAYLOAD) return false;
      localStorage.setItem(physicalKey(k),s); return true;
    } catch(e) {
      if(e && (e.name==='QuotaExceededError'||e.name==='NS_ERROR_DOM_QUOTA_REACHED'||e.code===22) && typeof showToast==='function') {
        showToast(typeof lang!=='undefined'&&lang==='ar'?'⚠️ التخزين ممتلئ — احذف بعض البيانات القديمة':'⚠️ Storage full — delete some old data');
      }
      console.warn('Local cache write failed',e); return false;
    }
  },
  del(k) { try { localStorage.removeItem(physicalKey(k)); return true; } catch { return false; } },
  keys(prefix) {
    try {
      const p = scopePrefix(_storageOwner);
      return Array.from({length:localStorage.length},(_,i)=>localStorage.key(i))
        .filter(k=>k && k.startsWith(p+prefix)).map(k=>k.slice(p.length));
    } catch { return []; }
  }
};

const cancelPendingSync = () => {
  for(const k of Object.keys(_fbTimers)) {
    clearTimeout(_fbTimers[k].timer);
    delete _fbTimers[k];
  }
};
const setStorageOwner = owner => {
  owner = owner || null;
  if(owner !== _storageOwner) {
    cancelPendingSync();
    _storageOwner = owner;
  }
};
const isCurrentOwner = owner => !!owner && currentSupaUser?.id === owner && _storageOwner === owner;

// Snapshot both the value and its owner when scheduling. Never retarget a queued write.
const fbSync = (lsKey, value) => {
  if(!_supa || _syncPaused || !isCurrentOwner(currentSupaUser?.id) || !validDataKey(lsKey)) return;
  const serialized = guardStr(value);
  if(serialized === null) return;
  const old = _fbTimers[lsKey];
  if(old) clearTimeout(old.timer);
  const entry = { owner:currentSupaUser.id, value:serialized, timer:null, inFlight:null };
  _fbTimers[lsKey]=entry;
  entry.timer=setTimeout(async ()=>{
    if(_fbTimers[lsKey] !== entry || !isCurrentOwner(entry.owner)) return;
    try {
      entry.inFlight = Promise.resolve(_supa.from('user_data').upsert(
        {user_id:entry.owner,key:lsKey,value:entry.value,updated_at:new Date().toISOString()},
        {onConflict:'user_id,key'}
      ));
      const {error} = await entry.inFlight;
      if(error) throw error;
      if(_fbTimers[lsKey] === entry) delete _fbTimers[lsKey];
    } catch(e) { console.warn('Cloud sync failed; local copy retained',e); }
    finally { entry.inFlight = null; }
  },600);
};
const cancelKeySync = k => {
  const entry = _fbTimers[k];
  if(entry) { clearTimeout(entry.timer); delete _fbTimers[k]; }
  return entry?.inFlight;
};

const saveDay = (dateKey) => {
  const lk = `zn_day_${dateKey}`;
  if(!LS.set(lk, dayCache[dateKey])) return;
  if(currentSupaUser) fbSync(lk, dayCache[dateKey]);
  else nudgeSignIn();
};

// Nudge guest users to sign in (max once per session)
let _nudgedSignIn = false;
const nudgeSignIn = () => {
  if(_nudgedSignIn || currentSupaUser) return;
  _nudgedSignIn = true;
  setTimeout(()=>{
    const toast = document.getElementById('toast');
    if(!toast) return;
    toast.textContent = '';
    const span = document.createElement('span');
    span.textContent = lang==='ar' ? 'سجّل دخولك لحفظ بياناتك ☁️' : 'Sign in to save your data ☁️';
    const btn = document.createElement('button');
    btn.textContent = lang==='ar' ? 'سجّل' : 'Sign In';
    btn.style.cssText = 'margin-left:.6rem;background:rgba(255,255,255,.2);border:none;border-radius:5px;padding:.15rem .5rem;cursor:pointer;font-family:inherit;font-size:.78rem;font-weight:700;color:inherit;';
    btn.onclick = () => openAuthModal();
    toast.appendChild(span);
    toast.appendChild(btn);
    toast.style.opacity = '1';
    toast.style.transform = 'translateX(-50%) translateY(0)';
    setTimeout(()=>{ toast.style.opacity='0'; toast.style.transform='translateX(-50%) translateY(80px)'; toast.textContent=''; }, 4000);
  }, 800);
};

const saveCfg = (key, val) => {
  const lk = `zn_cfg_${key}`;
  if(LS.set(lk, val) && currentSupaUser) fbSync(lk, val);
};

const loadCfg = (key, def) => LS.get(`zn_cfg_${key}`, def);
