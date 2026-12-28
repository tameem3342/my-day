// ── يومي — Settings, Section Management, Session & Security
// ── Section Visibility ───────────────────────────────────────────
const SECTIONS = {
  habits:   { id:'sectionHabits',   label:{ en:'Daily Habits',    ar:'العادات اليومية' } },
  steps:    { id:'sectionSteps',    label:{ en:'Daily Steps',     ar:'الخطوات اليومية' } },
  calories: { id:'sectionCalories', label:{ en:'Calorie Tracker', ar:'تتبع السعرات' } },
  notes:    { id:'sectionNotes',    label:{ en:'Day Notes',       ar:'الملاحظات' } },
  wpplanner:{ id:'sectionWorkoutPlanner', label:{ en:'Workout Schedule', ar:'جدول التمرين' } },
  wplog:    { id:'sectionWorkoutLog',     label:{ en:'Exercise Log',     ar:'سجل التمارين' } },
  weight:   { id:'sectionWeight',         label:{ en:'Body Weight',           ar:'الوزن' } },
  calcal:   { id:'sectionCalCalc',        label:{ en:'Calorie Calculator',    ar:'حاسبة السعرات' } },
  water:    { id:'sectionWater',          label:{ en:'Water Intake',          ar:'شرب الماء' } },
  exlib:    { id:'sectionExLib',          label:{ en:'Exercise Library',      ar:'مكتبة التمارين' } },
  whistory: { id:'sectionWorkoutHistory', label:{ en:'Workout History',        ar:'السجل التاريخي' } },
};

const TODAY_SECTION_KEYS = ['habits','steps','calories','notes'];
const WORKOUT_SECTION_KEYS = ['wpplanner','wplog','weight','calcal','water','exlib','whistory'];
const DEFAULT_SECTIONS_ORDER = [...TODAY_SECTION_KEYS];
let sectionsOrder = [...DEFAULT_SECTIONS_ORDER]; // ordered list of section keys
let hiddenSections = []; // array of section keys currently hidden

const loadHiddenSections = () => {
  hiddenSections = loadCfg('hiddenSections', ['water']); // water hidden by default
  const saved = loadCfg('sectionsOrder', null);
  if(saved && Array.isArray(saved)) {
    // Merge: keep saved order, append any new sections at end
    sectionsOrder = [...saved.filter(k => SECTIONS[k]), ...DEFAULT_SECTIONS_ORDER.filter(k => !saved.includes(k))];
  } else {
    sectionsOrder = [...DEFAULT_SECTIONS_ORDER];
  }
};

const saveHiddenSections = () => {
  saveCfg('hiddenSections', hiddenSections);
};

const saveSectionsOrder = () => {
  saveCfg('sectionsOrder', sectionsOrder);
};

const applyHiddenSections = () => {
  // Apply visibility
  Object.entries(SECTIONS).forEach(([key, sec]) => {
    const el = $(sec.id);
    if(!el) return;
    el.style.display = hiddenSections.includes(key) ? 'none' : '';
  });
  // Apply DOM order within each column
  _applySectionsOrder();
  adaaApplyPersonalization();
};

// Reorder the actual section cards in the DOM to match sectionsOrder
const _applySectionsOrder = () => {
  const leftCol  = document.getElementById('todayColLeft');
  const rightCol = document.getElementById('todayColRight');
  if(!leftCol || !rightCol) return;

  sectionsOrder.filter(k => TODAY_SECTION_KEYS.includes(k)).forEach(key => {
    const sec = SECTIONS[key];
    if(!sec) return;
    const el = $(sec.id);
    if(!el) return;
    const targetCol = (key === 'notes') ? rightCol : leftCol;
    targetCol.appendChild(el);
  });
};

const hideSection = key => {
  if(!hiddenSections.includes(key)) hiddenSections.push(key);
  saveHiddenSections();
  applyHiddenSections();
  renderQuickFills();
  const lbl = SECTIONS[key]?.label[lang] || key;
  showToast(`${lbl} ${lang==='ar'?'مخفي — اضغط ☰ لإرجاعه':'hidden — tap ☰ to restore'}`);
};

const restoreSection = key => {
  hiddenSections = hiddenSections.filter(k => k !== key);
  saveHiddenSections();
  applyHiddenSections();
  renderQuickFills();
};

// ── Manage Sections panel (rendered inline above calendar) ────────
// ── Quick Nav Drawer ──────────────────────────────────────────────


const SECTION_ICONS = {
  habits:   '•', steps:    '•', calories: '•', notes:    '•',
  wpplanner:'•', wplog:    '•', weight:   '•', calcal:   '•',
  water:    '•', exlib:    '•'
};
const SECTION_TAB = {
  habits:'today', steps:'today', calories:'today', notes:'today',
  wpplanner:'workout', wplog:'workout', weight:'workout', calcal:'workout',
  water:'workout', exlib:'workout'
};

// ── Sections Toggle Drawer ────────────────────────────────────────
function openQuickNav() {
  if(document.getElementById('quickNavDrawer')) { closeQuickNav(); return; }

  if(!document.getElementById('quickNavStyle')) {
    const style = document.createElement('style');
    style.id = 'quickNavStyle';
    style.textContent = `
      @keyframes slideInRight { from{transform:translateX(100%)} to{transform:translateX(0)} }
      #quickNavDrawer .qnav-row { display:flex;align-items:center;gap:.75rem;padding:.65rem 1rem;border-bottom:1px solid var(--border); }
      #quickNavDrawer .qnav-group-lbl { font-size:.6rem;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:var(--text3);padding:.7rem 1rem .3rem; }
      #quickNavOverlay { position:fixed;inset:0;z-index:998;background:rgba(0,0,0,.4);backdrop-filter:blur(2px); }
    `;
    document.head.appendChild(style);
  }

  const overlay = document.createElement('div');
  overlay.id = 'quickNavOverlay';
  overlay.addEventListener('click', closeQuickNav);
  document.body.appendChild(overlay);

  const drawer = document.createElement('div');
  drawer.id = 'quickNavDrawer';
  drawer.style.cssText = `position:fixed;top:0;right:0;bottom:0;z-index:999;width:min(280px,82vw);background:var(--surface);border-left:1px solid var(--border);box-shadow:-8px 0 32px rgba(0,0,0,.35);display:flex;flex-direction:column;animation:slideInRight .2s cubic-bezier(.4,0,.2,1);overflow:hidden;`;

  const ALL_GROUPS = [
    { labelAr:'اليوم', labelEn:'Today', keys:[...TODAY_SECTION_KEYS] },
    { labelAr:'التمرين', labelEn:'Workout', keys:[...WORKOUT_SECTION_KEYS] }
  ];

  const EYE_ON  = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>`;
  const EYE_OFF = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19m-6.72-1.07a3 3 0 11-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>`;

  const ICONS = { habits:'•',steps:'•',calories:'•',notes:'•',wpplanner:'•',wplog:'•',weight:'•',calcal:'•',water:'•',exlib:'•' };

  let rowsHTML = '';
  ALL_GROUPS.forEach(grp => {
    rowsHTML += `<div class="qnav-group-lbl">${lang==='ar'?grp.labelAr:grp.labelEn}</div>`;
    grp.keys.forEach(key => {
      const sec = SECTIONS[key]; if(!sec) return;
      const hidden = hiddenSections.includes(key);
      const lbl = sec.label[lang] || key;
      rowsHTML += `<div class="qnav-row">
        <span style="font-size:1.05rem;width:22px;text-align:center;flex-shrink:0;">${ICONS[key]||'•'}</span>
        <span style="flex:1;font-size:.86rem;font-weight:500;color:${hidden?'var(--text3)':'var(--text)'};">${lbl}</span>
        <button class="qnav-eye" data-key="${key}" style="background:none;border:none;cursor:pointer;color:${hidden?'var(--text3)':'var(--accent)'};padding:.3rem;display:flex;align-items:center;border-radius:7px;">
          ${hidden ? EYE_ON : EYE_OFF}
        </button>
      </div>`;
    });
  });

  drawer.innerHTML = `
    <div style="display:flex;align-items:center;justify-content:space-between;padding:.85rem 1rem .65rem;border-bottom:1px solid var(--border);flex-shrink:0;">
      <span style="font-size:.9rem;font-weight:700;color:var(--text);">${lang==='ar'?'الأقسام':'Sections'}</span>
      <button id="qnavCloseBtn" style="background:none;border:none;cursor:pointer;color:var(--text3);padding:.2rem;display:flex;align-items:center;">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
      </button>
    </div>
    <div style="overflow-y:auto;flex:1;">${rowsHTML}</div>
  `;

  document.body.appendChild(drawer);

  document.getElementById('qnavCloseBtn').addEventListener('click', closeQuickNav);

  drawer.querySelectorAll('.qnav-eye').forEach(btn => {
    btn.addEventListener('click', e => {
      e.stopPropagation();
      const key = btn.dataset.key;
      if(hiddenSections.includes(key)) restoreSection(key); else hideSection(key);
      // Refresh drawer
      closeQuickNav(); openQuickNav();
    });
  });
}

function closeQuickNav() {
  document.getElementById('quickNavDrawer')?.remove();
  document.getElementById('quickNavOverlay')?.remove();
}


// ── Settings Modal ────────────────────────────────────────────────

function openSettingsModal() {
  const modal = document.getElementById('settingsModal');
  modal.style.display = 'flex';
  refreshSettingsAvatar();
  applySettingsLang();
  const googleBtn = document.getElementById('settingsGoogleAvatarBtn');
  if(googleBtn) {
    const hasGoogle = currentSupaUser?.app_metadata?.provider === 'google' ||
                      currentSupaUser?.user_metadata?.avatar_url ||
                      currentSupaUser?.user_metadata?.picture;
    googleBtn.style.display = hasGoogle ? 'flex' : 'none';
  }
  const removeBtn = document.getElementById('settingsRemoveAvatarBtn');
  if(removeBtn) removeBtn.style.display = _customAvatarUrl ? 'block' : 'none';
  document.removeEventListener('click', _settingsOutsideClick);
  setTimeout(() => document.addEventListener('click', _settingsOutsideClick), 50);
}

function closeSettingsModal() {
  document.getElementById('settingsModal').style.display = 'none';
  document.removeEventListener('click', _settingsOutsideClick);
}

function _settingsOutsideClick(e) {
  const modal = document.getElementById('settingsModal');
  const btn   = document.getElementById('settingsHeaderBtn');
  const inner = modal?.querySelector('div');
  if(modal && modal.style.display !== 'none'
     && !inner?.contains(e.target)
     && e.target !== btn && !btn?.contains(e.target)) {
    closeSettingsModal();
  }
}

function refreshSettingsAvatar() {
  const preview = document.getElementById('settingsAvatarPreview');
  const nameEl  = document.getElementById('settingsAvatarName');
  if(!preview) return;
  const avatarSrc = _customAvatarUrl
    || currentSupaUser?.user_metadata?.avatar_url
    || currentSupaUser?.user_metadata?.picture
    || null;
  if(avatarSrc) {
    preview.innerHTML = `<img src="${safeImgSrc(avatarSrc)}" referrerpolicy="no-referrer" style="width:100%;height:100%;object-fit:cover;" onerror="this.parentElement.textContent='👤'"/>`;
    if(nameEl) nameEl.textContent = lang==='ar'?'الصورة الشخصية':'Profile photo';
  } else if(currentSupaUser) {
    const n = currentSupaUser.user_metadata?.full_name?.charAt(0) || currentSupaUser.email?.charAt(0) || '?';
    preview.textContent = n.toUpperCase();
    preview.style.fontSize = '1.5rem';
    if(nameEl) nameEl.textContent = lang==='ar'?'الأحرف الأولى':'Initials';
  } else {
    preview.textContent = '👤';
    if(nameEl) nameEl.textContent = lang==='ar'?'لا توجد صورة':'No photo';
  }
}

function useGoogleAvatar() {
  const url = currentSupaUser?.user_metadata?.avatar_url || currentSupaUser?.user_metadata?.picture;
  if(!url) { showToast(lang==='ar'?'لا توجد صورة Google':'No Google avatar found'); return; }
  _customAvatarUrl = null;
  saveCfg('customAvatar', null);
  updateHeaderAvatar(url);
  refreshSettingsAvatar();
  document.getElementById('settingsRemoveAvatarBtn').style.display = 'none';
  showToast(lang==='ar'?'✅ تم استخدام صورة Google':'✅ Using Google photo');
}

function handleSettingsAvatarUpload(e) {
  const file = e.target.files[0]; if(!file) return;
  const ALLOWED_IMG_TYPES = ['image/jpeg','image/png','image/webp','image/gif'];
  if(!ALLOWED_IMG_TYPES.includes(file.type)) { showToast(lang==='ar'?'يُسمح بـ JPG، PNG، WEBP، GIF فقط':'Only JPG, PNG, WEBP, GIF allowed'); e.target.value=''; return; }
  if(file.size > 5*1024*1024) { showToast(lang==='ar'?'الصورة كبيرة جداً (الحد 5 ميغا)':'Image too large (max 5 MB)'); e.target.value=''; return; }
  const reader = new FileReader();
  reader.onload = ev => {
    const img = new Image();
    img.onload = () => {
      const MAX = 800;
      let w = img.width, h = img.height;
      if(w > MAX || h > MAX) {
        if(w > h) { h = Math.round(h * MAX / w); w = MAX; }
        else       { w = Math.round(w * MAX / h); h = MAX; }
      }
      const canvas = document.createElement('canvas');
      canvas.width = w; canvas.height = h;
      canvas.getContext('2d').drawImage(img, 0, 0, w, h);
      const compressed = canvas.toDataURL('image/jpeg', 0.82);
      _customAvatarUrl = compressed;
      saveCfg('customAvatar', compressed);
      updateHeaderAvatar(compressed);
      refreshSettingsAvatar();
      document.getElementById('settingsRemoveAvatarBtn').style.display = 'block';
      showToast(lang==='ar'?'✅ تم حفظ الصورة':'✅ Avatar saved');
    };
    img.src = ev.target.result;
  };
  reader.readAsDataURL(file);
  e.target.value = '';
}

function removeAvatar() {
  _customAvatarUrl = null;
  saveCfg('customAvatar', null);
  const googleUrl = currentSupaUser?.user_metadata?.avatar_url || currentSupaUser?.user_metadata?.picture || null;
  updateHeaderAvatar(googleUrl);
  refreshSettingsAvatar();
  document.getElementById('settingsRemoveAvatarBtn').style.display = 'none';
  showToast(lang==='ar'?'تم حذف الصورة الشخصية':'Avatar removed');
}

function updateHeaderAvatar(url) {
  const btn = document.getElementById('authHeaderBtn');
  if(!btn) return;
  let el = document.getElementById('headerAvatar');
  url=safeImageUrl(url);
  if(url) {
    if(!el || el.tagName!=='IMG') {
      if(el) el.remove();
      el = document.createElement('img');
      el.id = 'headerAvatar';
      el.setAttribute('referrerpolicy', 'no-referrer');
      el.style.cssText = 'width:26px;height:26px;border-radius:50%;object-fit:cover;flex-shrink:0;border:1.5px solid var(--border2);';
      el.onerror = () => { el.style.display='none'; };
      btn.prepend(el);
    }
    el.src = url; el.style.display = '';
    btn.style.padding = '.3rem .6rem';
  } else {
    if(el) el.remove();
    btn.style.padding = '.38rem .75rem';
  }
}

function applySettingsLang() {
  adaaUpdateSettingsLabels();
  const _s = (id, ar, en) => { const el=document.getElementById(id); if(el) el.textContent=lang==='ar'?ar:en; };
  _s('settingsModalTitle',      'الإعدادات',                         'Settings');
  _s('settingsAvatarLabel',     'الصورة الشخصية',                    'Profile Photo');
  _s('settingsAvatarSub',       'ارفع صورة أو استخدم صورة Google',   'Upload a photo or use Google');
  _s('settingsGoogleAvatarLbl', 'استخدام صورة Google',               'Use Google photo');
  _s('settingsUploadAvatarLbl', 'رفع صورة من الجهاز',                'Upload from device');
  _s('settingsRemoveAvatarLbl', 'حذف الصورة الشخصية',                'Remove photo');
  _s('settingsUsernameLabel',   'الاسم في التحية',                   'Display Name');
  _s('settingsUsernameSub',     'يظهر بجانب تحية الصباح',            'Shown next to your greeting');
  _s('settingsUsernameSave',    'حفظ',                               'Save');
  const unameInp = document.getElementById('settingsUsernameInput');
  if(unameInp) {
    unameInp.placeholder = lang==='ar' ? 'اسمك…' : 'Your name…';
    unameInp.value = loadCfg('displayName', '');
  }
  _s('settingsLangLabel',       'اللغة',                             'Language');
  _s('settingsSignOutLbl',      currentSupaUser?'تسجيل الخروج':'تسجيل الدخول', currentSupaUser?'Sign out':'Sign in');
  const arBtn = document.getElementById('settingsLangAR');
  const enBtn = document.getElementById('settingsLangEN');
  if(arBtn) { arBtn.style.background=lang==='ar'?'var(--accent)':'var(--surface2)'; arBtn.style.color=lang==='ar'?'var(--accent-fg)':'var(--text)'; arBtn.style.borderColor=lang==='ar'?'var(--accent)':'var(--border)'; }
  if(enBtn) { enBtn.style.background=lang==='en'?'var(--accent)':'var(--surface2)'; enBtn.style.color=lang==='en'?'var(--accent-fg)':'var(--text)'; enBtn.style.borderColor=lang==='en'?'var(--accent)':'var(--border)'; }
}

// ── Username save ────────────────────────────────────────────────
function saveDisplayName() {
  const inp = document.getElementById('settingsUsernameInput');
  if(!inp) return;
  const val = sanitizeText(inp.value.trim(), 30);
  saveCfg('displayName', val);
  // Update greeting immediately
  const nameEl = document.getElementById('greetingName');
  if(nameEl) nameEl.textContent = val ? ` ${val}` : '';
  showToast(val ? (lang==='ar' ? `✅ تم حفظ الاسم: ${val}` : `✅ Name saved: ${val}`) : (lang==='ar'?'تم حذف الاسم':'Name cleared'));
}
window.saveDisplayName = saveDisplayName;

window.openSettingsModal  = openSettingsModal;
window.closeSettingsModal = closeSettingsModal;
window.useGoogleAvatar    = useGoogleAvatar;
window.handleSettingsAvatarUpload = handleSettingsAvatarUpload;
window.removeAvatar       = removeAvatar;

window.openQuickNav  = openQuickNav;
window.closeQuickNav = closeQuickNav;

// Wire up the sections button
const _secBtn = document.getElementById('manageSectionsBtn');
if(_secBtn) _secBtn.addEventListener('click', e => { e.stopPropagation(); openQuickNav(); });

document.querySelectorAll('.section-eye[data-section]').forEach(btn => {
  btn.addEventListener('click', e => {
    e.stopPropagation();
    const key = btn.dataset.section;
    if(key) hideSection(key);
  });
});


window.addEventListener('error', e => { console.warn('App error:', e.message); });

// ── Paste sanitization for contenteditable note panels ────────────
document.addEventListener('paste', e => {
  const target = e.target;
  if(!target || target.getAttribute('contenteditable') !== 'true') return;
  e.preventDefault();
  const text = (e.clipboardData || window.clipboardData).getData('text/plain');
  const safe = sanitizeText(text, 5000);
  document.execCommand('insertText', false, safe);
});

// ── Session timeout: auto sign-out after 60 minutes of inactivity ─
let _lastActivity = Date.now();
['click','keydown','touchstart','scroll'].forEach(ev =>
  document.addEventListener(ev, () => { _lastActivity = Date.now(); }, { passive: true })
);
setInterval(() => {
  if(currentSupaUser && Date.now() - _lastActivity > 60 * 60 * 1000) {
    authSignOut();
    showToast(lang==='ar'?'⏱️ انتهت جلستك تلقائياً لعدم النشاط':'⏱️ Session expired due to inactivity');
  }
}, 60 * 1000);

// ── Audit log ──────────────────────────────────────────────────────
const auditLog = (action, detail='') => {
  try {
    const logs = LS.get('zn_audit', []);
    logs.push({ action, detail, ts: new Date().toISOString() });
    LS.set('zn_audit', logs.slice(-100)); // keep last 100 actions
  } catch(e) {}
};

// ── Adaa: personalized setup and optional social identity ──────────
const ADAA_INTERESTS = [
  {keys:['habits'], ar:'العادات اليومية', en:'Daily habits'},
  {keys:['notes'], ar:'الملاحظات', en:'Notes'},
  {keys:['steps'], ar:'المشي والخطوات', en:'Walking & steps'},
  {keys:['wpplanner','wplog','exlib','whistory'], ar:'التمارين', en:'Workouts'},
  {keys:['calories','calcal'], ar:'تتبع الأكل', en:'Food tracking'},
  {keys:['weight'], ar:'متابعة الوزن', en:'Weight tracking'},
  {keys:['water'], ar:'شرب الماء', en:'Water intake'}
];
const adaaL = (ar,en) => lang==='ar'?ar:en;
function adaaNode(tag, text, css) {
  const el=document.createElement(tag);
  if(text!=null) el.textContent=text;
  if(css) el.style.cssText=css;
  return el;
}
function adaaButton(text, action, primary=false) {
  const el=adaaNode('button',text,'font:inherit;font-size:.88rem;font-weight:700;cursor:pointer;padding:.72rem .9rem;border-radius:12px;border:1px solid var(--border);background:'+(primary?'var(--accent);color:var(--accent-fg)':'var(--surface2);color:var(--text)'));
  el.type='button'; el.addEventListener('click',action); return el;
}
function adaaDialog(title) {
  document.getElementById('adaaFeatureDialog')?.close();
  document.getElementById('adaaFeatureDialog')?.remove();
  const d=adaaNode('dialog',null,'width:min(92vw,420px);max-height:85dvh;overflow:auto;margin:auto;background:var(--surface);color:var(--text);border:1px solid var(--border);border-radius:20px;padding:20px;box-shadow:0 18px 60px #0008;');
  d.id='adaaFeatureDialog';
  const head=adaaNode('div',null,'display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:16px;');
  const h=adaaNode('h2',title,'font-size:1.22rem;font-weight:800;margin:0;'); h.id='adaaDialogTitle';
  d.setAttribute('aria-labelledby',h.id);
  const close=adaaButton(adaaL('إغلاق','Close'),()=>d.close());
  head.append(h,close); d.append(head);
  d.addEventListener('close',()=>d.remove(),{once:true});
  document.body.append(d); d.showModal(); return d;
}
function adaaApplyPersonalization() {
  // Keep Today, Progress and History available; only collapse empty optional tabs.
  if(!loadCfg('interestSetupDone',false)) return;
  const workout=document.getElementById('tabWorkout'), notes=document.getElementById('tabNotes');
  if(workout) workout.style.display=WORKOUT_SECTION_KEYS.every(k=>hiddenSections.includes(k))?'none':'';
  if(notes) notes.style.display=hiddenSections.includes('notes')?'none':'';
  if((workout?.classList.contains('active') && workout.style.display==='none') ||
     (notes?.classList.contains('active') && notes.style.display==='none')) switchTab('today');
}
function openInterestSetup(first=false) {
  const setupOwner=_storageOwner;
  const d=adaaDialog(adaaL('وش تبي تتابع؟','What would you like to track?'));
  d.append(adaaNode('p',adaaL('اختر اللي يهمك. تقدر تغير اختياراتك بأي وقت.','Choose what matters to you. Change it anytime.'),'color:var(--text2);font-size:.88rem;margin-bottom:14px;'));
  const list=adaaNode('div',null,'display:grid;gap:8px;margin-bottom:16px;');
  const controls=ADAA_INTERESTS.map((g,i)=>{
    const row=adaaNode('label',null,'display:flex;align-items:center;gap:12px;border:1px solid var(--border);border-radius:12px;padding:13px;cursor:pointer;background:var(--surface2);');
    const cb=adaaNode('input'); cb.type='checkbox'; cb.style.cssText='width:20px;height:20px;accent-color:var(--accent);';
    cb.checked=first?i===0:g.keys.some(k=>!hiddenSections.includes(k));
    row.append(cb,adaaNode('span',adaaL(g.ar,g.en))); list.append(row); return cb;
  });
  d.append(list);
  const status=adaaNode('p','','color:var(--danger);font-size:.8rem;'); status.setAttribute('role','status');
  d.append(status,adaaButton(adaaL('ابدأ','Continue'),()=>{
    if(_storageOwner!==setupOwner)return;
    const chosen=ADAA_INTERESTS.filter((g,i)=>controls[i].checked).flatMap(g=>g.keys);
    if(!chosen.length){status.textContent=adaaL('اختر اهتمامًا واحدًا على الأقل.','Choose at least one interest.');return;}
    hiddenSections=Object.keys(SECTIONS).filter(k=>!chosen.includes(k));
    saveHiddenSections(); saveCfg('interestSetupDone',true);
    applyHiddenSections(); renderQuickFills();
    if(TODAY_SECTION_KEYS.every(k=>hiddenSections.includes(k))) switchTab('workout');
    d.close();
  },true));
  if(first) {
    d.append(adaaButton(adaaL('تخطي الآن','Skip for now'),()=>{if(_storageOwner===setupOwner)saveCfg('interestSetupDone',true);d.close();}));
    // Closing is also an explicit skip; never force a questionnaire.
    d.addEventListener('close',()=>{if(_storageOwner===setupOwner&&!loadCfg('interestSetupDone',false))saveCfg('interestSetupDone',true);},{once:true});
  }
}
function adaaSetupEligible() {
  if(loadCfg('interestSetupDone',false)) return;
  // Keep existing users' personalized sections untouched.
  if(LS.get('zn_cfg_hiddenSections',null)!==null || LS.keys('zn_day_').length>0 ||
     (currentSupaUser && localStorage.getItem('zn_onboarded_'+currentSupaUser.id))) return;
  return true;
}
function maybeAdaaSetup(eligible=adaaSetupEligible()) {
  if(!eligible||loadCfg('interestSetupDone',false)||document.getElementById('adaaFeatureDialog') || document.getElementById('authModal')?.style.display==='flex')return;
  openInterestSetup(true);
}
function adaaInstallSettings() {
  const signout=document.getElementById('settingsSignOutBtn');
  if(!signout || document.getElementById('adaaSettingsActions'))return;
  const box=adaaNode('div',null,'display:grid;gap:8px;margin:12px 0;');box.id='adaaSettingsActions';
  const interests=adaaButton(adaaL('تخصيص التطبيق','Customize app'),()=>{closeSettingsModal();openInterestSetup();});
  interests.id='adaaInterestButton';
  const profile=adaaButton(adaaL('الملف الاجتماعي','Social profile'),()=>{closeSettingsModal();openSocialProfile();});
  profile.id='adaaSocialButton';box.append(interests,profile);signout.before(box);
}
function adaaUpdateSettingsLabels(){
  adaaInstallSettings();
  const i=document.getElementById('adaaInterestButton'),p=document.getElementById('adaaSocialButton');
  if(i)i.textContent=adaaL('تخصيص التطبيق','Customize app');
  if(p)p.textContent=adaaL('الملف الاجتماعي','Social profile');
}
function adaaInput(label,value,max,container,multi=false) {
  const wrap=adaaNode('label',null,'display:grid;gap:5px;margin:10px 0;font-size:.84rem;color:var(--text2);');
  const el=adaaNode(multi?'textarea':'input',null,'width:100%;color:var(--text);background:var(--surface2);border:1px solid var(--border);border-radius:10px;padding:11px;font:inherit;box-sizing:border-box;');
  el.value=value||'';el.maxLength=max;if(multi)el.rows=3;
  wrap.append(adaaNode('span',label),el);container.append(wrap);return el;
}
function adaaAvatar(src,name){
  const box=adaaNode('div',(name||'?').slice(0,1).toUpperCase(),'width:52px;height:52px;flex-shrink:0;border-radius:50%;background:var(--surface2);display:grid;place-items:center;overflow:hidden;font-size:1.3rem;font-weight:800;');
  if(/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(src||'')&&src.length<=90000){
    const img=adaaNode('img',null,'width:100%;height:100%;object-fit:cover;');img.src=src;img.alt='';box.replaceChildren(img);
  }return box;
}
async function adaaPhoto(file){
  if(!file || !['image/jpeg','image/png','image/webp'].includes(file.type) || file.size>8*1024*1024)throw Error('invalid photo');
  const url=URL.createObjectURL(file);
  try{
    const img=new Image();img.src=url;await img.decode();
    const c=document.createElement('canvas');c.width=160;c.height=160;
    const size=Math.min(img.width,img.height);if(!size)throw Error('invalid photo');
    c.getContext('2d').drawImage(img,(img.width-size)/2,(img.height-size)/2,size,size,0,0,160,160);
    const data=c.toDataURL('image/jpeg',.8);if(data.length>90000)throw Error('large photo');return data;
  }finally{URL.revokeObjectURL(url);}
}
async function openSocialProfile(){
  if(!currentSupaUser || !_supa){openAuthModal();return;}
  const owner=currentSupaUser.id;
  const d=adaaDialog(adaaL('ملفي الاجتماعي','My social profile'));
  const body=adaaNode('div');d.append(body);
  const live=()=>d.isConnected&&d.open&&isCurrentOwner(owner);
  const status=adaaNode('p',adaaL('جاري التحميل…','Loading…'),'font-size:.83rem;color:var(--text2);');status.setAttribute('role','status');body.append(status);
  const fail=()=>{if(live())status.textContent=adaaL('تعذر الاتصال بالملفات الاجتماعية. حاول لاحقًا.','Social profiles are unavailable. Please try again later.');};
  let profile;
  try{
    const {data,error}=await _supa.from('social_profiles').select('user_id,username,display_name,bio,avatar,is_public').eq('user_id',owner).maybeSingle();
    if(error)throw error;if(!live())return;profile=data;
  }catch{fail();return;}
  const editor=()=>{
    if(!live())return;body.replaceChildren();
    const message=adaaNode('p',adaaL('ملفك خاص افتراضيًا. اجعله عامًا فقط إذا تبي الآخرين يعثرون عليك.','Your profile is private by default. Make it public only to let others find you.'),'font-size:.83rem;color:var(--text2);');body.append(message);
    const username=adaaInput(adaaL('اسم المستخدم','Username'),profile?.username,24,body);username.placeholder='username';username.autocapitalize='none';username.dir='ltr';
    const name=adaaInput(adaaL('الاسم الظاهر','Display name'),profile?.display_name,40,body);
    const bio=adaaInput(adaaL('نبذة (اختياري)','Bio (optional)'),profile?.bio,160,body,true);
    let avatar=profile?.avatar||'';const preview=adaaAvatar(avatar,profile?.display_name);
    const photo=adaaNode('input');photo.type='file';photo.accept='image/jpeg,image/png,image/webp';photo.setAttribute('aria-label',adaaL('صورة الملف','Profile photo'));
    const photoRow=adaaNode('div',null,'display:flex;align-items:center;gap:8px;flex-wrap:wrap;');photoRow.append(preview,photo,adaaButton(adaaL('إزالة','Remove'),()=>{avatar='';preview.textContent='?';photo.value='';}));body.append(photoRow);
    let busyPhoto=false;
    photo.addEventListener('change',async()=>{busyPhoto=true;try{const v=await adaaPhoto(photo.files[0]);if(live()){avatar=v;preview.replaceChildren(...adaaAvatar(v,'?').childNodes);}}catch{message.textContent=adaaL('اختر صورة JPEG أو PNG أو WebP أصغر من 8 MB.','Choose a JPEG, PNG or WebP under 8 MB.');}finally{busyPhoto=false;}});
    const pub=adaaNode('input');pub.type='checkbox';pub.checked=profile?.is_public===true;
    const row=adaaNode('label',null,'display:flex;align-items:center;gap:10px;margin:16px 0;');row.append(pub,adaaNode('span',adaaL('السماح للآخرين بالعثور على ملفي','Make my profile discoverable')));body.append(row);
    const save=adaaButton(adaaL('حفظ الملف','Save profile'),async()=>{
      const handle=username.value.trim().toLowerCase();const display=name.value.trim();
      if(!/^[a-z0-9_]{3,24}$/.test(handle)||!display){message.textContent=adaaL('اسم المستخدم 3–24 حرف إنجليزي أو رقم أو شرطة سفلية، والاسم الظاهر مطلوب.','Use 3–24 letters, digits or underscores and enter a display name.');return;}
      if(busyPhoto||!live())return;
      save.disabled=true;
      try{
        const value={user_id:owner,username:handle,display_name:display,bio:bio.value.trim(),avatar,is_public:pub.checked};
        const {error}=await _supa.from('social_profiles').upsert(value,{onConflict:'user_id'});
        if(error)throw error;if(!live())return;profile=value;await overview();
      }catch(e){if(live())message.textContent=e?.code==='23505'?adaaL('اسم المستخدم مستخدم.','Username already taken.'):adaaL('تعذر الحفظ. حاول مرة ثانية.','Could not save. Try again.');}finally{save.disabled=false;}
    },true);body.append(save);
  };
  const overview=async()=>{
    if(!live())return;if(!profile){editor();return;}
    body.replaceChildren();
    const head=adaaNode('div',null,'display:flex;gap:12px;align-items:center;margin-bottom:12px;');
    const labels=adaaNode('div');labels.append(adaaNode('strong',profile.display_name),adaaNode('p','@'+profile.username,'font-size:.84rem;color:var(--text2);direction:ltr;text-align:start;'));
    head.append(adaaAvatar(profile.avatar,profile.display_name),labels);body.append(head);
    if(profile.bio)body.append(adaaNode('p',profile.bio,'font-size:.88rem;overflow-wrap:anywhere;'));
    body.append(adaaNode('p',profile.is_public?adaaL('ملف عام','Public profile'):adaaL('ملف خاص','Private profile'),'font-size:.78rem;color:var(--text2);margin:8px 0;'));
    const count=adaaNode('p',adaaL('جارٍ تحميل المتابعين…','Loading connections…'),'font-size:.85rem;margin-bottom:12px;');body.append(count);
    body.append(adaaButton(adaaL('تعديل الملف','Edit profile'),editor));
    const search=adaaInput(adaaL('البحث عن أشخاص','Find people'),'',24,body);search.placeholder='@username';search.dir='ltr';
    const results=adaaNode('div',null,'display:grid;gap:8px;margin-top:12px;');body.append(results);
    let follows=new Set(),req=0;
    const refresh=async()=>{
      const [a,b]=await Promise.all([
        _supa.from('social_follows').select('following_id',{count:'exact'}).eq('follower_id',owner),
        _supa.from('social_follows').select('follower_id',{count:'exact',head:true}).eq('following_id',owner)]);
      if(!live()||!body.contains(count))return;
      if(a.error||b.error){count.textContent=adaaL('تعذر تحميل المتابعين.','Could not load connections.');return;}
      follows=new Set((a.data||[]).map(x=>x.following_id));
      count.textContent=(b.count||0)+' '+adaaL('متابع','followers')+'   ·   '+(a.count||0)+' '+adaaL('يتابع','following');
    };
    const find=async()=>{
      const prefix=search.value.trim().replace(/^@/,'').toLowerCase();const ticket=++req;
      results.replaceChildren();
      if(!/^[a-z0-9_]{2,24}$/.test(prefix)){results.textContent=adaaL('اكتب حرفين على الأقل.','Enter at least two characters.');return;}
      results.textContent=adaaL('جاري البحث…','Searching…');
      try{
        const {data,error}=await _supa.from('social_profiles').select('user_id,username,display_name,bio,avatar').eq('is_public',true).neq('user_id',owner).like('username',prefix.replace(/_/g,'\\_')+'%').order('username').limit(15);
        if(error)throw error;if(!live()||ticket!==req||!body.contains(results))return;
        results.replaceChildren();if(!data?.length){results.textContent=adaaL('ما لقينا حسابات.','No profiles found.');return;}
        for(const p of data){
          const item=adaaNode('div',null,'display:flex;align-items:center;gap:10px;background:var(--surface2);padding:10px;border-radius:12px;');
          const desc=adaaNode('div',null,'flex:1;min-width:0;overflow-wrap:anywhere;');desc.append(adaaNode('strong',p.display_name),adaaNode('p','@'+p.username,'font-size:.78rem;direction:ltr;text-align:start;'),adaaNode('p',p.bio,'font-size:.76rem;color:var(--text2);'));
          const toggle=adaaButton(follows.has(p.user_id)?adaaL('إلغاء المتابعة','Unfollow'):adaaL('متابعة','Follow'),async()=>{
            if(!live()||toggle.disabled)return;toggle.disabled=true;
            try{
              const exists=follows.has(p.user_id);
              const q=exists?await _supa.from('social_follows').delete().eq('follower_id',owner).eq('following_id',p.user_id):await _supa.from('social_follows').insert({follower_id:owner,following_id:p.user_id});
              if(q.error)throw q.error;if(!live())return;
              if(exists)follows.delete(p.user_id);else follows.add(p.user_id);
              toggle.textContent=exists?adaaL('متابعة','Follow'):adaaL('إلغاء المتابعة','Unfollow');
              await refresh();
            }catch{if(live())showToast(adaaL('تعذرت المتابعة. حاول مرة ثانية.','Could not update follow. Try again.'));}finally{toggle.disabled=false;}
          });
          item.append(adaaAvatar(p.avatar,p.display_name),desc,toggle);results.append(item);
        }
      }catch{if(live()&&ticket===req)results.textContent=adaaL('تعذر البحث.','Search failed.');}
    };
    body.append(adaaButton(adaaL('بحث','Search'),find,true));search.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();find();}});
    try{await refresh();}catch{if(live())count.textContent=adaaL('تعذر تحميل المتابعين.','Could not load connections.');}
  };
  await overview();
}

// The display name is optional and can be changed in Settings or Social Profile.
_promptUsername = function() {};
