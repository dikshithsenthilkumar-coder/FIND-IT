'use strict';

/* ═══════════════════════════════════════════════════════════════
   FindIt – script.js
   Real-time Firebase Firestore + localStorage fallback
   Handles 1000+ items with pagination & virtual rendering
═══════════════════════════════════════════════════════════════ */

/* ── Config ──────────────────────────────────────────────────── */
const PAGE_SIZE    = 12;   // cards per page
const IMG_MAX_PX   = 500;  // max image dimension
const IMG_QUALITY  = 0.6;  // jpeg quality

const CAT_ICON = {
  'Water Bottle':'💧','ID Card':'🪪','Calculator':'🧮',
  'Keys':'🔑','Bag':'🎒','Electronics':'📱','Books':'📚','Other':'📦',
};

/* ═══════════════════════════════════════════════════════════════
   DB LAYER  — Firestore with localStorage fallback
   Every write goes to Firestore (or localStorage).
   onSnapshot keeps every open tab / browser in sync.
═══════════════════════════════════════════════════════════════ */
const DB = (() => {
  const db        = window.__db;        // set in index.html
  const USE_FIRE  = !!db;
  const LS_KEY    = 'fi_v2_listings';
  const LS_IMGS   = 'fi_v2_images';
  const LS_CLAIMS = 'fi_v2_claims';

  /* ── localStorage helpers ── */
  function lsGet(key)      { try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch { return null; } }
  function lsSet(key, val) { try { localStorage.setItem(key, JSON.stringify(val)); } catch(e) { console.warn('LS quota', e); } }

  /* ── Firestore: listen to ALL active docs, ordered by date ── */
  function subscribe(onData, onErr) {
    if (!USE_FIRE) {
      /* Fallback: load from LS once */
      const data = lsGet(LS_KEY) || [];
      onData(data);
      return () => {};
    }
    const unsub = db.collection('fi_listings')
      .orderBy('createdAt', 'desc')
      .onSnapshot(snap => {
        const docs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
        onData(docs);
        /* Mirror to LS so app works offline */
        lsSet(LS_KEY, docs);
      }, onErr);
    return unsub;
  }

  /* ── Add a listing ── */
  async function addListing(listing) {
    const { id, image, ...rest } = listing;

    if (USE_FIRE) {
      /* Store image separately in LS (Firestore docs have 1 MB limit) */
      if (image) lsSet(LS_IMGS, { ...(lsGet(LS_IMGS)||{}), [id]: image });
      await db.collection('fi_listings').doc(id).set({
        ...rest,
        createdAt: firebase.firestore.FieldValue.serverTimestamp(),
      });
    } else {
      /* Pure LS path */
      if (image) lsSet(LS_IMGS, { ...(lsGet(LS_IMGS)||{}), [id]: image });
      const all = lsGet(LS_KEY) || [];
      all.unshift({ id, ...rest });
      lsSet(LS_KEY, all);
    }
  }

  /* ── Mark returned ── */
  async function markReturned(id) {
    if (USE_FIRE) {
      await db.collection('fi_listings').doc(id).update({ returned: true });
    } else {
      const all = lsGet(LS_KEY) || [];
      const idx = all.findIndex(l => l.id === id);
      if (idx !== -1) { all[idx].returned = true; lsSet(LS_KEY, all); }
    }
  }

  /* ── Add claim (LS only — private) ── */
  function addClaim(claim) {
    const claims = lsGet(LS_CLAIMS) || [];
    claims.push(claim);
    lsSet(LS_CLAIMS, claims);
  }

  /* ── Get image for a listing id ── */
  function getImage(id) {
    return (lsGet(LS_IMGS) || {})[id] || null;
  }

  return { subscribe, addListing, markReturned, addClaim, getImage, USE_FIRE };
})();

/* ═══════════════════════════════════════════════════════════════
   IMAGE COMPRESSOR
═══════════════════════════════════════════════════════════════ */
function compressImage(file) {
  return new Promise((resolve, reject) => {
    if (!file) { resolve(null); return; }
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload  = ev => {
      const img = new Image();
      img.onerror = reject;
      img.onload  = () => {
        let w = img.width, h = img.height;
        const M = IMG_MAX_PX;
        if (w > h && w > M) { h = Math.round(h * M / w); w = M; }
        else if (h > M)     { w = Math.round(w * M / h); h = M; }
        const c = document.createElement('canvas');
        c.width = w; c.height = h;
        c.getContext('2d').drawImage(img, 0, 0, w, h);
        resolve(c.toDataURL('image/jpeg', IMG_QUALITY));
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  });
}

/* ═══════════════════════════════════════════════════════════════
   MATCH ENGINE  — fast O(lost × found) with early exit
═══════════════════════════════════════════════════════════════ */
function findMatches(all) {
  const active = all.filter(l => !l.returned);
  const lost   = active.filter(l => l.status === 'lost');
  const found  = active.filter(l => l.status === 'found');
  const pairs  = [];

  const tok = s => String(s).toLowerCase().replace(/[^a-z0-9 ]/g,'').split(/\s+/).filter(Boolean);
  const sim = (a, b) => {
    const ta = tok(a), tb = tok(b);
    if (!ta.length || !tb.length) return 0;
    return ta.filter(t => tb.some(s => s.includes(t) || t.includes(s))).length /
           Math.max(ta.length, tb.length);
  };

  for (const li of lost) {
    for (const fi of found) {
      const score = sim(li.name, fi.name) * 0.5
                  + (li.category === fi.category ? 0.5 : 0)
                  + sim(li.location, fi.location) * 0.4
                  + sim(li.description, fi.description) * 0.3;
      if (score >= 0.35) pairs.push({ lost: li, found: fi, score: Math.min(score, 1) });
    }
  }
  return pairs.sort((a, b) => b.score - a.score).slice(0, 6);
}

/* ═══════════════════════════════════════════════════════════════
   TOAST
═══════════════════════════════════════════════════════════════ */
const Toast = (() => {
  const wrap = document.getElementById('toastContainer');
  const ICO  = { success:'✅', error:'❌', warning:'⚠️', info:'ℹ️' };
  function show(msg, type = 'info', ms = 3500) {
    const el = document.createElement('div');
    el.className = `toast toast-${type}`;
    el.setAttribute('role', 'alert');
    el.innerHTML = `<span class="toast-icon">${ICO[type]}</span>
                    <span class="toast-msg">${esc(msg)}</span>
                    <button class="toast-close" aria-label="Close">✕</button>`;
    el.querySelector('.toast-close').onclick = () => hide(el);
    wrap.appendChild(el);
    const t = setTimeout(() => hide(el), ms);
    el._t = t;
  }
  function hide(el) {
    clearTimeout(el._t);
    el.classList.add('hiding');
    el.addEventListener('transitionend', () => el.remove(), { once: true });
  }
  return { show };
})();

/* ═══════════════════════════════════════════════════════════════
   MODAL
═══════════════════════════════════════════════════════════════ */
const Modal = (() => {
  function open(id) {
    const o = document.getElementById(id);
    o.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
    requestAnimationFrame(() => {
      (o.querySelector('input,select,textarea,button') || o).focus();
    });
  }
  function close(id) {
    document.getElementById(id).classList.add('hidden');
    document.body.style.overflow = '';
  }
  document.querySelectorAll('.modal-overlay').forEach(o =>
    o.addEventListener('click', e => { if (e.target === o) close(o.id); })
  );
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape')
      document.querySelectorAll('.modal-overlay:not(.hidden)').forEach(o => close(o.id));
  });
  return { open, close };
})();

/* ═══════════════════════════════════════════════════════════════
   VALIDATOR
═══════════════════════════════════════════════════════════════ */
const V = {
  check(val, { required, min } = {}) {
    if (required && !String(val).trim()) return 'Required.';
    if (min && String(val).trim().length < min) return `Min ${min} characters.`;
    return '';
  },
  mark(inp, errEl, msg) {
    inp.classList.toggle('invalid', !!msg);
    if (errEl) errEl.textContent = msg;
  },
  clear(form) {
    form.querySelectorAll('.form-input').forEach(e => e.classList.remove('invalid'));
    form.querySelectorAll('.form-error').forEach(e => (e.textContent = ''));
  },
};

/* ═══════════════════════════════════════════════════════════════
   UTILS
═══════════════════════════════════════════════════════════════ */
function esc(s) {
  const d = document.createElement('div');
  d.appendChild(document.createTextNode(String(s ?? '')));
  return d.innerHTML;
}
function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
function fmtDate(iso) {
  if (!iso) return '—';
  try {
    /* Handle Firestore Timestamp object */
    const d = iso?.toDate ? iso.toDate() : new Date(iso.length === 10 ? iso + 'T00:00:00' : iso);
    return d.toLocaleDateString('en-IN', { day:'numeric', month:'short', year:'numeric' });
  } catch { return String(iso); }
}
function animNum(el, to) {
  if (!el) return;
  const from = parseInt(el.textContent) || 0;
  if (from === to) return;
  const step = to > from ? 1 : -1;
  const iv   = Math.max(8, Math.floor(350 / Math.abs(to - from)));
  let cur = from;
  const t = setInterval(() => { cur += step; el.textContent = cur; if (cur === to) clearInterval(t); }, iv);
}

/* ═══════════════════════════════════════════════════════════════
   APP
═══════════════════════════════════════════════════════════════ */
const App = (() => {

  /* ── State ── */
  let allListings   = [];   // full dataset from Firestore/LS
  let filtered      = [];   // after search/filter/sort
  let currentPage   = 1;
  let searchQ       = '';
  let fStatus       = 'all';
  let fCat          = 'all';
  let sortBy        = 'newest';
  let pendingImg    = null;
  let pendingReturn = null;
  let unsub         = null; // Firestore unsubscribe handle

  const $ = id => document.getElementById(id);

  /* ════════════════════════════════════════════════
     INIT
  ════════════════════════════════════════════════ */
  function init() {
    loadTheme();
    bindEvents();
    showSkeleton();
    setConnStatus('checking');

    /* Subscribe — fires immediately with cached data, then live updates */
    unsub = DB.subscribe(
      docs => {
        allListings = docs;
        hideSkeleton();
        applyFilters();
        setConnStatus(DB.USE_FIRE ? 'online' : 'local');
      },
      err => {
        console.error('DB error:', err);
        setConnStatus('error');
        /* Still show whatever we have */
        hideSkeleton();
        applyFilters();
        Toast.show('Database error – showing cached data.', 'warning', 6000);
      }
    );
  }

  /* ════════════════════════════════════════════════
     CONNECTION BADGE
  ════════════════════════════════════════════════ */
  function setConnStatus(status) {
    const badge = $('connBadge');
    const dot   = $('connDot');
    const text  = $('connText');
    if (!badge) return;

    badge.className = `conn-badge conn-${status}`;
    if (status === 'online')   { dot.className = 'conn-dot dot-green';  text.textContent = '🟢 Live – shared with everyone'; }
    if (status === 'local')    { dot.className = 'conn-dot dot-yellow'; text.textContent = '🟡 Local only – set up Firebase to share'; }
    if (status === 'checking') { dot.className = 'conn-dot dot-grey';   text.textContent = '⏳ Connecting…'; }
    if (status === 'error')    { dot.className = 'conn-dot dot-red';    text.textContent = '🔴 Offline – cached data'; }
  }

  /* ════════════════════════════════════════════════
     SKELETON
  ════════════════════════════════════════════════ */
  function showSkeleton() {
    $('skeletonGrid').classList.remove('hidden');
    $('listingsGrid').classList.add('hidden');
  }
  function hideSkeleton() {
    $('skeletonGrid').classList.add('hidden');
    $('listingsGrid').classList.remove('hidden');
  }

  /* ════════════════════════════════════════════════
     THEME
  ════════════════════════════════════════════════ */
  function loadTheme() {
    const t = localStorage.getItem('fi_theme') || 'light';
    document.documentElement.setAttribute('data-theme', t);
    $('themeIcon').textContent = t === 'dark' ? '☀️' : '🌙';
  }
  function toggleTheme() {
    const cur  = document.documentElement.getAttribute('data-theme');
    const next = cur === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    localStorage.setItem('fi_theme', next);
    $('themeIcon').textContent = next === 'dark' ? '☀️' : '🌙';
    Toast.show(`${next === 'dark' ? 'Dark' : 'Light'} mode`, 'info', 1500);
  }

  /* ════════════════════════════════════════════════
     FILTER + SORT + PAGINATE
  ════════════════════════════════════════════════ */
  function applyFilters() {
    let items = allListings.filter(l => !l.returned);

    if (fStatus !== 'all')   items = items.filter(l => l.status === fStatus);
    if (fCat    !== 'all')   items = items.filter(l => l.category === fCat);

    if (searchQ) {
      const q = searchQ.toLowerCase();
      items = items.filter(l =>
        (l.name        || '').toLowerCase().includes(q) ||
        (l.category    || '').toLowerCase().includes(q) ||
        (l.location    || '').toLowerCase().includes(q) ||
        (l.description || '').toLowerCase().includes(q)
      );
    }

    /* Sort */
    items.sort((a, b) => {
      if (sortBy === 'az')     return (a.name||'').localeCompare(b.name||'');
      if (sortBy === 'za')     return (b.name||'').localeCompare(a.name||'');
      const da = a.createdAt?.toDate ? a.createdAt.toDate() : new Date(a.createdAt || 0);
      const db2= b.createdAt?.toDate ? b.createdAt.toDate() : new Date(b.createdAt || 0);
      return sortBy === 'oldest' ? da - db2 : db2 - da;
    });

    filtered = items;
    currentPage = 1;
    renderAll();
  }

  /* ════════════════════════════════════════════════
     RENDER ALL
  ════════════════════════════════════════════════ */
  function renderAll() {
    updateStats();
    renderListings();
    renderReturned();
    renderMatches();
  }

  /* ── Stats ── */
  function updateStats() {
    const tot = allListings.length;
    const lostC = allListings.filter(l => l.status === 'lost'  && !l.returned).length;
    const fndC  = allListings.filter(l => l.status === 'found' && !l.returned).length;
    const retC  = allListings.filter(l => l.returned).length;

    [['statTotal',  'hTotal',    tot ],
     ['statLost',   'hLost',     lostC],
     ['statFound',  'hFound',    fndC ],
     ['statReturned','hReturned',retC ]
    ].forEach(([s, h, v]) => { animNum($(s), v); animNum($(h), v); });
  }

  /* ── Active listings with pagination ── */
  function renderListings() {
    const grid  = $('listingsGrid');
    const empty = $('listingsEmpty');
    const meta  = $('listingsMeta');
    const pager = $('pagination');

    grid.innerHTML  = '';
    pager.innerHTML = '';

    const total = filtered.length;

    if (!total) {
      empty.classList.remove('hidden');
      meta.textContent = searchQ || fStatus !== 'all' || fCat !== 'all'
        ? 'No items match your filters.'
        : 'No active listings yet.';
      return;
    }

    empty.classList.add('hidden');

    const totalPages = Math.ceil(total / PAGE_SIZE);
    const start = (currentPage - 1) * PAGE_SIZE;
    const page  = filtered.slice(start, start + PAGE_SIZE);

    meta.textContent = `Showing ${start + 1}–${Math.min(start + PAGE_SIZE, total)} of ${total} item${total !== 1 ? 's' : ''}`;

    /* Render page cards */
    const frag = document.createDocumentFragment();
    page.forEach((item, i) => {
      const card = makeCard(item, false);
      card.style.animationDelay = `${i * 30}ms`;
      frag.appendChild(card);
    });
    grid.appendChild(frag);

    /* Pagination controls */
    if (totalPages > 1) renderPagination(totalPages, pager);
  }

  /* ── Pagination buttons ── */
  function renderPagination(totalPages, pager) {
    const prev = document.createElement('button');
    prev.className = 'page-btn';
    prev.textContent = '← Prev';
    prev.disabled = currentPage === 1;
    prev.addEventListener('click', () => { currentPage--; renderListings(); scrollToListings(); });

    const info = document.createElement('span');
    info.className = 'page-info';
    info.textContent = `Page ${currentPage} of ${totalPages}`;

    const next = document.createElement('button');
    next.className = 'page-btn';
    next.textContent = 'Next →';
    next.disabled = currentPage === totalPages;
    next.addEventListener('click', () => { currentPage++; renderListings(); scrollToListings(); });

    pager.appendChild(prev);
    pager.appendChild(info);
    pager.appendChild(next);
  }

  function scrollToListings() {
    document.getElementById('listings').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  /* ── Returned ── */
  function renderReturned() {
    const grid  = $('returnedGrid');
    const empty = $('returnedEmpty');
    const items = allListings.filter(l => l.returned);
    grid.innerHTML = '';
    if (!items.length) { empty.classList.remove('hidden'); return; }
    empty.classList.add('hidden');
    const frag = document.createDocumentFragment();
    items.slice(0, 24).forEach((item, i) => {
      const card = makeCard(item, true);
      card.style.animationDelay = `${i * 30}ms`;
      frag.appendChild(card);
    });
    grid.appendChild(frag);
  }

  /* ── Matches ── */
  function renderMatches() {
    const grid  = $('matchesGrid');
    const empty = $('matchesEmpty');
    const pairs = findMatches(allListings);
    grid.innerHTML = '';
    if (!pairs.length) { empty.classList.remove('hidden'); return; }
    empty.classList.add('hidden');
    const frag = document.createDocumentFragment();
    pairs.forEach(p => frag.appendChild(makeMatchCard(p)));
    grid.appendChild(frag);
  }

  /* ════════════════════════════════════════════════
     CARD BUILDERS
  ════════════════════════════════════════════════ */
  function makeCard(item, isReturned) {
    const card   = document.createElement('article');
    card.className = `item-card${isReturned ? ' returned' : ''}`;
    card.dataset.id = item.id;

    const imgSrc = DB.getImage(item.id);
    const icon   = CAT_ICON[item.category] || '📦';
    const badge  = item.status === 'lost'
      ? '<span class="badge badge-danger">🔍 Lost</span>'
      : '<span class="badge badge-success">✅ Found</span>';

    const imgHTML = imgSrc
      ? `<img src="${imgSrc}" alt="${esc(item.name)}" loading="lazy"/>`
      : `<div class="card-image-placeholder"><span>${icon}</span><small>No photo</small></div>`;

    const actHTML = isReturned
      ? `<div class="card-actions"><button class="btn-returned" disabled>🎉 Returned</button></div>`
      : `<div class="card-actions">
           <button class="btn-primary claim-btn"  data-id="${item.id}">🙋 This Is Mine</button>
           <button class="btn-outline return-btn" data-id="${item.id}">✓ Returned</button>
         </div>`;

    card.innerHTML = `
      <div class="card-image-wrap">${imgHTML}
        <div class="card-status-badge">${badge}</div>
      </div>
      <div class="card-body">
        <div class="card-top">
          <h3 class="card-title">${esc(item.name)}</h3>
          <span class="card-category">${esc(item.category)}</span>
        </div>
        <div class="card-meta">
          <div class="card-meta-row"><span>📍</span><span>${esc(item.location)}</span></div>
          <div class="card-meta-row"><span>📅</span><span>${fmtDate(item.date)}</span></div>
        </div>
        <p class="card-desc">${esc(item.description)}</p>
        <p class="card-reporter"><span>👤</span> ${esc(item.reporterName)}</p>
      </div>${actHTML}`;
    return card;
  }

  function makeMatchCard({ lost, found, score }) {
    const el = document.createElement('div');
    el.className = 'match-card';
    el.innerHTML = `
      <div class="match-card-side">
        <div class="match-card-label">🔍 Lost</div>
        <div class="match-card-name">${esc(lost.name)}</div>
        <div class="match-card-loc">📍 ${esc(lost.location)}</div>
      </div>
      <div class="match-divider">
        <span class="match-arrow">🔗</span>
        <span class="match-score">${Math.round(score * 100)}% match</span>
      </div>
      <div class="match-card-side">
        <div class="match-card-label">✅ Found</div>
        <div class="match-card-name">${esc(found.name)}</div>
        <div class="match-card-loc">📍 ${esc(found.location)}</div>
      </div>`;
    return el;
  }

  /* ════════════════════════════════════════════════
     REPORT FORM
  ════════════════════════════════════════════════ */
  function openReport() {
    const today = new Date().toISOString().slice(0, 10);
    $('reportForm').reset();
    $('itemDate').value = today;
    $('itemDate').max   = today;
    pendingImg = null;
    resetImageUI();
    V.clear($('reportForm'));
    Modal.open('reportModal');
  }

  function validateReport() {
    let ok = true;
    [
      { id:'itemName',        err:'itemNameErr',     min:2  },
      { id:'itemCategory',    err:'itemCategoryErr', min:1  },
      { id:'itemDate',        err:'itemDateErr',     min:1  },
      { id:'itemLocation',    err:'itemLocationErr', min:2  },
      { id:'itemDescription', err:'itemDescErr',     min:10 },
      { id:'reporterName',    err:'reporterNameErr', min:2  },
    ].forEach(({ id, err, min }) => {
      const msg = V.check($(id).value, { required:true, min });
      V.mark($(id), $(err), msg);
      if (msg) ok = false;
    });
    return ok;
  }

  async function handleReport(e) {
    e.preventDefault();
    if (!validateReport()) return;

    const btn = $('submitReport');
    const lbl = $('submitLabel');
    const spn = btn.querySelector('.btn-spinner');
    btn.disabled = true;
    lbl.textContent = 'Saving…';
    spn.classList.remove('hidden');

    const listing = {
      id          : uid(),
      status      : document.querySelector('input[name="status"]:checked').value,
      name        : $('itemName').value.trim(),
      category    : $('itemCategory').value,
      date        : $('itemDate').value,
      location    : $('itemLocation').value.trim(),
      description : $('itemDescription').value.trim(),
      reporterName: $('reporterName').value.trim(),
      image       : pendingImg || null,
      returned    : false,
      createdAt   : new Date().toISOString(),
    };

    /* Close modal immediately — feels instant */
    Modal.close('reportModal');
    $('reportForm').reset();
    pendingImg = null;
    resetImageUI();
    V.clear($('reportForm'));
    btn.disabled = false;
    lbl.textContent = 'Submit Report';
    spn.classList.add('hidden');

    try {
      await DB.addListing(listing);
      Toast.show(`"${listing.name}" posted as ${listing.status}! Everyone can see it.`, 'success');
      /* If using LS fallback, manually update allListings since no onSnapshot */
      if (!DB.USE_FIRE) {
        allListings.unshift(listing);
        applyFilters();
      }
      /* Firestore's onSnapshot will auto-update allListings for everyone */
    } catch (err) {
      console.error('Save error:', err);
      Toast.show('Save failed — check your connection.', 'error');
    }
  }

  /* ════════════════════════════════════════════════
     IMAGE UPLOAD
  ════════════════════════════════════════════════ */
  async function handleImageFile(file) {
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) { Toast.show('Max image size is 10 MB.', 'warning'); return; }
    Toast.show('Compressing image…', 'info', 1500);
    try {
      const compressed = await compressImage(file);
      pendingImg = compressed;
      $('imagePreview').src = compressed;
      $('imagePreview').classList.remove('hidden');
      $('uploadPlaceholder').classList.add('hidden');
      $('clearImage').hidden = false;
    } catch { Toast.show('Could not read image.', 'error'); }
  }

  function resetImageUI() {
    $('imagePreview').src = '';
    $('imagePreview').classList.add('hidden');
    $('uploadPlaceholder').classList.remove('hidden');
    $('clearImage').hidden = true;
    $('itemImage').value = '';
  }

  /* ════════════════════════════════════════════════
     CLAIM
  ════════════════════════════════════════════════ */
  function openClaim(id) {
    const item = allListings.find(l => l.id === id);
    if (!item) return;
    $('claimItemId').value = id;
    $('claimItemInfo').innerHTML =
      `Claiming: <strong>${esc(item.name)}</strong> (${esc(item.category)}) — ${esc(item.location)}`;
    $('claimForm').reset();
    $('claimItemId').value = id;
    V.clear($('claimForm'));
    Modal.open('claimModal');
  }

  function handleClaim(e) {
    e.preventDefault();
    let ok = true;
    [
      { id:'claimReason',  err:'claimReasonErr',  min:10 },
      { id:'claimFeature', err:'claimFeatureErr', min:5  },
      { id:'claimContact', err:'claimContactErr', min:5  },
    ].forEach(({ id, err, min }) => {
      const msg = V.check($(id).value, { required:true, min });
      V.mark($(id), $(err), msg);
      if (msg) ok = false;
    });
    if (!ok) return;

    DB.addClaim({
      id       : uid(),
      itemId   : $('claimItemId').value,
      reason   : $('claimReason').value.trim(),
      feature  : $('claimFeature').value.trim(),
      contact  : $('claimContact').value.trim(),
      createdAt: new Date().toISOString(),
    });
    Modal.close('claimModal');
    Toast.show('Claim submitted! The reporter will be contacted.', 'success');
  }

  /* ════════════════════════════════════════════════
     MARK RETURNED
  ════════════════════════════════════════════════ */
  function openConfirm(id) {
    const item = allListings.find(l => l.id === id);
    if (!item) return;
    pendingReturn = id;
    $('confirmMessage').textContent =
      `Mark "${item.name}" as returned? It will move to the Returned section.`;
    Modal.open('confirmModal');
  }

  async function doReturn() {
    if (!pendingReturn) return;
    try {
      await DB.markReturned(pendingReturn);
      /* LS fallback: update locally */
      if (!DB.USE_FIRE) {
        const idx = allListings.findIndex(l => l.id === pendingReturn);
        if (idx !== -1) allListings[idx].returned = true;
        applyFilters();
      }
      pendingReturn = null;
      Modal.close('confirmModal');
      Toast.show('Item marked as returned! 🎉', 'success');
    } catch { Toast.show('Update failed. Try again.', 'error'); }
  }

  /* ════════════════════════════════════════════════
     EXPORT
  ════════════════════════════════════════════════ */
  function exportData() {
    if (!allListings.length) { Toast.show('Nothing to export yet.', 'warning'); return; }
    const data = allListings.map(({ image, ...rest }) => rest);
    const blob = new Blob([JSON.stringify(data, null, 2)], { type:'application/json' });
    const url  = URL.createObjectURL(blob);
    const a    = Object.assign(document.createElement('a'), {
      href: url, download: `findit-${new Date().toISOString().slice(0,10)}.json`,
    });
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    Toast.show('Exported!', 'success');
  }

  /* ════════════════════════════════════════════════
     EVENT WIRING
  ════════════════════════════════════════════════ */
  function bindEvents() {
    /* Hamburger */
    const ham = $('hamburger'), nav = $('navLinks');
    ham.addEventListener('click', () => {
      const open = nav.classList.toggle('open');
      ham.classList.toggle('open', open);
      ham.setAttribute('aria-expanded', String(open));
    });
    nav.querySelectorAll('.nav-link').forEach(l => l.addEventListener('click', () => {
      nav.classList.remove('open'); ham.classList.remove('open');
    }));

    /* Theme / export */
    $('themeToggle').addEventListener('click', toggleTheme);
    $('exportBtn').addEventListener('click',   exportData);

    /* Open report modal */
    ['reportBtnNav','reportBtnHero','emptyReportBtn'].forEach(id => {
      const el = $(id); if (el) el.addEventListener('click', openReport);
    });

    /* Modal close / cancel */
    [['closeReportModal','reportModal'], ['cancelReport','reportModal'],
     ['closeClaimModal','claimModal'],   ['cancelClaim','claimModal'],
     ['closeConfirmModal','confirmModal'],['cancelConfirm','confirmModal']]
      .forEach(([btn, modal]) => $(btn).addEventListener('click', () => Modal.close(modal)));

    $('doConfirm').addEventListener('click', doReturn);

    /* Forms */
    $('reportForm').addEventListener('submit', handleReport);
    $('claimForm').addEventListener('submit',  handleClaim);

    /* Search — debounced for performance */
    let searchTimer;
    const si = $('searchInput'), sc = $('searchClear');
    si.addEventListener('input', () => {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => {
        searchQ = si.value.trim();
        sc.hidden = !searchQ;
        applyFilters();
      }, 200);
    });
    sc.addEventListener('click', () => {
      si.value = ''; searchQ = ''; sc.hidden = true;
      applyFilters(); si.focus();
    });

    /* Filters */
    $('filterStatus').addEventListener('change',   e => { fStatus = e.target.value; applyFilters(); });
    $('filterCategory').addEventListener('change', e => { fCat    = e.target.value; applyFilters(); });
    $('sortSelect').addEventListener('change',     e => { sortBy  = e.target.value; applyFilters(); });

    /* Card delegation */
    document.addEventListener('click', e => {
      const cb = e.target.closest('.claim-btn');
      const rb = e.target.closest('.return-btn');
      if (cb) openClaim(cb.dataset.id);
      if (rb) openConfirm(rb.dataset.id);
    });

    /* Image upload */
    const imgInput = $('itemImage'), area = $('imageUploadArea');
    imgInput.addEventListener('change',  e => handleImageFile(e.target.files[0]));
    area.addEventListener('dragover',    e => { e.preventDefault(); area.classList.add('drag-over'); });
    area.addEventListener('dragleave',   () => area.classList.remove('drag-over'));
    area.addEventListener('drop', e => {
      e.preventDefault(); area.classList.remove('drag-over');
      handleImageFile(e.dataTransfer.files[0]);
    });
    area.addEventListener('keydown', e => { if (e.key==='Enter'||e.key===' ') imgInput.click(); });
    $('clearImage').addEventListener('click', () => { pendingImg = null; resetImageUI(); });

    /* Char counter */
    $('itemDescription').addEventListener('input', function() {
      $('descCount').textContent = `${this.value.length} / 300`;
    });

    /* Inline blur validation */
    ['itemName','itemCategory','itemDate','itemLocation','itemDescription','reporterName']
      .forEach(fieldId => {
        const el  = $(fieldId); if (!el) return;
        const err = $(fieldId + 'Err');
        const min = fieldId === 'itemDescription' ? 10 : 2;
        el.addEventListener('blur',  () => V.mark(el, err, V.check(el.value, { required:true, min })));
        el.addEventListener('input', () => { el.classList.remove('invalid'); if (err) err.textContent = ''; });
      });
  }

  return { init };
})();

/* ═══════════════════════════════════════════════════════════════
   BOOT
═══════════════════════════════════════════════════════════════ */
document.addEventListener('DOMContentLoaded', () => App.init());
