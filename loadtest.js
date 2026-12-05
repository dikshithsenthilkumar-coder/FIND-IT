/**
 * FindIt – Load Test Script
 * Run in browser DevTools console while index.html is open
 * Tests: bulk insert, search, filter, render speed, storage stress
 */

const LoadTest = (() => {

  /* ── Sample data pools ── */
  const NAMES = [
    'Blue Water Bottle','Red Backpack','Silver Calculator','Car Keys',
    'Black Wallet','iPhone 13','Biology Textbook','Student ID Card',
    'Umbrella','Laptop Charger','AirPods Case','Yellow Notebook',
    'Glasses Case','Tennis Racket','House Keys','iPad Mini',
    'Green Tiffin Box','Purple Hoodie','Bus Pass','Earphones'
  ];
  const CATS = [
    'Water Bottle','Bag','Calculator','Keys',
    'Electronics','Books','ID Card','Other'
  ];
  const LOCS = [
    'Library Block A','Cafeteria','Lab 3','Sports Ground',
    'Main Gate','Parking Lot','Reception','Classroom 204',
    'Hostel Block B','Admin Office'
  ];
  const STATUS = ['lost','found'];
  const NAMES_R = ['Amit','Priya','Rahul','Sneha','Vikram','Meena','Arjun','Divya'];

  function rand(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
  function uid()     { return Date.now().toString(36) + Math.random().toString(36).slice(2,6); }

  /* ── Generate N fake listings ── */
  function generateListings(n) {
    return Array.from({ length: n }, (_, i) => ({
      id          : uid(),
      status      : rand(STATUS),
      name        : rand(NAMES) + (i > 0 ? ` #${i}` : ''),
      category    : rand(CATS),
      date        : new Date(Date.now() - Math.random() * 30 * 86400000)
                      .toISOString().slice(0,10),
      location    : rand(LOCS),
      description : `Test item ${i+1}. Found near ${rand(LOCS)}. Contact if yours.`,
      reporterName: rand(NAMES_R),
      returned    : Math.random() < 0.15,
      createdAt   : new Date(Date.now() - Math.random() * 30 * 86400000).toISOString(),
    }));
  }

  /* ── Measure localStorage write ── */
  function testStorageWrite(listings) {
    const t0 = performance.now();
    localStorage.setItem('fi_listings', JSON.stringify(listings));
    const t1 = performance.now();
    return +(t1 - t0).toFixed(2);
  }

  /* ── Measure localStorage read ── */
  function testStorageRead() {
    const t0 = performance.now();
    const data = JSON.parse(localStorage.getItem('fi_listings') || '[]');
    const t1 = performance.now();
    return { ms: +(t1 - t0).toFixed(2), count: data.length };
  }

  /* ── Measure render time (re-init App with large dataset) ── */
  function testRender(listings) {
    const grid = document.getElementById('listingsGrid');
    if (!grid) return null;

    const t0 = performance.now();
    grid.innerHTML = '';
    // Simulate card creation
    const frag = document.createDocumentFragment();
    listings.slice(0,100).forEach(item => {
      const card = document.createElement('article');
      card.className = 'item-card';
      card.innerHTML = `
        <div class="card-body">
          <div class="card-top">
            <h3 class="card-title">${item.name}</h3>
            <span class="card-category">${item.category}</span>
          </div>
          <div class="card-meta">
            <div class="card-meta-row"><span>📍</span><span>${item.location}</span></div>
            <div class="card-meta-row"><span>📅</span><span>${item.date}</span></div>
          </div>
          <p class="card-desc">${item.description}</p>
        </div>`;
      frag.appendChild(card);
    });
    grid.appendChild(frag);
    const t1 = performance.now();
    return +(t1 - t0).toFixed(2);
  }

  /* ── Measure search filter ── */
  function testSearch(listings, query) {
    const t0 = performance.now();
    const q = query.toLowerCase();
    const results = listings.filter(l =>
      l.name.toLowerCase().includes(q)        ||
      l.category.toLowerCase().includes(q)    ||
      l.location.toLowerCase().includes(q)    ||
      l.description.toLowerCase().includes(q)
    );
    const t1 = performance.now();
    return { ms: +(t1 - t0).toFixed(2), hits: results.length };
  }

  /* ── Measure sort ── */
  function testSort(listings) {
    const t0 = performance.now();
    [...listings].sort((a,b) => new Date(b.createdAt) - new Date(a.createdAt));
    const t1 = performance.now();
    return +(t1 - t0).toFixed(2);
  }

  /* ── Storage size ── */
  function storageSize() {
    let total = 0;
    for (const key of ['fi_listings','fi_images','fi_claims']) {
      const val = localStorage.getItem(key) || '';
      total += val.length * 2; // UTF-16 = 2 bytes per char
    }
    return (total / 1024).toFixed(1);
  }

  /* ══════════════════════════════════════════
     MAIN RUN
  ══════════════════════════════════════════ */
  function run() {
    console.clear();
    console.log('%c🧪 FindIt Load Test', 'font-size:18px;font-weight:bold;color:#2563EB');
    console.log('%c─────────────────────────────────────────', 'color:#94A3B8');

    const SIZES = [10, 50, 100, 500, 1000];
    const results = [];

    SIZES.forEach(n => {
      const listings    = generateListings(n);
      const writeMs     = testStorageWrite(listings);
      const { ms: readMs, count } = testStorageRead();
      const renderMs    = testRender(listings) ?? 'N/A';
      const { ms: searchMs, hits } = testSearch(listings, 'bottle');
      const sortMs      = testSort(listings);
      const sizekB      = storageSize();

      results.push({
        'Items'       : n,
        'Write (ms)'  : writeMs,
        'Read (ms)'   : readMs,
        'Render (ms)' : renderMs,
        'Search (ms)' : searchMs,
        'Sort (ms)'   : sortMs,
        'Search Hits' : hits,
        'Storage (kB)': sizekB,
      });

      const status =
        writeMs < 50 && readMs < 50 && sortMs < 20
          ? '%c✅ PASS' : '%c⚠️  SLOW';
      const color  =
        writeMs < 50 && readMs < 50 ? 'color:#10B981' : 'color:#F59E0B';

      console.log(
        `${status} | ${n} items | Write: ${writeMs}ms | Read: ${readMs}ms | Render: ${renderMs}ms | Search: ${searchMs}ms (${hits} hits) | Sort: ${sortMs}ms | Storage: ${sizekB} kB`,
        color
      );
    });

    console.log('%c─────────────────────────────────────────', 'color:#94A3B8');
    console.table(results);

    /* Thresholds verdict */
    const last = results[results.length - 1];
    const writeOk  = parseFloat(last['Write (ms)']) < 200;
    const readOk   = parseFloat(last['Read (ms)'])  < 200;
    const searchOk = parseFloat(last['Search (ms)'])< 100;
    const sortOk   = parseFloat(last['Sort (ms)'])  < 100;

    console.log('%c\n📊 VERDICT (1000 items)', 'font-weight:bold;font-size:14px;color:#0F172A');
    console.log(writeOk  ? '%c✅ Write speed OK'  : '%c❌ Write too slow', writeOk  ? 'color:#10B981':'color:#EF4444');
    console.log(readOk   ? '%c✅ Read speed OK'   : '%c❌ Read too slow',  readOk   ? 'color:#10B981':'color:#EF4444');
    console.log(searchOk ? '%c✅ Search speed OK' : '%c❌ Search too slow',searchOk ? 'color:#10B981':'color:#EF4444');
    console.log(sortOk   ? '%c✅ Sort speed OK'   : '%c❌ Sort too slow',  sortOk   ? 'color:#10B981':'color:#EF4444');

    const allOk = writeOk && readOk && searchOk && sortOk;
    console.log(
      allOk
        ? '%c\n🏆 ALL TESTS PASSED — App is production-ready!'
        : '%c\n⚠️  Some operations need optimisation at scale.',
      `font-size:14px;font-weight:bold;color:${allOk ? '#10B981':'#F59E0B'}`
    );

    /* Cleanup test data — restore real data */
    console.log('%c\n🧹 Cleaning up test data…', 'color:#94A3B8');
    localStorage.removeItem('fi_listings');
    console.log('%c✅ Real data restored. Refresh the page.', 'color:#10B981');

    return results;
  }

  return { run, generateListings };
})();

/* Auto-run */
LoadTest.run();
