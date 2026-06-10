/**
 * BIG TEAM Check-in — Backend (Google Apps Script)
 * NatuHight Festival 2026
 *
 * Lightweight API on top of a Google Sheet.
 *  - setup()        : creates the Roster / Checkins / Summary sheets (run ONCE).
 *  - doGet()        : returns the roster (name list) for the typeahead + handles check-in.
 *  - processEvent   : records a check-in or check-out (smart toggle by current state).
 *  - getStatus      : returns a person's current state today (in/out/none) for the UI.
 *  - refreshSummary : rebuilds the live Summary (values, language-proof).
 *  - relabelEnglish : one-time migration to English headers/labels (no data loss).
 *  - dailyBackup()  : copies the file to a backup folder (daily trigger).
 *
 * Deploy: Deploy > New deployment > Web app
 *   - Execute as: Me
 *   - Who has access: Anyone
 * Copy the resulting /exec URL into index.html (CONFIG.endpoint).
 */

// ---------- Config ----------
var SHEET_ROSTER   = 'Roster';
var SHEET_CHECKINS = 'Checkins';
var SHEET_SUMMARY  = 'Summary';
var TZ             = 'Europe/Helsinki';

// Time cutoff to derive lunch/dinner from the timestamp.
// Before LUNCH_DINNER_SPLIT = lunch; from that hour on = dinner.
var LUNCH_DINNER_SPLIT = 16; // 16:00

// Miranda's source sheet (live Google Sheet, shared read-only with José).
// We read ONLY Name (col G) + role (col E) + the day matrix to filter.
// We NEVER read or store email (col F) or GSM (col H).
var SOURCE_ID    = 'PASTE_SOURCE_SHEET_ID_HERE'; // the source roster sheet (kept out of version control)
var SOURCE_SHEET = '2026';

// ---------- Setup (run once) ----------
function setup() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();

  var r = ss.getSheetByName(SHEET_ROSTER) || ss.insertSheet(SHEET_ROSTER);
  r.clear();
  r.getRange(1, 1, 1, 5).setValues([['Name', 'Team', 'Email', 'Phone', 'Active']]);
  r.getRange(2, 1, 1, 5).setValues([['José Noel Marenco', 'Media', '', '', 'YES']]);
  r.setFrozenRows(1);
  r.getRange(1, 1, 1, 5).setFontWeight('bold');

  var c = ss.getSheetByName(SHEET_CHECKINS) || ss.insertSheet(SHEET_CHECKINS);
  c.clear();
  c.getRange(1, 1, 1, 7).setValues([['Timestamp', 'Name', 'Date', 'Meal', 'Event', 'Source', 'DeviceId']]);
  c.setFrozenRows(1);
  c.getRange(1, 1, 1, 7).setFontWeight('bold');

  ss.getSheetByName(SHEET_SUMMARY) || ss.insertSheet(SHEET_SUMMARY);
  refreshSummary();

  ss.toast('Sheets created. Ready to use.', 'Setup', 5);
}

// ---------- One-time migration to English (no data loss) ----------
// Renames the old "Resumen" tab to "Summary", rewrites headers in place,
// and refreshes the summary. Run once after pasting this English version.
function relabelEnglish() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();

  var old = ss.getSheetByName('Resumen');
  if (old && !ss.getSheetByName(SHEET_SUMMARY)) old.setName(SHEET_SUMMARY);

  var r = ss.getSheetByName(SHEET_ROSTER);
  if (r) r.getRange(1, 1, 1, 5).setValues([['Name', 'Team', 'Email', 'Phone', 'Active']]);

  var c = ss.getSheetByName(SHEET_CHECKINS);
  if (c) c.getRange(1, 1, 1, 7).setValues([['Timestamp', 'Name', 'Date', 'Meal', 'Event', 'Source', 'DeviceId']]);

  refreshSummary();
  ss.toast('Sheet is now in English.', 'Done', 5);
}

// ---------- Sheet menu ----------
function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('Check-in')
    .addItem('1 · Create sheets (setup)', 'setup')
    .addItem("2 · Update roster from Miranda's sheet", 'syncRosterFromSource')
    .addItem('3 · Update summary', 'refreshSummary')
    .addToUi();
}

// ---------- Sync roster from Miranda's live sheet ----------
// Reads ONLY Name + role (never email/phone), filters out sections and empty slots,
// disambiguates duplicate names, and rewrites the Roster sheet. Run when Miranda updates.
function syncRosterFromSource() {
  var src = SpreadsheetApp.openById(SOURCE_ID).getSheetByName(SOURCE_SHEET);
  if (!src) throw new Error('Could not find the "' + SOURCE_SHEET + '" tab in the source sheet.');

  var data = src.getDataRange().getValues();
  var people = [];

  // Columns (0-based): E=4 (role), G=6 (name), M..Z = 12..25 (day matrix).
  for (var r = 3; r < data.length; r++) {       // from row 4 onward
    var nm = String(data[r][6] || '').trim();
    if (!nm) continue;
    var role = String(data[r][4] || '').trim();

    var ones = 0, bigs = 0;
    for (var c = 12; c <= 25; c++) {
      var v = data[r][c];
      if (v === 1) ones++;
      else if (typeof v === 'number' && v > 1) bigs++;
    }

    if (bigs > 0 && ones === 0) continue;                          // section subtotal row
    if (nm.indexOf('?') !== -1 || nm.indexOf('(') !== -1) continue; // unassigned slot
    if (nm === nm.toUpperCase() && nm.indexOf(' ') === -1 && bigs === 0) continue; // stray label

    people.push({ name: nm, role: role });
  }

  // Disambiguate repeated full names: "Lari" -> "Lari (1)", "Lari (2)".
  var totals = {};
  people.forEach(function (p) { totals[p.name] = (totals[p.name] || 0) + 1; });
  var used = {};
  var rows = people.map(function (p) {
    var label = p.name;
    if (totals[p.name] > 1) { used[p.name] = (used[p.name] || 0) + 1; label = p.name + ' (' + used[p.name] + ')'; }
    return [label, p.role, '', '', 'YES'];   // Email/Phone ALWAYS empty
  });

  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var ros = ss.getSheetByName(SHEET_ROSTER) || ss.insertSheet(SHEET_ROSTER);
  ros.clear();
  ros.getRange(1, 1, 1, 5).setValues([['Name', 'Team', 'Email', 'Phone', 'Active']]);
  ros.getRange(1, 1, 1, 5).setFontWeight('bold');
  if (rows.length) ros.getRange(2, 1, rows.length, 5).setValues(rows);
  ros.setFrozenRows(1);

  ss.toast(rows.length + " volunteers synced from Miranda's sheet.", 'Roster', 6);
  return rows.length;
}

// ---------- Read the roster ----------
function getRoster() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(SHEET_ROSTER);
  if (!sheet) return [];
  var values = sheet.getDataRange().getValues();
  var out = [];
  for (var i = 1; i < values.length; i++) {
    var name = String(values[i][0] || '').trim();
    if (!name) continue;
    var active = String(values[i][4] || 'YES').trim().toUpperCase();
    if (active === 'NO') continue;
    out.push({ name: name, team: String(values[i][1] || '').trim() });
  }
  return out;
}

// ---------- Endpoints ----------
// Apps Script does NOT support cross-origin fetch() (no CORS headers).
// So the frontend uses JSONP (<script> tag): if ?callback=fn arrives,
// we reply JavaScript "fn({...})". doGet handles roster and check-in.
function doGet(e) {
  var p = (e && e.parameter) || {};
  var action = p.action || 'roster';
  var result;
  if (action === 'roster') {
    result = { ok: true, roster: getRoster() };
  } else if (action === 'status') {
    result = getStatus(p.name);
  } else if (action === 'checkin') {
    result = processEvent(p.name, p.deviceId, p.origin, p.event);
  } else {
    result = { ok: false, error: 'unknown_action' };
  }
  return reply(result, p.callback);
}

// POST kept for compatibility (same processing as the GET check-in).
function doPost(e) {
  var body = {};
  try { body = JSON.parse((e.postData && e.postData.contents) || '{}'); } catch (err) {}
  return reply(processEvent(body.name, body.deviceId, body.origin, body.event), null);
}

// Returns a person's current state TODAY: 'in', 'out', or 'none', with the time of the last event.
// Used by the frontend to show the right button (smart toggle).
function getStatus(name) {
  name = String(name || '').trim();
  if (!name) return { ok: false, status: 'no_name' };

  var roster = getRoster();
  var match = null;
  for (var i = 0; i < roster.length; i++) {
    if (roster[i].name.toLowerCase() === name.toLowerCase()) { match = roster[i]; break; }
  }
  if (!match) return { ok: false, status: 'not_found' };

  var st = lastEventToday(match.name);
  return { ok: true, name: match.name, state: st.state, time: st.time };
}

// Last event today for a person: {state:'in'|'out'|'none', time:'HH:mm'|''}.
function lastEventToday(name) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(SHEET_CHECKINS);
  if (!sheet) return { state: 'none', time: '' };
  var today = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd');
  var values = sheet.getDataRange().getValues();
  var lname = name.toLowerCase();
  var state = 'none', time = '';
  for (var i = 1; i < values.length; i++) {            // rows in chronological order
    if (String(values[i][1] || '').toLowerCase() === lname &&
        asDateStr(values[i][2]) === today) {
      state = String(values[i][4] || 'in');            // Event column
      time = asTimeStr(values[i][0]);                  // HH:mm
    }
  }
  return { state: state, time: time };
}

// Smart check-in / check-out. event = 'in' (arrival) or 'out' (departure).
// Won't check someone in twice in a row, or check out someone who isn't in.
function processEvent(name, deviceId, origin, event) {
  name = String(name || '').trim();
  deviceId = String(deviceId || '').trim();
  event = (String(event || 'in').toLowerCase() === 'out') ? 'out' : 'in';
  if (!name) return { ok: false, status: 'no_name' };

  var lock = LockService.getScriptLock();
  try { lock.waitLock(20000); } catch (err) { return { ok: false, status: 'busy' }; }
  try {
    var roster = getRoster();
    var match = null;
    for (var i = 0; i < roster.length; i++) {
      if (roster[i].name.toLowerCase() === name.toLowerCase()) { match = roster[i]; break; }
    }
    if (!match) return { ok: false, status: 'not_found' };

    var current = lastEventToday(match.name).state;
    if (event === 'in' && current === 'in') {
      return { ok: true, status: 'already_in', name: match.name };
    }
    if (event === 'out' && current !== 'in') {
      return { ok: true, status: 'not_in', name: match.name };
    }

    var now = new Date();
    var date = Utilities.formatDate(now, TZ, 'yyyy-MM-dd');
    var meal = mealWindow(now);

    SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_CHECKINS).appendRow([
      Utilities.formatDate(now, TZ, 'yyyy-MM-dd HH:mm:ss'),
      match.name, date, meal, event,
      origin === 'manual' ? 'manual' : 'qr', deviceId
    ]);

    try { refreshSummary(); } catch (e) {} // the summary must never break a check-in

    return {
      ok: true,
      status: event === 'in' ? 'checked_in' : 'checked_out',
      name: match.name, meal: meal,
      time: Utilities.formatDate(now, TZ, 'HH:mm')
    };
  } catch (err) {
    return { ok: false, status: 'error', message: String(err) };
  } finally {
    lock.releaseLock();
  }
}

// ---------- Helpers ----------
function mealWindow(date) {
  var h = Number(Utilities.formatDate(date, TZ, 'H'));
  return h < LUNCH_DINNER_SPLIT ? 'lunch' : 'dinner';
}

// Google Sheets auto-converts "2026-06-10" into a Date object. These helpers read
// a cell as text whether it comes back as a Date or a plain string.
function asDateStr(v) {
  if (Object.prototype.toString.call(v) === '[object Date]') return Utilities.formatDate(v, TZ, 'yyyy-MM-dd');
  return String(v || '').trim().substring(0, 10);
}
function asTimeStr(v) {
  if (Object.prototype.toString.call(v) === '[object Date]') return Utilities.formatDate(v, TZ, 'HH:mm');
  var s = String(v || '');
  return s.length >= 16 ? s.substring(11, 16) : '';
}

// Replies plain JSON, or JSONP JavaScript "callback({...})" if a callback was requested.
function reply(obj, callback) {
  var out = JSON.stringify(obj);
  if (callback) {
    return ContentService
      .createTextOutput(callback + '(' + out + ')')
      .setMimeType(ContentService.MimeType.JAVASCRIPT);
  }
  return ContentService
    .createTextOutput(out)
    .setMimeType(ContentService.MimeType.JSON);
}

// ---------- Summary (values, language-proof; refreshed on every check-in) ----------
function refreshSummary() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var ci = ss.getSheetByName(SHEET_CHECKINS);
  var sm = ss.getSheetByName(SHEET_SUMMARY) || ss.insertSheet(SHEET_SUMMARY);
  if (!ci) return;

  var data = ci.getDataRange().getValues(); // includes header
  var today = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd');
  var totalToday = 0, lunchToday = 0, dinnerToday = 0;
  var byKey = {};       // "date|meal" -> count of arrivals (in)
  var lastByName = {};  // name(today) -> last event ('in'/'out')

  for (var i = 1; i < data.length; i++) {
    var date = asDateStr(data[i][2]);
    var meal = String(data[i][3] || '');
    var event = String(data[i][4] || 'in');
    var nm = String(data[i][1] || '').toLowerCase();
    if (!date) continue;

    if (event === 'in') {                 // arrivals feed the kitchen counts
      byKey[date + '|' + meal] = (byKey[date + '|' + meal] || 0) + 1;
      if (date === today) {
        totalToday++;
        if (meal === 'lunch') lunchToday++;
        else if (meal === 'dinner') dinnerToday++;
      }
    }
    if (date === today && nm) lastByName[nm] = event;
  }

  var present = 0;
  for (var k in lastByName) { if (lastByName[k] === 'in') present++; }

  sm.clear();
  sm.getRange(1, 1).setValue('Check-in summary — updates with every entry');
  sm.getRange(1, 1).setFontWeight('bold');

  // TODAY panel (what the kitchen needs)
  sm.getRange(1, 4).setValue('TODAY ' + today);
  sm.getRange(1, 4).setFontWeight('bold');
  sm.getRange(2, 4).setValue('Currently present:'); sm.getRange(2, 5).setValue(present);
  sm.getRange(3, 4).setValue('Lunch arrivals:');    sm.getRange(3, 5).setValue(lunchToday);
  sm.getRange(4, 4).setValue('Dinner arrivals:');   sm.getRange(4, 5).setValue(dinnerToday);
  sm.getRange(5, 4).setValue('Total arrivals:');    sm.getRange(5, 5).setValue(totalToday);

  // Per-day and meal table (arrivals history)
  sm.getRange(3, 1, 1, 3).setValues([['Date', 'Meal', 'Arrivals']]);
  sm.getRange(3, 1, 1, 3).setFontWeight('bold');
  var keys = Object.keys(byKey).sort();
  var rows = keys.map(function (kk) {
    var p = kk.split('|');
    var meal = p[1] === 'lunch' ? 'Lunch' : (p[1] === 'dinner' ? 'Dinner' : p[1]);
    return [p[0], meal, byKey[kk]];
  });
  if (rows.length) sm.getRange(4, 1, rows.length, 3).setValues(rows);

  sm.getRange(1, 7).setValue('Last updated: ' + Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm:ss'));
}

// ---------- Daily backup ----------
// Create a time trigger (daily) pointing to this function:
// Triggers > Add trigger > dailyBackup > Time-driven > Day.
function dailyBackup() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var stamp = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd');
  var folderName = 'Check-in Backups';

  var folders = DriveApp.getFoldersByName(folderName);
  var folder = folders.hasNext() ? folders.next() : DriveApp.createFolder(folderName);

  var file = DriveApp.getFileById(ss.getId());
  file.makeCopy('Backup ' + ss.getName() + ' ' + stamp, folder);
}
