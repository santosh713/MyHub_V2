// Hours Tracker (Hours Tracker) — standalone per-feature script

const AUTO_CLOCKOUT_HOURS = 12;
const STORAGE_KEY = 'hours.shifts.v1';

function nowISO() { return new Date().toISOString(); }
function toLocal(dt) { return new Date(dt); }
function fmtTime(dt) { return toLocal(dt).toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'}); }
function fmtDate(dt) { return toLocal(dt).toLocaleDateString(); }
function pad2(n){ return n.toString().padStart(2,'0'); }
function fmtHMS(ms){
  const sec = Math.max(0, Math.floor(ms/1000));
  const h = Math.floor(sec/3600), m = Math.floor((sec%3600)/60), s = sec%60;
  return `${pad2(h)}:${pad2(m)}:${pad2(s)}`;
}
function fmtHM(mins){
  const h = Math.floor(mins/60), m = Math.round(mins%60);
  return `${h}:${pad2(m)}`;
}
function msToMin(ms){ return ms/60000; }

function loadShifts(){
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || []; } catch { return []; }
}
function saveShifts(list){ localStorage.setItem(STORAGE_KEY, JSON.stringify(list)); }

function getCurrentShift(list){ return list.find(s => s.start && !s.end); }
function totalWorkedMinutes(shift){
  const end = shift.end ? toLocal(shift.end) : new Date();
  const start = toLocal(shift.start);
  let ms = end - start;
  (shift.breaks || []).forEach(b => {
    const bs = toLocal(b.start), be = b.end ? toLocal(b.end) : new Date();
    ms -= Math.max(0, be - bs);
  });
  return msToMin(ms);
}
function isOnBreak(shift){
  const b = (shift.breaks || []);
  return b.length && b[b.length-1].start && !b[b.length-1].end;
}

// Day helpers
function startOfDay(d){ return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
function addDays(d, n){ const x = new Date(d); x.setDate(x.getDate()+n); return x; }
function startOfWeek(d){
  const day = (d.getDay()+6)%7; // Monday=0
  const s = startOfDay(d);
  s.setDate(s.getDate()-day);
  return s;
}
function minutesToday(list){
  const s = startOfDay(new Date()), e = addDays(s,1);
  return list.filter(sh => toLocal(sh.start)>=s && toLocal(sh.start)<e)
             .reduce((acc,sh)=> acc + totalWorkedMinutes(sh), 0);
}
function groupByDayInWeek(list, weekStart){
  const days = [...Array(7)].map((_,i)=> addDays(weekStart,i));
  return days.map(d => {
    const next = addDays(d,1);
    const ds = list.filter(sh => toLocal(sh.start)>=d && toLocal(sh.start)<next);
    const total = ds.reduce((a,sh)=> a+totalWorkedMinutes(sh),0);
    return { date:d, shifts: ds, total };
  });
}

// UI bindings
const els = {
  btnIn: document.getElementById('btnClockIn'),
  btnOut: document.getElementById('btnClockOut'),
  btnBreak: document.getElementById('btnBreak'),
  btnNote: document.getElementById('btnNote'),
  shiftStart: document.getElementById('shiftStart'),
  elapsed: document.getElementById('elapsed'),
  todayTotal: document.getElementById('todayTotal'),
  fixEnd: document.getElementById('fixEnd'),
  fixNote: document.getElementById('fixNote'),
  btnApplyFix: document.getElementById('btnApplyFix'),
  tsBody: document.getElementById('timesheetBody'),
  weekLabel: document.getElementById('weekLabel'),
  weekTotal: document.getElementById('weekTotal'),
  prevWeek: document.getElementById('prevWeek'),
  nextWeek: document.getElementById('nextWeek'),
  recentList: document.getElementById('recentList'),
  btnExportCSV: document.getElementById('btnExportCSV'),
  btnCopyText: document.getElementById('btnCopyText'),
  btnSaveDrive: document.getElementById('btnSaveDrive'),
  btnLoadDrive: document.getElementById('btnLoadDrive'),
  mailtoLink: document.getElementById('mailtoLink'),
};

let shifts = loadShifts();
let currentWeekStart = startOfWeek(new Date());
let ticker = null;

// Auto-clockout safety on load
(function autoClockoutCheck(){
  const cur = getCurrentShift(shifts);
  if (!cur) return;
  const elapsedH = totalWorkedMinutes(cur)/60;
  if (elapsedH > AUTO_CLOCKOUT_HOURS) {
    cur.end = nowISO();
    cur.autoClockedOut = true;
    saveShifts(shifts);
  }
})();

function renderCurrent(){
  const cur = getCurrentShift(shifts);
  els.btnIn.disabled = !!cur;
  els.btnOut.disabled = !cur;
  els.btnBreak.disabled = !cur;
  els.shiftStart.textContent = cur ? `${fmtDate(cur.start)} ${fmtTime(cur.start)}` : '—';
  if (cur) {
    els.btnBreak.textContent = isOnBreak(cur) ? 'End Break' : 'Start Break';
  } else {
    els.btnBreak.textContent = 'Start Break';
  }
  els.todayTotal.textContent = fmtHM(minutesToday(shifts));
}

function startTicker(){
  if (ticker) clearInterval(ticker);
  ticker = setInterval(() => {
    const cur = getCurrentShift(shifts);
    if (!cur) { els.elapsed.textContent = '00:00:00'; return; }
    const ms = (new Date()) - toLocal(cur.start);
    if (isOnBreak(cur)) {
      const b = cur.breaks[cur.breaks.length-1];
      const breakMs = (new Date()) - toLocal(b.start);
      els.elapsed.textContent = fmtHMS(ms - breakMs);
    } else {
      els.elapsed.textContent = fmtHMS(ms);
    }
    const hours = totalWorkedMinutes(cur)/60;
    if (hours > AUTO_CLOCKOUT_HOURS) {
      endShift();
    }
    els.todayTotal.textContent = fmtHM(minutesToday(shifts));
  }, 1000);
}

function renderWeek(){
  els.weekLabel.textContent = `${startOfWeek(currentWeekStart).toLocaleDateString()} — ${addDays(currentWeekStart,6).toLocaleDateString()}`;
  const rows = groupByDayInWeek(shifts, currentWeekStart).map(({date,shifts:ds,total})=>{
    const sList = ds.map(s=>{
      const dur = fmtHM(totalWorkedMinutes(s));
      const brM = (s.breaks||[]).reduce((a,b)=> a + msToMin((b.end?toLocal(b.end):new Date()) - toLocal(b.start)),0);
      const brTxt = brM ? ` (break ${fmtHM(brM)})` : '';
      const flag = s.autoClockedOut ? ' ⚠' : '';
      const note = s.note ? ` — ${s.note}` : '';
      return `${fmtTime(s.start)}–${s.end?fmtTime(s.end):'…'} • ${dur}${brTxt}${flag}${note}`;
    }).join('<br>');
    return `<tr class="border-b"><td class="py-2">${date.toLocaleDateString(undefined,{weekday:'short', month:'short', day:'numeric'})}</td><td class="py-2 align-top">${sList || '—'}</td><td class="py-2">${fmtHM(total)}</td></tr>`;
  }).join('');
  els.tsBody.innerHTML = rows;
  const weekTotalMin = groupByDayInWeek(shifts, currentWeekStart).reduce((a,d)=>a+d.total,0);
  els.weekTotal.textContent = fmtHM(weekTotalMin);
  const recent = [...shifts].sort((a,b)=> new Date(b.start)-new Date(a.start)).slice(0,7);
  els.recentList.innerHTML = recent.map(s=>{
    const dur = fmtHM(totalWorkedMinutes(s));
    return `<li>• ${fmtDate(s.start)} ${fmtTime(s.start)} (${dur})${s.note?` — ${s.note}`:''}</li>`;
  }).join('');
  const csvText = toCSV(groupByDayInWeek(shifts, currentWeekStart));
  els.mailtoLink.href = `mailto:?subject=Timesheet&body=${encodeURIComponent(csvText)}`;
}

function clockIn(){
  if (getCurrentShift(shifts)) return;
  shifts.push({ id: (crypto.randomUUID ? crypto.randomUUID() : String(Date.now())), start: nowISO(), end:null, breaks:[], note:"" });
  saveShifts(shifts);
  renderCurrent(); renderWeek(); startTicker();
}
function endShift(){
  const cur = getCurrentShift(shifts);
  if (!cur) return;
  if (isOnBreak(cur)) {
    cur.breaks[cur.breaks.length-1].end = nowISO();
  }
  cur.end = nowISO();
  saveShifts(shifts);
  renderCurrent(); renderWeek(); startTicker();
}
function toggleBreak(){
  const cur = getCurrentShift(shifts);
  if (!cur) return;
  if (!isOnBreak(cur)) {
    cur.breaks.push({ start: nowISO(), end: null });
  } else {
    cur.breaks[cur.breaks.length-1].end = nowISO();
  }
  saveShifts(shifts);
  renderCurrent(); renderWeek();
}
function addNote(){
  const cur = getCurrentShift(shifts);
  const text = prompt('Quick note (optional):', cur ? (cur.note||'') : '');
  if (text === null) return;
  if (cur) cur.note = text;
  saveShifts(shifts);
  renderWeek();
}

function applyFix(){
  const dt = document.getElementById('fixEnd').value;
  const note = document.getElementById('fixNote').value;
  if (!dt) return alert('Pick an end date/time');
  let cur = getCurrentShift(shifts);
  if (!cur) {
    const endISO = new Date(dt).toISOString();
    const guessedStart = new Date(new Date(dt).getTime() - 8*3600*1000).toISOString();
    shifts.push({ id: (crypto.randomUUID ? crypto.randomUUID() : String(Date.now())), start: guessedStart, end: endISO, breaks:[], note: (note||'') + ' (fixed)' });
  } else {
    cur.end = new Date(dt).toISOString();
    if (isOnBreak(cur)) cur.breaks[cur.breaks.length-1].end = cur.end;
    if (note) cur.note = (cur.note?cur.note+'; ':'') + note;
  }
  document.getElementById('fixEnd').value = ''; document.getElementById('fixNote').value = '';
  saveShifts(shifts);
  renderCurrent(); renderWeek(); startTicker();
}

function toCSV(weekDays){
  const rows = [['Date','Start','End','Break(min)','Duration(min)','Note']];
  weekDays.forEach(({date,shifts})=>{
    shifts.forEach(s=>{
      const br = (s.breaks||[]).reduce((a,b)=> a + ((b.end?toLocal(b.end):new Date()) - toLocal(b.start))/60000,0);
      rows.push([
        date.toLocaleDateString(),
        fmtTime(s.start),
        s.end ? fmtTime(s.end) : '',
        Math.round(br).toString(),
        Math.round(totalWorkedMinutes(s)).toString(),
        s.note||''
      ]);
    });
  });
  return rows.map(r=> r.map(v => `"${String(v).replace(/"/g,'""')}"`).join(',')).join('\n');
}
function download(filename, text){
  const blob = new Blob([text], {type: 'text/csv'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = filename; a.click();
  URL.revokeObjectURL(url);
}

// New actions for corrections and manual shifts
function applyFixStart(){
  const dt = document.getElementById('fixStart').value;
  const note = document.getElementById('fixStartNote').value;
  if (!dt) return alert('Pick a start date/time');
  let cur = getCurrentShift(shifts);
  const startISO = new Date(dt).toISOString();
  if (!cur) {
    // Start a new open shift at this time
    shifts.push({ id: (crypto.randomUUID ? crypto.randomUUID() : String(Date.now())), start: startISO, end: null, breaks: [], note: (note||'') + ' (start fixed)' });
  } else {
    // Adjust the start time of the open shift
    cur.start = startISO;
    if (note) cur.note = (cur.note?cur.note+'; ':'') + note;
  }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(shifts));
  document.getElementById('fixStart').value = ''; document.getElementById('fixStartNote').value='';
  renderCurrent(); renderWeek(); startTicker();
}

function createManualShift(){
  const s = document.getElementById('manualStart').value;
  const e = document.getElementById('manualEnd').value;
  const br = parseInt(document.getElementById('manualBreakMin').value || '0', 10);
  const note = document.getElementById('manualNote').value || '';
  if (!s || !e) return alert('Pick both start and end');
  const startISO = new Date(s).toISOString();
  const endISO = new Date(e).toISOString();
  if (new Date(endISO) <= new Date(startISO)) return alert('End must be after start');

  const newShift = { id: (crypto.randomUUID ? crypto.randomUUID() : String(Date.now())), start: startISO, end: endISO, breaks: [], note };
  // If break minutes provided, add one break block centered-ish
  if (br > 0) {
    const start = new Date(startISO).getTime();
    const end = new Date(endISO).getTime();
    const mid = start + (end - start) / 2;
    const bStart = new Date(mid - (br*60000)/2).toISOString();
    const bEnd = new Date(mid + (br*60000)/2).toISOString();
    newShift.breaks.push({ start: bStart, end: bEnd });
  }
  shifts.push(newShift);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(shifts));

  // clear inputs
  document.getElementById('manualStart').value = '';
  document.getElementById('manualEnd').value = '';
  document.getElementById('manualBreakMin').value = '';
  document.getElementById('manualNote').value = '';

  renderCurrent(); renderWeek(); startTicker();
}

// Events
document.getElementById('btnClockIn')?.addEventListener('click', clockIn);
document.getElementById('btnClockOut')?.addEventListener('click', endShift);
document.getElementById('btnBreak')?.addEventListener('click', toggleBreak);
document.getElementById('btnNote')?.addEventListener('click', addNote);
document.getElementById('btnApplyFix')?.addEventListener('click', applyFix);

document.getElementById('prevWeek')?.addEventListener('click', ()=>{ currentWeekStart = addDays(currentWeekStart,-7); renderWeek(); });
document.getElementById('nextWeek')?.addEventListener('click', ()=>{ currentWeekStart = addDays(currentWeekStart, 7); renderWeek(); });

document.getElementById('btnExportCSV')?.addEventListener('click', ()=>{
  const csv = toCSV(groupByDayInWeek(shifts, currentWeekStart));
  download('timesheet.csv', csv);
});
document.getElementById('btnCopyText')?.addEventListener('click', async ()=>{
  const txt = toCSV(groupByDayInWeek(shifts, currentWeekStart));
  await navigator.clipboard.writeText(txt).catch(()=>{});
  alert('Copied weekly summary to clipboard.');
});
document.getElementById('btnSaveDrive')?.addEventListener('click', async ()=>{
  try { await window.drivePut('timesheets/shifts.json', shifts); alert('Saved to Drive'); } catch(e){ alert('Drive save failed'); }
});
document.getElementById('btnLoadDrive')?.addEventListener('click', async ()=>{
  try { const data = await window.driveGet('timesheets/shifts.json'); if (data) { shifts = data; localStorage.setItem(STORAGE_KEY, JSON.stringify(shifts)); renderCurrent(); renderWeek(); } } catch(e){ alert('Drive load failed'); }
});

// Init
renderCurrent(); renderWeek(); startTicker();


/* --- Disclosures for Quick Corrections & Manual Shift --- */
function setupDisclosure(btnId, panelId, openLabel, closeLabel) {
  const btn = document.getElementById(btnId);
  const panel = document.getElementById(panelId);
  if (!btn || !panel) return;

  const labelEl = btn.querySelector('.btn-label');
  function setState(open) {
    btn.setAttribute('aria-expanded', String(open));
    panel.classList.toggle('hidden', !open);
    if (labelEl) labelEl.textContent = open ? closeLabel : openLabel;
  }

  btn.addEventListener('click', () => {
    const isOpen = btn.getAttribute('aria-expanded') === 'true';
    // Close the sibling when opening this
    if (!isOpen) {
      const otherBtn = btnId === 'toggleQuick' ? document.getElementById('toggleManual') : document.getElementById('toggleQuick');
      const otherPanel = btnId === 'toggleQuick' ? document.getElementById('manualShift') : document.getElementById('quickCorrections');
      if (otherBtn && otherPanel) {
        otherBtn.setAttribute('aria-expanded', 'false');
        otherPanel.classList.add('hidden');
        const otherLabel = otherBtn.querySelector('.btn-label');
        if (otherLabel) otherLabel.textContent = otherBtn.id === 'toggleQuick' ? '' : 'Add Manual Shift';
      }
    }
    setState(!isOpen);
    if (!isOpen) panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  setState(false);
}

document.addEventListener('DOMContentLoaded', function() {
    setupDisclosure('toggleManual','manualShift','Add Manual Shift','Close Manual Shift');
});

document.getElementById('btnCreateManualShift')?.addEventListener('click', createManualShift);


async function saveAllShiftsToSheets() {
  try {
    const shifts = JSON.parse(localStorage.getItem('hours.shifts.v1') || '[]');
    const resp = await fetch('/api/sheets_save', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ shifts })
    });
    const data = await resp.json();
    if (!resp.ok) throw new Error(data.error || 'Save failed');
    alert(`Saved ${data.count || shifts.length} rows to Google Sheets ✅`);
  } catch (e) {
    alert('Save to Sheets failed ❌');
    console.error(e);
  }
}

async function loadFromSheets() {
  try {
    const resp = await fetch('/api/sheets_load');
    const data = await resp.json();
    if (!resp.ok) throw new Error(data.error || 'Load failed');
    console.log('Loaded rows from Sheets:', data.rows);
    alert(`Loaded ${data.rows.length} rows from Google Sheets (check console).`);
  } catch (e) {
    alert('Load from Sheets failed ❌');
    console.error(e);
  }
}
