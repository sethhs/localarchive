const { app, BrowserWindow, shell, screen, ipcMain, net, protocol, nativeImage, dialog, nativeTheme } = require('electron');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

protocol.registerSchemesAsPrivileged([{ scheme: 'cover', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);
const imageType = (b) =>
  b[0] === 0x89 && b[1] === 0x50 ? 'image/png' :
  b[0] === 0xff && b[1] === 0xd8 ? 'image/jpeg' :
  b[0] === 0x47 && b[1] === 0x49 ? 'image/gif' :
  b.toString('latin1', 8, 12) === 'WEBP' ? 'image/webp' : null;
function serveCovers() {
  const dir = path.join(app.getPath('userData'), 'covers');
  fs.mkdirSync(dir, { recursive: true });
  const shrink = (b, s) => {
    const img = nativeImage.createFromBuffer(b);
    if (img.isEmpty()) return b;
    const { width, height } = img.getSize();
    if (Math.max(width, height) <= s) return b;
    const r = img.resize(width >= height ? { width: s, quality: 'best' } : { height: s, quality: 'best' });
    return imageType(b) === 'image/png' ? r.toPNG() : r.toJPEG(88);
  };
  const reply = (b) => new Response(b, { headers: { 'cache-control': 'max-age=31536000, immutable', 'content-type': imageType(b) || 'image/jpeg' } });
  const save = (f, b) => { const t = f + '.' + process.pid + Math.random().toString(36).slice(2) + '.tmp'; fs.writeFileSync(t, b); fs.renameSync(t, f); };
  protocol.handle('cover', async (req) => {
    const q = new URL(req.url).searchParams, u = q.get('u') || '', s = [128, 360, 720].includes(+q.get('s')) ? +q.get('s') : 0;
    if (!/^https?:\/\//i.test(u)) return new Response(null, { status: 400 });
    const file = path.join(dir, crypto.createHash('sha1').update(u).digest('hex')), sized = s ? file + '-' + s : file;
    try { return reply(fs.readFileSync(sized)); } catch {}
    let b;
    try { b = fs.readFileSync(file); } catch {
      try {
        const r = await net.fetch(u, { signal: AbortSignal.timeout(20000) });
        b = await readCapped(r, 25e6);
        if (!r.ok || !imageType(b)) return new Response(null, { status: 502 });
        save(file, b);
      } catch { return new Response(null, { status: 502 }); }
    }
    if (s) { b = shrink(b, s); save(sized, b); }
    return reply(b);
  });
}
app.setAppUserModelId('app.localarchive');

const obj = (v) => v && typeof v === 'object' && !Array.isArray(v);
async function readCapped(r, max) {
  if (+r.headers.get('content-length') > max) { r.body?.cancel().catch(() => {}); throw new Error('too big'); }
  const parts = []; let n = 0;
  for await (const c of r.body || []) { n += c.length; if (n > max) { r.body.cancel().catch(() => {}); throw new Error('too big'); } parts.push(c); }
  return Buffer.concat(parts);
}
let pics = null;
const picsFile = () => path.join(app.getPath('userData'), 'artist-pics.json');
ipcMain.handle('artist-pic', async (_, name) => {
  pics ??= (() => { try { const p = JSON.parse(fs.readFileSync(picsFile(), 'utf8')); return obj(p) ? p : {}; } catch { return {}; } })();
  const k = String(name || '').trim().toLowerCase();
  if (!k) return '';
  if (k in pics) return pics[k];
  let url = '';
  try {
    const r = await net.fetch('https://api.deezer.com/search/artist?limit=10&q=' + encodeURIComponent(name));
    const hit = ((await r.json()).data || []).find((a) => String(a.name).trim().toLowerCase() === k);
    if (hit?.picture_medium && !hit.picture_medium.includes('/artist//')) url = hit.picture_medium;
  } catch { return ''; }
  pics[k] = url;
  fs.writeFileSync(picsFile(), JSON.stringify(pics));
  return url;
});


function startUpdater(win) {
  if (!app.isPackaged || !fs.existsSync(path.join(process.resourcesPath, 'app-update.yml'))) return;
  const { autoUpdater } = require('electron-updater');
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.on('update-downloaded', () => win.isDestroyed() || win.webContents.send('update-ready'));
  autoUpdater.on('error', (e) => console.error('update failed:', e.message));
  const check = () => autoUpdater.checkForUpdates().catch(() => {});
  check();
  setInterval(check, 60 * 60 * 1000);
  ipcMain.handle('restart-to-update', () => autoUpdater.quitAndInstall());
}

ipcMain.on('titlebar', (e, full, color, glass) => {
  const w = BrowserWindow.fromWebContents(e.sender), c = /^#[0-9a-f]{6}$/i.test(color) ? color : '#0b0b0b', clear = '#00000000';
  glass = glassOk() && { mica: 'tabbed', acrylic: 'acrylic' }[glass];
  if (glass) nativeTheme.themeSource = 'dark';
  try { w?.setBackgroundMaterial(glass || 'none'); } catch {}
  try { w?.setTitleBarOverlay(full || glass ? { color: clear, symbolColor: full ? '#ffffff' : '#9a9a9a' } : { color: c, symbolColor: '#9a9a9a' }); w?.setBackgroundColor(glass ? clear : c); } catch {}
});
const glassOk = () => process.platform === 'win32' && +(require('os').release().split('.')[2] || 0) >= 22621;
const transparencyOn = () => { try { return !/EnableTransparency\s+REG_DWORD\s+0x0\b/.test(require('child_process').execFileSync('reg', ['query', 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Themes\\Personalize', '/v', 'EnableTransparency'], { encoding: 'utf8', windowsHide: true })); } catch { return true; } };
ipcMain.handle('glass-ok', () => ({ ok: glassOk(), transparency: glassOk() && transparencyOn() }));
ipcMain.handle('open-colors', () => shell.openExternal('ms-settings:colors'));
ipcMain.handle('clear-cache', async (e) => {
  const ud = app.getPath('userData');
  const dir = path.join(ud, 'covers');
  for (const f of fs.readdirSync(dir)) { try { fs.unlinkSync(path.join(dir, f)); } catch {} }
  try { fs.unlinkSync(path.join(ud, 'artist-pics.json')); } catch {}
  await e.sender.session.clearCache();
  return true;
});
ipcMain.handle('version', () => app.getVersion());
ipcMain.handle('export-backup', (_, text) => {
  if (typeof text !== 'string' || text.length > 512 * 1024 * 1024) throw new Error('bad backup');
  const day = new Date().toISOString().slice(0, 10), dir = app.getPath('desktop');
  let file = path.join(dir, `LocalArchive backup ${day}.json`);
  for (let n = 2; fs.existsSync(file); n++) file = path.join(dir, `LocalArchive backup ${day} (${n}).json`);
  fs.writeFileSync(file, text);
  shell.showItemInFolder(file);
  return file;
});
const ffmpeg = require('ffmpeg-static').replace('app.asar', 'app.asar.unpacked');
const runFfmpeg = (args) => new Promise((ok) => require('child_process').execFile(ffmpeg, args, { windowsHide: true, maxBuffer: 1 << 20 }, (err, _, stderr) => ok({ err, stderr })));
ipcMain.handle('playable', async (_, p) => {
  if (typeof p !== 'string' || !path.isAbsolute(p)) return null;
  let st; try { st = fs.statSync(p); } catch { return null; }
  const ext = path.extname(p).toLowerCase();
  if (!/^\.(m4a|mp4|caf|aif|aiff|aifc)$/.test(ext)) return p;
  if (/^\.(m4a|mp4)$/.test(ext) && !/Audio: alac/.test((await runFfmpeg(['-hide_banner', '-i', p])).stderr)) return p;
  const dir = path.join(app.getPath('userData'), 'converted');
  const out = path.join(dir, crypto.createHash('sha1').update(p + st.size + st.mtimeMs).digest('hex').slice(0, 16) + '.flac');
  if (fs.existsSync(out)) return out;
  fs.mkdirSync(dir, { recursive: true });
  const { err } = await runFfmpeg(['-hide_banner', '-loglevel', 'error', '-y', '-i', p, '-map', '0:a:0', '-map_metadata', '0', '-c:a', 'flac', '-f', 'flac', out + '.part']);
  if (err) { fs.rmSync(out + '.part', { force: true }); return null; }
  fs.renameSync(out + '.part', out);
  return out;
});

ipcMain.handle('recover-files', async (_, paths) => {
  const list = (Array.isArray(paths) ? paths : []).filter((p) => typeof p === 'string' && path.isAbsolute(p)).slice(0, 50000);
  const out = {}, missing = list.filter((p) => { try { return !fs.statSync(p).isFile(); } catch { return true; } });
  for (const p of list) out[p] = missing.includes(p) ? '' : p;
  if (!missing.length) return out;
  const want = new Set(missing.map((p) => path.basename(p).toLowerCase())), found = new Map();
  const stopAt = Date.now() + 15000, skip = /^(\.|\$|node_modules$|appdata$|windows$)/i;
  const queue = ['music', 'downloads', 'desktop', 'documents'].map((k) => { try { return app.getPath(k); } catch { return ''; } }).filter(Boolean);
  for (let dirs = 0; queue.length && dirs < 40000 && Date.now() < stopAt; dirs++) {
    const d = queue.shift(); let es; try { es = await fs.promises.readdir(d, { withFileTypes: true }); } catch { continue; }
    for (const e of es) {
      if (e.isDirectory()) { if (!skip.test(e.name)) queue.push(path.join(d, e.name)); }
      else if (want.has(e.name.toLowerCase())) { const k = e.name.toLowerCase(); found.set(k, [...(found.get(k) || []), path.join(d, e.name)]); }
    }
  }
  for (const p of missing) {
    const c = found.get(path.basename(p).toLowerCase()) || [], folder = path.basename(path.dirname(p)).toLowerCase();
    out[p] = c.find((x) => path.basename(path.dirname(x)).toLowerCase() === folder) || (c.length === 1 ? c[0] : '');
  }
  return out;
});
const prefsFile = () => path.join(app.getPath('userData'), 'prefs.json');
const prefs = (() => { try { const p = JSON.parse(fs.readFileSync(prefsFile(), 'utf8')); return obj(p) ? p : {}; } catch { return {}; } })();
if (!prefs.gpu) app.disableHardwareAcceleration();
ipcMain.handle('gpu', (_, on) => { if (typeof on === 'boolean') { prefs.gpu = on; fs.writeFileSync(prefsFile(), JSON.stringify(prefs)); } return !!prefs.gpu; });
ipcMain.handle('relaunch', () => { app.relaunch(); app.exit(0); });

let mini = null, miniOwner = null;
const MINI_CMDS = new Set(['sync', 'shuf', 'prev', 'pp', 'next', 'rep', 'seek']);
ipcMain.on('mini-open', (e) => {
  miniOwner = BrowserWindow.fromWebContents(e.sender);
  if (mini && !mini.isDestroyed()) { mini.show(); mini.focus(); return; }
  const wa = screen.getDisplayMatching(miniOwner.getBounds()).workArea, W = 340, H = 132;
  mini = new BrowserWindow({
    width: W, height: H, x: wa.x + wa.width - W - 24, y: wa.y + wa.height - H - 24,
    frame: false, resizable: false, maximizable: false, minimizable: false, fullscreenable: false, alwaysOnTop: true, skipTaskbar: true,
    backgroundColor: '#121212', title: 'LocalArchive mini', icon: path.join(__dirname, '..', 'build', 'icon.ico'),
    webPreferences: { preload: path.join(__dirname, 'preload-mini.js'), spellcheck: false },
  });
  mini.setAlwaysOnTop(true, 'floating');
  mini.setMenu(null);
  mini.loadFile(path.join(__dirname, 'mini.html'));
  mini.on('closed', () => { mini = null; if (miniOwner && !miniOwner.isDestroyed()) miniOwner.webContents.send('mini-closed'); });
  miniOwner.minimize();
});
ipcMain.on('mini-state', (e, s) => { if (mini && !mini.isDestroyed() && s && typeof s === 'object') mini.webContents.send('mini-state', s); });
ipcMain.on('mini-cmd', (e, c, v) => { if (MINI_CMDS.has(c) && miniOwner && !miniOwner.isDestroyed()) miniOwner.webContents.send('mini-cmd', c, Math.min(1, Math.max(0, +v || 0))); });
ipcMain.on('mini-expand', () => { if (miniOwner && !miniOwner.isDestroyed()) { miniOwner.restore(); miniOwner.show(); miniOwner.focus(); } mini?.close(); });
ipcMain.handle('files-exist', (_, ps) => (Array.isArray(ps) ? ps : []).slice(0, 50000).map((p) => { try { return fs.statSync(String(p)).isFile(); } catch { return false; } }));

app.whenReady().then(() => {
  serveCovers();
  const wa = screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea;
  const width = Math.min(wa.width, Math.max(900, Math.round(wa.width * 1400 / 1920)));
  const height = Math.min(wa.height, Math.max(540, Math.round(wa.height * 810 / 1032)));
  const win = new BrowserWindow({
    width, height, x: wa.x + Math.round((wa.width - width) / 2), y: wa.y + Math.round((wa.height - height) / 2),
    minWidth: 900, minHeight: 540,
    backgroundColor: '#0b0b0b', title: 'LocalArchive', autoHideMenuBar: true,
    icon: path.join(__dirname, '..', 'build', 'icon.ico'),
    titleBarStyle: 'hidden',
    titleBarOverlay: { color: '#0b0b0b', symbolColor: '#9a9a9a', height: 56 },
    webPreferences: { preload: path.join(__dirname, 'preload.js'), spellcheck: false },
  });
  const ico = app.isPackaged ? path.join(process.resourcesPath, 'icon.ico') : path.join(__dirname, '..', 'build', 'icon.ico');
  if (process.platform === 'win32') win.setAppDetails({ appId: 'app.localarchive', appIconPath: ico, appIconIndex: 0, relaunchDisplayName: 'LocalArchive' });
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:\/\//i.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (url.split('#')[0] !== win.webContents.getURL().split('#')[0]) e.preventDefault(); });
  win.loadFile(path.join(__dirname, 'index.html'));
  startUpdater(win);

  if (!app.isPackaged) {
    let t;
    fs.watch(__dirname, (_, file) => {
      if (file !== 'index.html') return;
      clearTimeout(t);
      t = setTimeout(() => win.isDestroyed() || win.reload(), 300);
    });
  }
});

app.on('window-all-closed', () => app.quit());
