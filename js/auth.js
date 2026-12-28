// ── يومي — Authentication: auth modal, Supabase sync, bootstrap
// ── Auth Modal ────────────────────────────────────────────────────
function openAuthModal() {
  const modal = document.getElementById('authModal');
  if(modal) { modal.style.display = 'flex'; applyLang(); }
}

function closeAuthModal() {
  const modal = document.getElementById('authModal');
  if(modal) modal.style.display = 'none';
  const s1 = document.getElementById('authStep1');
  const s2 = document.getElementById('authStep2');
  if(s1) s1.style.display = '';
  if(s2) s2.style.display = 'none';
  showAuthError('');
}

function showAuthError(msg) {
  let el = document.getElementById('authError');
  if(!el) {
    el = document.createElement('p');
    el.id = 'authError';
    el.style.cssText = 'font-size:.78rem;color:var(--danger);margin-top:.5rem;text-align:center;';
    const s1 = document.getElementById('authStep1');
    if(s1) s1.appendChild(el);
  }
  el.textContent = msg || '';
}

async function signInWithGoogle() {
  if(!_supa) return;
  try {
    const { error } = await _supa.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin + '/app.html' }
    });
    if(error) showAuthError(lang==='ar'?'فشل تسجيل الدخول بـ Google: '+error.message:'Google sign-in failed: '+error.message);
  } catch(e) {
    showAuthError(lang==='ar'?'خطأ غير متوقع':'Unexpected error');
  }
}

async function sendEmailLink(resend=false) {
  if(!_supa) return;
  const emailEl = document.getElementById('authEmail');
  const email = emailEl?.value?.trim();
  if(!email || !email.includes('@')) {
    showAuthError(lang==='ar'?'أدخل بريدًا إلكترونيًا صحيحًا':'Enter a valid email');
    return;
  }
  try {
    const { error } = await _supa.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: window.location.origin + '/app.html' }
    });
    if(error) { showAuthError(error.message); return; }
    document.getElementById('authStep1').style.display = 'none';
    document.getElementById('authStep2').style.display = '';
    const sentMsg = document.getElementById('authSentMsg');
    if(sentMsg) sentMsg.textContent = lang==='ar'
      ? `أرسلنا رابط الدخول إلى ${email}. اضغط على الرابط في بريدك لتسجيل الدخول.`
      : `We sent a sign-in link to ${email}. Click the link in your email to sign in.`;
  } catch(e) {
    showAuthError(lang==='ar'?'خطأ في الإرسال':'Send error');
  }
}

window.openAuthModal  = openAuthModal;
window.closeAuthModal = closeAuthModal;
window.signInWithGoogle = signInWithGoogle;
window.sendEmailLink  = sendEmailLink;

async function authSignOut() {
  if(!currentSupaUser) return;
  const owner=currentSupaUser.id;
  auditLog('sign_out');
  // Attempt to save pending account writes before invalidating its session.
  if(typeof flushPendingSync==='function') await flushPendingSync();
  if(!isCurrentOwner(owner)) return;
  try {
    if(_supa) {
      const {error}=await _supa.auth.signOut();
      if(error) throw error;
    }
    leaveAccount();
  } catch(e) {
    showToast(lang==='ar'?'تعذر تسجيل الخروج، حاول مرة أخرى':'Sign-out failed; please retry');
  }
}

function showUserMenu() {
  const u = currentSupaUser;
  if(!u) return;
  const existing = document.getElementById('userDropdown');
  if(existing) { existing.remove(); return; }
  const name = u.user_metadata?.full_name || u.email || 'User';
  const email = u.email || '';
  const drop = document.createElement('div');
  drop.id = 'userDropdown';
  drop.innerHTML = `
    <div style="padding:.5rem .75rem .4rem;">
      <div style="font-size:.82rem;font-weight:700;color:var(--text);">${esc(name)}</div>
      <div style="font-size:.72rem;color:var(--text3);margin-top:.1rem;">${esc(email)}</div>
    </div>
    <div class="user-drop-divider"></div>
    <button class="user-drop-item danger" onclick="authSignOut();document.getElementById('userDropdown')?.remove();">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>
      Sign out
    </button>
  `;
  document.body.appendChild(drop);
  const btn = document.getElementById('authHeaderBtn');
  const rect = btn.getBoundingClientRect();
  drop.style.top = (rect.bottom + 6) + 'px';
  drop.style.right = (window.innerWidth - rect.right) + 'px';
  setTimeout(() => {
    document.addEventListener('click', function handler(e) {
      if(!drop.contains(e.target) && e.target !== btn) {
        drop.remove();
        document.removeEventListener('click', handler);
      }
    });
  }, 10);
}

function updateAuthUI(user) {
  const btn   = document.getElementById('authHeaderBtn');
  const label = document.getElementById('authHeaderLabel');
  if(user) {
    const name = user.user_metadata?.full_name
      ? user.user_metadata.full_name.split(' ')[0]
      : (user.email ? user.email.split('@')[0] : 'Account');
    label.textContent = name;
    btn.onclick = openSocialProfile;
    btn.querySelector('svg').style.display = 'none';
    // Priority: custom upload > Google > initials
    const googleUrl = user.user_metadata?.avatar_url || user.user_metadata?.picture || null;
    const avatarUrl = _customAvatarUrl || googleUrl;
    if(avatarUrl) {
      updateHeaderAvatar(avatarUrl);
    } else {
      // Initials fallback
      let el = document.getElementById('headerAvatar');
      if(!el) {
        el = document.createElement('span');
        el.id = 'headerAvatar';
        el.style.cssText = 'width:26px;height:26px;border-radius:50%;background:var(--accent);color:var(--accent-fg);font-size:.72rem;font-weight:800;display:flex;align-items:center;justify-content:center;flex-shrink:0;';
        btn.prepend(el);
      }
      el.textContent = name.charAt(0).toUpperCase();
      btn.style.padding = '.3rem .6rem';
    }
  } else {
    label.textContent = lang==='ar'?'تسجيل الدخول':'Sign In';
    btn.onclick = openAuthModal;
    btn.querySelector('svg').style.display = '';
    document.getElementById('headerAvatar')?.remove();
  }
}



// ── Account isolation and cloud loading ────────────────────────────
let _authEpoch=0;
let _activeLoad=null;

function loadScopedState() {
  loadLocalData();
  loadHiddenSections();
  loadWaterLog();
  viewingDate=todayKey();
}

function renderScopedState() {
  applyTheme(); applyLang();
  updateAuthUI(currentSupaUser);
  applyHiddenSections();
  renderAll(); renderCalBar(); renderWeightLog(); renderWorkoutTab();
}

function leaveAccount() {
  ++_authEpoch;
  _activeLoad=null;
  _syncPaused=true;
  cancelPendingSync();
  currentSupaUser=null;
  setStorageOwner(null);
  _customAvatarUrl=null;
  // A fresh document clears prior account DOM state, open dialogs and memory.
  window.location.replace('/');
}

function enterAccount(user) {
  if(!user?.id) return Promise.resolve();
  if(_activeLoad?.owner===user.id) return _activeLoad.promise;
  if(isCurrentOwner(user.id) && !_syncPaused) {
    currentSupaUser=user;
    return Promise.resolve();
  }
  // If the SDK changes accounts in this document, reload before exposing any UI.
  if(currentSupaUser && currentSupaUser.id!==user.id) {
    ++_authEpoch;
    _syncPaused=true;
    cancelPendingSync();
    window.location.reload();
    return Promise.resolve();
  }
  const epoch=++_authEpoch;
  _syncPaused=true;
  document.getElementById('adaaFeatureDialog')?.close();
  setStorageOwner(user.id);
  currentSupaUser=user;
  loadScopedState();
  updateAuthUI(user);
  const promise=loadSupabaseData(user,epoch).finally(()=>{
    if(_activeLoad?.epoch===epoch) _activeLoad=null;
  });
  _activeLoad={owner:user.id,epoch,promise};
  return promise;
}

async function loadSupabaseData(user,epoch) {
  const stillActive=()=>epoch===_authEpoch && isCurrentOwner(user.id);
  let timeoutId;
  let newAccount=false;
  try {
    const timeout=new Promise((_,reject)=>{timeoutId=setTimeout(()=>reject(new Error('timeout')),5000);});
    const {data,error}=await Promise.race([
      _supa.from('user_data').select('key, value').eq('user_id',user.id),
      timeout
    ]);
    if(!stillActive()) return;
    // A failed read is not an empty account. Never upload on an error.
    if(error || !Array.isArray(data)) throw error || new Error('Invalid cloud response');
    if(data.length===0) {
      newAccount=true;
      // Guest data is only imported after explicit consent, into an empty cloud account.
      const guestPrefix=scopePrefix(null);
      const guestKeys=Array.from({length:localStorage.length},(_,i)=>localStorage.key(i))
        .filter(k=>k?.startsWith(guestPrefix)).map(k=>k.slice(guestPrefix.length)).filter(validDataKey);
      const substantive=guestKeys.some(k=>{
        try {
          const v=JSON.parse(localStorage.getItem(physicalKey(k,null)));
          if(k.startsWith('zn_day_')) return !!(v?.meals?.length || v?.tasks?.length || v?.steps || Object.values(v?.notes||{}).some(Boolean));
          if(['zn_cfg_weightLog','zn_cfg_savedMeals','zn_cfg_customTasks'].includes(k)) return Array.isArray(v)&&v.length>0;
          if(k==='zn_cfg_weekPlan') return Object.values(v||{}).some(d=>d?.exercises?.length);
        } catch {}
        return false;
      });
      const accountHasDays=LS.keys('zn_day_').length>0 || ['weightLog','savedMeals','customTasks'].some(k=>Array.isArray(loadCfg(k,[])) && loadCfg(k,[]).length>0);
      if(substantive && !accountHasDays && window.confirm(lang==='ar'
        ? 'هل تريد نسخ بيانات الضيف المحفوظة على هذا الجهاز إلى حسابك؟'
        : 'Copy guest data stored on this device into your account?')) {
        for(const k of guestKeys) {
          if(!stillActive()) return;
          try {
            const raw=localStorage.getItem(physicalKey(k,null));
            if(raw!==null && !localStorage.getItem(physicalKey(k,user.id))) LS.set(k,JSON.parse(raw));
          } catch(e) { console.warn('Skipping unreadable guest data',e); }
        }
      }
      await uploadLocalToSupabase(user,stillActive);
    } else {
      for(const row of data) {
        if(!stillActive()) return;
        // Cloud data cannot modify session credentials or unrelated browser settings.
        if(!validDataKey(row.key)) continue;
        try { LS.set(row.key,JSON.parse(row.value)); }
        catch(e) { console.warn('Skipping unreadable cloud row',row.key); }
      }
    }
  } catch(e) {
    console.warn('Cloud load failed; keeping this account\'s local cache',e);
    newAccount=false;
  } finally {
    clearTimeout(timeoutId);
    if(stillActive()) {
      loadScopedState();
      const showSetup=adaaSetupEligible();
      // Render while paused so initialization cannot overwrite the cloud.
      renderScopedState();
      _syncPaused=false;
      maybeAdaaSetup(showSetup);
    }
  }
}

async function uploadLocalToSupabase(user,stillActive) {
  if(!stillActive()) return;
  const rows=[];
  for(const k of [...LS.keys('zn_day_'),...LS.keys('zn_cfg_')]) {
    if(!validDataKey(k)) continue;
    const v=LS.get(k,null);
    const serialized=guardStr(v);
    if(v!==null && serialized!==null) rows.push({user_id:user.id,key:k,value:serialized,updated_at:new Date().toISOString()});
  }
  if(!rows.length || !stillActive()) return;
  const {error}=await _supa.from('user_data').upsert(rows,{onConflict:'user_id,key'});
  if(error) throw error;
  if(stillActive()) showToast(lang==='ar'?'✅ تم حفظ بيانات الحساب':'✅ Account data saved');
}

// ── Skeleton helpers ──────────────────────────────────────────────
const _skelMsg = document.getElementById('skeletonMsg');
let _skelHidden = false;
const hideSkeleton = () => {
  if(_skelHidden) return;
  _skelHidden = true;
  const ov = document.getElementById('skeletonOverlay');
  if(ov) { ov.classList.add('hidden'); setTimeout(()=>{ if(ov.parentNode) ov.remove(); }, 400); }
};
// The cloud read itself has a bounded timeout. Hide only after the account is selected.

// ── Bootstrap guest state; account state is selected before any cloud work ──
loadScopedState();
if(typeof applyTheme==='function') applyTheme();
if(typeof applyLang==='function') applyLang();
if(typeof applyHiddenSections==='function') applyHiddenSections();

function renderGuest() {
  if(currentSupaUser) return;
  setStorageOwner(null);
  loadScopedState();
  const showSetup=adaaSetupEligible();
  renderScopedState();
  _syncPaused=false;
  hideSkeleton();
  maybeAdaaSetup(showSetup);
}

if(!_supa) {
  renderGuest();
} else {
  _supa.auth.getSession().then(({data,error})=>{
    if(error) throw error;
    if(data?.session?.user) {
      return enterAccount(data.session.user).finally(hideSkeleton);
    }
    renderGuest();
  }).catch(()=>{ renderGuest(); });

  // Do not await database/auth calls inside Supabase's auth callback.
  _supa.auth.onAuthStateChange((event,session)=>{
    const user=session?.user || null;
    setTimeout(()=>{
      if(user && (event==='SIGNED_IN'||event==='INITIAL_SESSION'||event==='USER_UPDATED'||event==='TOKEN_REFRESHED')) {
        const modal=document.getElementById('authModal');
        if(modal) modal.style.display='none';
        enterAccount(user).finally(hideSkeleton);
        if(event==='SIGNED_IN') auditLog('sign_in');
      } else if(event==='SIGNED_OUT' && currentSupaUser) {
        leaveAccount();
      }
    },0);
  });
}
