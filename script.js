/* ==========================================================
   Samrin · Wedding Reception — script.js
   All event information lives in CONFIG. Edit only this block.
   ========================================================== */
const CONFIG = {
  bride: 'Samrin',
  groom: '',                                   // none supplied: names show bride only
  eventTitle: 'Wedding Reception',
  date: '2026-12-23',                          // YYYY-MM-DD  (same as the Mehendi — please confirm)
  time: '18:00',                               // 24h HH:MM, Asia/Kolkata
  timezone: 'Asia/Kolkata',
  utcOffset: '+05:30',                         // IST has no daylight saving
  venue: 'Royal Convention Centre',
  address: 'Marampally, Aluva, Ernakulam',
  mapsUrl: '',                                 // paste a Google Maps link, or leave empty to auto-generate from the address
  music: 'assets/music.mp3'                    // set to '' to remove the music button
};

const $  = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- derived values ---------- */
const hasDate = /^\d{4}-\d{2}-\d{2}$/.test(CONFIG.date);
const hasTime = /^\d{2}:\d{2}$/.test(CONFIG.time);
const startMs = hasDate && hasTime ? Date.parse(`${CONFIG.date}T${CONFIG.time}:00${CONFIG.utcOffset}`) : NaN;
const hasStart = Number.isFinite(startMs);
const hasVenue = Boolean(CONFIG.venue || CONFIG.address);
const coupleName = CONFIG.groom ? `${CONFIG.bride} & ${CONFIG.groom}` : CONFIG.bride;

function mapsLink() {
  if (CONFIG.mapsUrl) return CONFIG.mapsUrl;
  const q = [CONFIG.venue, CONFIG.address].filter(Boolean).join(', ');
  return q ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}` : '';
}

/* ---------- render event info ---------- */
function render() {
  document.title = `${coupleName} | ${CONFIG.eventTitle}`;
  $$('[data-couple]').forEach(el => (el.textContent = coupleName));
  $('[data-bride]').textContent = CONFIG.bride;

  if (CONFIG.groom) {
    const names = $('.names');
    names.insertAdjacentHTML('beforeend',
      '<span class="amp r4" aria-label="and">&amp;</span><span class="name r5"></span>');
    names.lastElementChild.textContent = CONFIG.groom;
    $('[data-bride]').classList.remove('solo');
  }

  // date block: weekday is derived from the date, never typed
  if (hasDate) {
    const d = new Date(`${CONFIG.date}T12:00:00${CONFIG.utcOffset}`);
    const fmt = o => new Intl.DateTimeFormat('en-IN', { timeZone: CONFIG.timezone, ...o }).format(d);
    $('[data-weekday]').textContent = fmt({ weekday: 'long' });
    $('[data-day]').textContent = fmt({ day: 'numeric' });
    $('[data-month]').textContent = `${fmt({ month: 'long' })} ${fmt({ year: 'numeric' })}`;
    if (hasTime) {
      const t = new Date(startMs);
      $('[data-time]').textContent = new Intl.DateTimeFormat('en-IN',
        { timeZone: CONFIG.timezone, hour: 'numeric', minute: '2-digit', hour12: true }).format(t).toUpperCase();
    } else $('[data-time]').hidden = true;
    $('[data-date-set]').hidden = false;
    $('[data-date-unset]').hidden = true;
  }

  $('[data-venue]').textContent = CONFIG.venue;
  $('[data-address]').textContent = CONFIG.address;

  const maps = mapsLink();
  const mapBtn = $('[data-maps]');
  if (maps) { mapBtn.href = maps; mapBtn.hidden = false; }
  if (hasStart && hasVenue) $('[data-calendar]').hidden = false;
}

/* ---------- countdown ---------- */
function countdown() {
  const box = $('[data-countdown]');
  if (!hasStart) return;                       // not configured: stays hidden
  box.hidden = false;
  const timer = $('[data-timer]'), begun = $('[data-begun]');
  const pad = n => String(n).padStart(2, '0');
  const units = Object.fromEntries($$('[data-unit]').map(el => [el.dataset.unit, el]));
  let id;
  const tick = () => {
    const left = startMs - Date.now();
    if (left <= 0) {
      clearInterval(id);
      timer.hidden = true; begun.hidden = false;
      return;
    }
    const s = Math.floor(left / 1000);
    units.days.textContent = pad(Math.floor(s / 86400));
    units.hours.textContent = pad(Math.floor(s / 3600) % 24);
    units.minutes.textContent = pad(Math.floor(s / 60) % 60);
    units.seconds.textContent = pad(s % 60);
  };
  tick();
  if (startMs - Date.now() > 0) id = setInterval(tick, 1000);
}

/* ---------- calendar (.ics) ---------- */
function icsEscape(t) { return String(t).replace(/\\/g, '\\\\').replace(/;/g, '\;').replace(/,/g, '\\,').replace(/\n/g, '\\n'); }
function icsStamp(ms) { return new Date(ms).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, ''); }
function fold(line) {
  const out = []; while (line.length > 74) { out.push(line.slice(0, 74)); line = ' ' + line.slice(74); } out.push(line); return out.join('\r\n');
}
function downloadCalendar() {
  if (!hasStart) return;
  const start = new Date(startMs);
  // floating-free: TZID + local time keeps it in IST for every guest
  const local = `${CONFIG.date.replace(/-/g, '')}T${CONFIG.time.replace(':', '')}00`;
  const lines = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Wedding Reception Invitation//EN', 'CALSCALE:GREGORIAN',
    'BEGIN:VTIMEZONE', `TZID:${CONFIG.timezone}`,
    'BEGIN:STANDARD', 'DTSTART:19700101T000000', `TZOFFSETFROM:${CONFIG.utcOffset.replace(':', '')}`, `TZOFFSETTO:${CONFIG.utcOffset.replace(':', '')}`, 'TZNAME:IST', 'END:STANDARD',
    'END:VTIMEZONE',
    'BEGIN:VEVENT',
    `UID:reception-${CONFIG.date}@wedding-invitation`,
    `DTSTAMP:${icsStamp(Date.now())}`,
    `DTSTART;TZID=${CONFIG.timezone}:${local}`,
    `SUMMARY:${icsEscape(`${coupleName} – ${CONFIG.eventTitle}`)}`,
    `LOCATION:${icsEscape([CONFIG.venue, CONFIG.address].filter(Boolean).join(', '))}`,
    ...(mapsLink() ? [`URL:${mapsLink()}`] : []),
    'END:VEVENT', 'END:VCALENDAR'
  ].map(fold);
  const blob = new Blob([lines.join('\r\n') + '\r\n'], { type: 'text/calendar;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'wedding-reception.ics';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1500);
}

/* ---------- share ---------- */
let toastTimer;
function toast(msg) {
  const t = $('[data-toast]'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
}
async function share() {
  const data = {
    title: `${coupleName} | ${CONFIG.eventTitle}`,
    text: `You are warmly invited to the wedding reception of ${coupleName}.`,
    url: location.href
  };
  try {
    if (navigator.share) { await navigator.share(data); return; }
    await navigator.clipboard.writeText(data.url);
    toast('Invitation link copied');
  } catch (e) {
    if (e && e.name === 'AbortError') return;
    try {                                       // legacy clipboard fallback
      const ta = document.createElement('textarea');
      ta.value = data.url; ta.style.cssText = 'position:fixed;opacity:0';
      document.body.appendChild(ta); ta.select();
      const ok = document.execCommand('copy'); ta.remove();
      toast(ok ? 'Invitation link copied' : 'Please copy the page address');
    } catch { toast('Please copy the page address'); }
  }
}

/* ---------- scroll reveal ---------- */
function reveal() {
  if (!('IntersectionObserver' in window)) return;
  document.documentElement.classList.add('js');
  const io = new IntersectionObserver(entries => entries.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
  }), { threshold: .12, rootMargin: '0px 0px -6% 0px' });
  $$('.reveal').forEach(el => io.observe(el));
}

/* ---------- petals (8, lightweight) ---------- */
function petals() {
  if (reduceMotion) return;
  const host = $('.petals'), tones = [['#FBF3EA', '#EAD9CC'], ['#F4DDD6', '#E3C0B8'], ['#FFFFFF', '#EFE6D8']];
  const frag = document.createDocumentFragment();
  for (let i = 0; i < 8; i++) {
    const p = document.createElement('i'), [c1, c2] = tones[i % tones.length];
    p.className = 'petal';
    p.style.cssText = `--x:${(6 + i * 12 + Math.random() * 6).toFixed(1)}%;--w:${(11 + Math.random() * 7).toFixed(0)}px;` +
      `--t:${(15 + Math.random() * 10).toFixed(1)}s;--d:${(-Math.random() * 22).toFixed(1)}s;--s:${(3.5 + Math.random() * 3).toFixed(1)}s;--c1:${c1};--c2:${c2}`;
    frag.appendChild(p);
  }
  host.appendChild(frag);
}

/* ---------- music (tries to autoplay; browsers that block it start on the first tap/scroll/key) ---------- */
function music() {
  if (!CONFIG.music) return;
  const btn = $('[data-music]'), audio = new Audio(CONFIG.music);
  audio.loop = true; audio.preload = 'auto';
  btn.hidden = false;
  const set = on => {
    btn.classList.toggle('playing', on);
    btn.setAttribute('aria-pressed', String(on));
    btn.setAttribute('aria-label', on ? 'Pause music' : 'Play music');
  };
  audio.addEventListener('play', () => set(true));
  audio.addEventListener('pause', () => set(false));

  const evs = ['pointerdown', 'touchend', 'keydown', 'wheel'];
  const unlock = e => {
    if (e.target && btn.contains(e.target)) return cleanup();   // the button handles itself
    audio.play().then(cleanup).catch(() => {});
  };
  const cleanup = () => evs.forEach(n => removeEventListener(n, unlock, true));
  evs.forEach(n => addEventListener(n, unlock, { capture: true, passive: true }));

  btn.addEventListener('click', () => { audio.paused ? audio.play().catch(() => {}) : audio.pause(); });
  audio.play().then(cleanup).catch(() => {});                   // attempt on load
}

/* ---------- init ---------- */
render();
countdown();
reveal();
petals();
music();
$('[data-calendar]').addEventListener('click', downloadCalendar);
$('[data-share]').addEventListener('click', share);
