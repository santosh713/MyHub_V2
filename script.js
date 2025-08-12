// Global UI: mobile menu + theme + service worker + Google Drive helpers
const navToggle = document.getElementById('navToggle');
const mobileMenu = document.getElementById('mobileMenu');
if (navToggle && mobileMenu) navToggle.onclick = () => mobileMenu.classList.toggle('hidden');

const themeToggle = document.getElementById('themeToggle');
const themeToggleMobile = document.getElementById('themeToggleMobile');
function setTheme(dark) {
  const html = document.documentElement;
  if (dark) { html.classList.add('dark'); localStorage.setItem('theme','dark'); }
  else { html.classList.remove('dark'); localStorage.setItem('theme','light'); }
}
(function initTheme() {
  const saved = localStorage.getItem('theme');
  setTheme(saved ? saved === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches);
})();
(themeToggle || {}).onclick = () => setTheme(!document.documentElement.classList.contains('dark'));
(themeToggleMobile || {}).onclick = () => setTheme(!document.documentElement.classList.contains('dark'));

// Service worker (offline)
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js').catch(()=>{});
}

// Google Drive sync via Apps Script API (optional)
window.APP_SCRIPT_URL = ""; // <-- paste your Apps Script web app URL when ready

window.driveGet = async function(path) {
  if (!window.APP_SCRIPT_URL) { alert('Set APP_SCRIPT_URL in script.js first.'); return null; }
  const res = await fetch(`${window.APP_SCRIPT_URL}?path=${encodeURIComponent(path)}`);
  if (!res.ok) throw new Error('Drive read failed');
  return res.json();
};
window.drivePut = async function(path, data) {
  if (!window.APP_SCRIPT_URL) { alert('Set APP_SCRIPT_URL in script.js first.'); return null; }
  const res = await fetch(window.APP_SCRIPT_URL, {
    method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ path, data })
  });
  if (!res.ok) throw new Error('Drive write failed');
  return res.json();
};
