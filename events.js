/* Upcoming Events (community.html)
   Reads the published Google Sheet CSV named in data/events-config.json ("csv_url").
   If csv_url is empty, or the Sheet can't be loaded, it falls back to data/events.json (sample events).
   Events are never written into the HTML. */
(function () {
  var list = document.getElementById('events-list');
  if (!list) return;
  var note = document.getElementById('events-note');
  var CONFIG_URL = 'data/events-config.json';
  var FALLBACK_URL = 'data/events.json';

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function get(u) { return fetch(u, { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status + ' for ' + u); return r.text(); }); }

  /* ---- CSV parser (handles quotes, commas and line breaks inside cells) ---- */
  function parseCSV(text) {
    text = String(text).replace(/^\uFEFF/, '');
    var rows = [], row = [], cell = '', q = false, i, c;
    for (i = 0; i < text.length; i++) {
      c = text[i];
      if (q) {
        if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; }
        else cell += c;
      } else if (c === '"') q = true;
      else if (c === ',') { row.push(cell); cell = ''; }
      else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
      else cell += c;
    }
    if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
    return rows;
  }

  var MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
  function mkDate(y, m, d) {
    if (y < 100) y += 2000;
    if (m < 1 || m > 12 || d < 1 || d > 31) return null;
    var dt = new Date(y, m - 1, d);
    if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) return null;
    return { y: y, m: m, d: d };
  }
  function parseDate(s) {
    s = String(s || '').trim().replace(/(\d)(st|nd|rd|th)\b/gi, '$1');
    if (!s) return null;
    var m;
    // Google Form timestamp: "12/22/2026 17:03:11" -> use the date part only if the whole thing is a timestamp
    if ((m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T].*)?$/))) return mkDate(+m[1], +m[2], +m[3]);
    if ((m = s.match(/^(?:[A-Za-z]+,?\s+)?(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{2}|\d{4})$/))) return mkDate(+m[3], +m[1], +m[2]);
    if ((m = s.match(/^(?:[A-Za-z]+,?\s+)?([A-Za-z]{3,9})\.?\s+(\d{1,2}),?\s+(\d{2}|\d{4})$/))) { var mo = MONTHS[m[1].slice(0, 3).toLowerCase()]; return mo ? mkDate(+m[3], mo, +m[2]) : null; }
    if ((m = s.match(/^(?:[A-Za-z]+,?\s+)?(\d{1,2})\s+([A-Za-z]{3,9})\.?,?\s+(\d{2}|\d{4})$/))) { var mo2 = MONTHS[m[2].slice(0, 3).toLowerCase()]; return mo2 ? mkDate(+m[3], mo2, +m[1]) : null; }
    return null;
  }
  /* returns minutes after midnight, null if blank, undefined if unreadable */
  function parseTime(s) {
    s = String(s || '').trim().toLowerCase().replace(/\./g, '').replace(/\s+/g, ' ');
    if (!s) return null;
    if (s === 'noon' || s === '12 noon') return 720;
    if (s === 'midnight') return 0;
    var m = s.match(/^(\d{1,2})(?:[:h](\d{2}))?\s*(am|pm|a|p)?$/);
    if (!m) return undefined;
    var h = +m[1], mi = m[2] ? +m[2] : 0, ap = m[3] ? m[3][0] : '';
    if (mi > 59) return undefined;
    if (ap) { if (h < 1 || h > 12) return undefined; if (ap === 'p' && h !== 12) h += 12; if (ap === 'a' && h === 12) h = 0; }
    else if (h > 23) return undefined;
    return h * 60 + mi;
  }
  function fmtTime(min) {
    var h = Math.floor(min / 60), mi = min % 60, ap = h >= 12 ? 'PM' : 'AM';
    h = h % 12; if (h === 0) h = 12;
    return h + (mi ? ':' + (mi < 10 ? '0' : '') + mi : '') + ' ' + ap;
  }
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  function norm(h) { return String(h || '').toLowerCase().replace(/[^a-z]/g, ''); }
  function colIndex(headers, names) {
    for (var i = 0; i < headers.length; i++) { var h = norm(headers[i]); for (var j = 0; j < names.length; j++) if (h === names[j]) return i; }
    return -1;
  }

  /* rows: array of arrays (first row = headers). Returns parsed events. */
  function rowsToEvents(rows, sourceLabel) {
    // find the header row (first row that has an "Event" and a "Date" column), skipping blank rows above
    var hi = -1, cols = null;
    for (var r = 0; r < Math.min(rows.length, 10); r++) {
      var c = { event: colIndex(rows[r], ['event', 'eventname', 'title', 'name']), date: colIndex(rows[r], ['date', 'eventdate', 'startdate']) };
      if (c.event >= 0 && c.date >= 0) {
        hi = r;
        c.start = colIndex(rows[r], ['starttime', 'start', 'time', 'begintime']);
        c.end = colIndex(rows[r], ['endtime', 'end', 'finishtime']);
        c.loc = colIndex(rows[r], ['location', 'place', 'where']);
        c.notes = colIndex(rows[r], ['notes', 'note', 'details', 'description']);
        cols = c; break;
      }
    }
    if (hi < 0) { console.warn('[events] No header row with "Event" and "Date" columns found in ' + sourceLabel + '.'); return []; }
    var out = [];
    for (var k = hi + 1; k < rows.length; k++) {
      var row = rows[k];
      if (!row || row.every(function (v) { return String(v).trim() === ''; })) continue;
      var get_ = function (idx) { return idx >= 0 && row[idx] != null ? String(row[idx]).trim() : ''; };
      var title = get_(cols.event), dateRaw = get_(cols.date);
      var d = parseDate(dateRaw);
      if (!title || !d) { console.warn('[events] Skipped row ' + (k + 1) + ' in ' + sourceLabel + ': ' + (!title ? 'no event name' : 'could not read the date "' + dateRaw + '"'), row); continue; }
      var st = parseTime(get_(cols.start)), en = parseTime(get_(cols.end));
      if (st === undefined) { console.warn('[events] Row ' + (k + 1) + ': could not read start time "' + get_(cols.start) + '", showing the date only.'); st = null; }
      if (en === undefined) { console.warn('[events] Row ' + (k + 1) + ': could not read end time "' + get_(cols.end) + '", ignoring it.'); en = null; }
      out.push({ title: title, date: d, start: st, end: en, location: get_(cols.loc), notes: get_(cols.notes), sample: /^\s*sample\b/i.test(title) });
    }
    return out;
  }

  function jsonToEvents(txt) {
    var d = JSON.parse(txt), arr = Array.isArray(d) ? d : (d.events || []);
    var rows = [['Event', 'Date', 'Start time', 'End time', 'Location', 'Notes', 'Sample']];
    var flags = [];
    arr.forEach(function (o) { rows.push([o.event, o.date, o.start, o.end, o.location, o.notes]); flags.push(!!o.sample); });
    var ev = rowsToEvents(rows, 'data/events.json');
    return ev;
  }

  function upcoming(events, now) {
    now = now || new Date();
    return events.filter(function (e) {
      var endMin = e.end != null ? e.end : (e.start != null ? e.start + 120 : 24 * 60 - 1);
      if (e.end != null && e.start != null && e.end < e.start) endMin = 24 * 60 - 1; // crosses midnight: keep through the day
      var endAt = new Date(e.date.y, e.date.m - 1, e.date.d, Math.floor(endMin / 60), endMin % 60, 59);
      if (e.end == null && e.start == null) endAt = new Date(e.date.y, e.date.m - 1, e.date.d, 23, 59, 59);
      e.sortKey = new Date(e.date.y, e.date.m - 1, e.date.d, e.start != null ? Math.floor(e.start / 60) : 0, e.start != null ? e.start % 60 : 0).getTime();
      return endAt.getTime() >= now.getTime();
    }).sort(function (a, b) { return a.sortKey - b.sortKey; });
  }

  function card(e) {
    var dt = new Date(e.date.y, e.date.m - 1, e.date.d);
    var time = e.start != null ? fmtTime(e.start) + (e.end != null ? ' – ' + fmtTime(e.end) : '') : (e.end != null ? 'Until ' + fmtTime(e.end) : '');
    var title = e.sample ? e.title.replace(/^\s*sample\s*[:\-–]?\s*/i, '') : e.title;
    return '<article class="ev-card' + (e.sample ? ' ev-sample' : '') + '">' +
      (e.sample ? '<span class="ev-tag">Sample</span>' : '') +
      '<div class="ev-date" aria-hidden="true"><span class="ev-mon">' + MON[e.date.m - 1] + '</span><span class="ev-day">' + e.date.d + '</span><span class="ev-dow">' + DOW[dt.getDay()] + '</span></div>' +
      '<div class="ev-body"><h3>' + esc(title) + '</h3>' +
      '<p class="ev-when"><span class="vh">Date: </span>' + DOW[dt.getDay()] + ', ' + MON[e.date.m - 1] + ' ' + e.date.d + ', ' + e.date.y + (time ? ' &middot; ' + esc(time) : '') + '</p>' +
      (e.location ? '<p class="ev-loc"><strong>Where:</strong> ' + esc(e.location) + '</p>' : '') +
      (e.notes ? '<p class="ev-notes">' + esc(e.notes) + '</p>' : '') +
      '</div></article>';
  }

  function render(events, isSampleSource) {
    var up = upcoming(events);
    if (!up.length) { list.innerHTML = '<p class="ev-empty">No upcoming events posted yet.</p>'; }
    else list.innerHTML = up.map(card).join('');
    if (note) {
      var anySample = isSampleSource || up.some(function (e) { return e.sample; });
      note.hidden = !anySample;
      note.textContent = anySample ? 'Events marked "Sample" are examples only, not real events.' : '';
    }
  }

  function fallback(why) {
    if (why) console.warn('[events] ' + why + ' Showing the saved events from data/events.json instead.');
    return get(FALLBACK_URL).then(function (t) { render(jsonToEvents(t), true); })
      .catch(function (err) { console.warn('[events] Could not load data/events.json:', err); list.innerHTML = '<p class="ev-empty">No upcoming events posted yet.</p>'; });
  }

  get(CONFIG_URL).then(function (t) {
    var cfg = JSON.parse(t), url = String(cfg.csv_url || '').trim();
    if (!url || /PASTE|PLACEHOLDER/i.test(url)) return fallback('');
    if (!/^https:\/\/docs\.google\.com\//.test(url)) return fallback('The events Sheet link in data/events-config.json does not look like a Google Sheets link.');
    return get(url).then(function (csv) {
      if (/^\s*</.test(csv)) throw new Error('The Sheet link returned a web page, not CSV. Check that it is published to the web as CSV.');
      render(rowsToEvents(parseCSV(csv), 'the Google Sheet'), false);
    }).catch(function (err) { return fallback('Could not load the events Google Sheet (' + err.message + ').'); });
  }).catch(function (err) { return fallback('Could not load data/events-config.json (' + err.message + ').'); });

  // exposed for testing only
  window.PalmsEvents = { parseCSV: parseCSV, parseDate: parseDate, parseTime: parseTime, rowsToEvents: rowsToEvents, upcoming: upcoming };
})();
