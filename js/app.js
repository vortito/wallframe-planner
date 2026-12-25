
import { listCollections, listFrames, saveCollection, savePhoto, saveFrame, deleteCollection } from './core/db.js';
import { newCollection, newArtwork } from './core/model.js';
import { setLocale, t, getLocale } from './i18n/i18n.js';
import { applyLocale } from './ui/i18n-ui.js';
import { renderWall, invalidateCache } from './ui/wall.js';

const state = {
  collections: [],
  frames: [],
  activeCollection: null,
  activeArtwork: null,
  showDimensions: true,
  collectionIndex: 0,
};

async function init() {
  state.collections = await listCollections();
  state.frames = await listFrames();
  applyLocale();
  renderHome();
  wireEvents();
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
}

function showScreen(id) {
  document.querySelectorAll('.screen').forEach(s => s.classList.add('hidden'));
  document.getElementById(id).classList.remove('hidden');
}

function renderHome() {
  const list = document.getElementById('collectionList');
  list.innerHTML = '';
  for (const c of state.collections) {
    const row = document.createElement('div');
    row.className = 'collection-row';
    row.innerHTML = `
      <div class="mini-wall">${thumbnail(c)}</div>
      <div class="meta">
        <b>${escapeHtml(c.name)}</b>
        <span>${c.artworks.length} ${c.artworks.length === 1 ? t('home.artwork') : t('home.artworks')}</span>
      </div>
      <div class="row-actions">
        <button data-act="dup" title="${t('home.duplicate')}">⧉</button>
        <button data-act="del" title="${t('home.delete')}">🗑</button>
      </div>`;
    
    row.addEventListener('click', (e) => {
      const act = e.target.dataset.act;
      if (act === 'dup') { duplicateCollection(c.id); return; }
      if (act === 'del') { deleteCollectionUI(c.id); return; }
      openCollection(c.id);
    });
    list.appendChild(row);
  }
}

function thumbnail(c) {
  return c.artworks.slice(0, 4).map(a => {
    const w = Math.max(16, Math.round(a.frame.w * 0.6));
    const h = Math.max(12, Math.round(a.frame.h * 0.6));
    return `<div class="mini-frame" style="width:${w}px;height:${h}px"><div class="pass"><div class="photo"></div></div></div>`;
  }).join('');
}

function escapeHtml(s) {
  const d = document.createElement('div');
  d.textContent = s;
  return d.innerHTML;
}

function openCollection(id) {
  state.activeCollection = state.collections.find(c => c.id === id) || null;
  if (!state.activeCollection) return;
  state.collectionIndex = state.collections.indexOf(state.activeCollection);
  document.getElementById('collectionTitle').textContent = state.activeCollection.name;
  showScreen('screenWall');
  renderWallView();
}

async function renderWallView() {
  const container = document.getElementById('wall');
  await renderWall(state.activeCollection, container, {
    dimensions: state.showDimensions,
    onArtworkClick: (artworkId) => openEditor(artworkId),
  });
}

function switchCollection(delta) {
  const n = state.collections.length;
  if (!n) return;
  state.collectionIndex = (state.collectionIndex + delta + n) % n;
  openCollection(state.collections[state.collectionIndex].id);
}

async function addArtwork() {
  const c = state.activeCollection;
  if (!c) return;
  const artwork = newArtwork();
  
  if (c.sameFrames && c.artworks.length) {
    artwork.frame = JSON.parse(JSON.stringify(c.artworks[0].frame));
  }
  c.artworks.push(artwork);
  c.updated = Date.now();
  await saveCollection(c);
  await renderWallView();
}

let editSnapshot = null;      
let frameClipboard = null;    

function renderRecentFrames() {
  const container = document.getElementById('recentFrames');
  if (!container) return;
  container.innerHTML = '';
  const recent = [...state.frames].sort((a, b) => (b.lastUsed || 0) - (a.lastUsed || 0)).slice(0, 8);
  for (const m of recent) {
    const chip = document.createElement('div');
    chip.className = 'frame-chip' + (state.activeArtwork?.frame.id === m.id ? ' on' : '');
    chip.innerHTML = `<span class="swatch" style="background:${m.color}"></span>${m.w}×${m.h}`;
    chip.title = `${m.w}×${m.h} cm · ${t('editor.thickness')} ${m.thickness}`;
    chip.addEventListener('click', async () => {
      if (!state.activeArtwork) return;
      state.activeArtwork.frame = {
        id: m.id, w: m.w, h: m.h, thickness: m.thickness,
        depth: m.depth, color: m.color,
      };
      m.lastUsed = Date.now();
      await saveFrame(m);
      syncEditorInputs(state.activeArtwork);
      renderRecentFrames();
      await applyEdit();
    });
    container.appendChild(chip);
  }
  if (!recent.length) {
    container.innerHTML = `<span style="font-size:11px;color:#999">${t('editor.noFrames')}</span>`;
  }
}

function openEditor(artworkId) {
  const c = state.activeCollection;
  const artwork = c?.artworks.find(x => x.id === artworkId);
  if (!artwork) return;
  state.activeArtwork = artwork;
  editSnapshot = JSON.parse(JSON.stringify(artwork));
  syncEditorInputs(artwork);
  renderRecentFrames();
  showScreen('screenEditor');
  renderEditorPreview();
}

function syncEditorInputs(artwork) {
  const p = artwork.photo, f = artwork.frame, m = artwork.mat;
  document.getElementById('sBrightness').value = Math.round(p.brightness * 100);
  document.getElementById('sContrast').value = Math.round(p.contrast * 100);
  document.getElementById('sSaturation').value = Math.round(p.saturation * 100);
  document.getElementById('sRotation').value = Math.round(p.rotationDeg * 100);
  document.getElementById('nFrameW').value = f.w;
  document.getElementById('nFrameH').value = f.h;
  document.getElementById('nThickness').value = f.thickness;
  document.getElementById('nDepth').value = f.depth;
  document.getElementById('cFrame').value = f.color;
  document.getElementById('chkMat').checked = m.enabled;
  const [top, right, bottom, left] = m.values;
  document.getElementById('nMatT').value = top;
  document.getElementById('nMatR').value = right;
  document.getElementById('nMatB').value = bottom;
  document.getElementById('nMatL').value = left;
  document.getElementById('cMat').value = m.color;
}

async function saveEdit() {
  await saveCollection(state.activeCollection);
}

async function applyEdit() {
  
  await saveEdit();
  renderEditorPreview();
}

async function renderEditorPreview() {
  const { drawArtwork } = await import('./render/draw.js');
  const { loadImage } = await import('./ui/wall.js');
  const container = document.getElementById('editorPreview');
  container.innerHTML = '';
  const artwork = state.activeArtwork;
  if (!artwork) return;
  const scale = Math.min(
    (container.clientWidth - 40) / artwork.frame.w,
    (container.clientHeight - 40) / artwork.frame.h,
    12
  );
  const img = await loadImage(artwork.photo.photoId);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(artwork.frame.w * scale) + 40;
  canvas.height = Math.round(artwork.frame.h * scale) + 40;
  const ctx = canvas.getContext('2d');
  drawArtwork(ctx, artwork, img, 20, 20, scale);
  container.appendChild(canvas);
}

function wireEditor() {
  const artwork = () => state.activeArtwork;
  
  const sliders = [
    ['sBrightness', v => v / 100, (p, val) => { p.brightness = val; }],
    ['sContrast', v => v / 100, (p, val) => { p.contrast = val; }],
    ['sSaturation', v => v / 100, (p, val) => { p.saturation = val; }],
    ['sRotation', v => v / 100, (p, val) => { p.rotationDeg = val; }],
  ];
  for (const [id, parse, set] of sliders) {
    document.getElementById(id).addEventListener('input', (e) => {
      if (!artwork()) return;
      set(artwork().photo, parse(Number(e.target.value)));
      applyEdit();
    });
  }
  
  document.getElementById('btnFlipH').addEventListener('click', () => {
    if (!artwork()) return;
    artwork().photo.flipH = !artwork().photo.flipH;
    applyEdit();
  });
  document.getElementById('btnZoom').addEventListener('click', () => {
    if (!artwork()) return;
    const z = artwork().photo.zoom;
    artwork().photo.zoom = z >= 3 ? 1 : Math.round((z + 0.5) * 100) / 100;
    applyEdit();
  });
  
  const num = (id, set) => document.getElementById(id).addEventListener('change', (e) => {
    if (!artwork()) return;
    set(Number(e.target.value));
    applyEdit();
  });
  num('nFrameW', v => artwork().frame.w = Math.max(5, v));
  num('nFrameH', v => artwork().frame.h = Math.max(5, v));
  num('nThickness', v => artwork().frame.thickness = Math.max(0.5, v));
  num('nDepth', v => artwork().frame.depth = Math.max(0.5, v));
  document.getElementById('cFrame').addEventListener('input', (e) => {
    if (!artwork()) return;
    artwork().frame.color = e.target.value;
    applyEdit();
  });
  
  document.getElementById('btnSaveFrame').addEventListener('click', async () => {
    if (!artwork()) return;
    const f = artwork().frame;
    const preset = {
      id: crypto.randomUUID(),
      w: f.w, h: f.h, thickness: f.thickness, depth: f.depth, color: f.color,
      lastUsed: Date.now(),
    };
    await saveFrame(preset);
    state.frames.push(preset);
    artwork().frame.id = preset.id;
    renderRecentFrames();
    await applyEdit();
  });
  document.getElementById('btnCopyConfig').addEventListener('click', () => {
    if (!artwork()) return;
    frameClipboard = JSON.parse(JSON.stringify({
      frame: artwork().frame,
      mat: artwork().mat,
    }));
  });
  document.getElementById('btnPaste').addEventListener('click', async () => {
    if (!artwork() || !frameClipboard) return;
    artwork().frame = JSON.parse(JSON.stringify(frameClipboard.frame));
    artwork().mat = JSON.parse(JSON.stringify(frameClipboard.mat));
    syncEditorInputs(artwork());
    renderRecentFrames();
    await applyEdit();
  });
  
  document.getElementById('chkMat').addEventListener('change', (e) => {
    if (!artwork()) return;
    artwork().mat.enabled = e.target.checked;
    applyEdit();
  });
  num('nMatT', v => artwork().mat.values[0] = Math.max(0, v));
  num('nMatR', v => artwork().mat.values[1] = Math.max(0, v));
  num('nMatB', v => artwork().mat.values[2] = Math.max(0, v));
  num('nMatL', v => artwork().mat.values[3] = Math.max(0, v));
  document.getElementById('cMat').addEventListener('input', (e) => {
    if (!artwork()) return;
    artwork().mat.color = e.target.value;
    applyEdit();
  });
  
  document.getElementById('btnSave').addEventListener('click', async () => {
    await saveEdit();
    editSnapshot = null;
    state.activeArtwork = null;
    showScreen('screenWall');
    renderWallView();
  });
  document.getElementById('btnCancel').addEventListener('click', () => {
    if (editSnapshot && state.activeCollection) {
      
      const i = state.activeCollection.artworks.findIndex(x => x.id === editSnapshot.id);
      if (i >= 0) state.activeCollection.artworks[i] = editSnapshot;
      saveEdit();
    }
    editSnapshot = null;
    state.activeArtwork = null;
    showScreen('screenWall');
    renderWallView();
  });
}

function duplicateCollection(id) {
  const c = state.collections.find(x => x.id === id);
  if (!c) return;
  const copy = newCollection({
    name: c.name + t('home.copySuffix'),
    sameFrames: c.sameFrames,
    artworks: JSON.parse(JSON.stringify(c.artworks)),
  });
  state.collections.push(copy);
  saveCollection(copy);
  renderHome();
}

async function deleteCollectionUI(id) {
  if (!confirm(t('confirm.deleteCollection'))) return;
  state.collections = state.collections.filter(c => c.id !== id);
  await deleteCollection(id);
  renderHome();
}

async function uploadPhoto(file) {
  const artwork = state.activeArtwork;
  if (!artwork || !file) return;
  
  const photoId = artwork.photo.photoId || crypto.randomUUID();
  await savePhoto(photoId, file);
  artwork.photo.photoId = photoId;
  invalidateCache(photoId);
  await saveCollection(state.activeCollection);
  await renderEditorPreview();
}

function download(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

async function exportCollectionJpegs() {
  const c = state.activeCollection;
  if (!c?.artworks.length) return;
  const { exportArtworkJPEG } = await import('./core/export.js');
  const { loadImage } = await import('./ui/wall.js');
  let n = 0;
  for (const artwork of c.artworks) {
    if (!artwork.photo.photoId) continue;
    const img = await loadImage(artwork.photo.photoId);
    const blob = await exportArtworkJPEG(artwork, img);
    download(blob, `${c.name}-${artwork.frame.w}x${artwork.frame.h}-${++n}.jpg`);
    await new Promise(r => setTimeout(r, 300)); 
  }
}

async function exportCollectionPdf() {
  const c = state.activeCollection;
  if (!c?.artworks.length) return;
  const { exportCollectionPDF } = await import('./core/export.js');
  const { loadImage } = await import('./ui/wall.js');
  const artworksWithImg = [];
  for (const artwork of c.artworks) {
    artworksWithImg.push({
      ...artwork,
      img: artwork.photo.photoId ? await loadImage(artwork.photo.photoId) : null,
    });
  }
  const blob = await exportCollectionPDF(c, artworksWithImg);
  download(blob, `${c.name}.pdf`);
}

async function exportJson() {
  const { exportJSON } = await import('./core/model.js');
  const text = exportJSON(state.collections, state.frames);
  download(new Blob([text], { type: 'application/json' }), 'wallframe-collections.json');
}

async function importJson(text) {
  const { importJSON } = await import('./core/model.js');
  let data;
  try {
    data = importJSON(text);
  } catch (e) {
    alert(t('error.format'));
    return;
  }
  
  for (const m of data.frames) {
    if (!state.frames.some(x => x.id === m.id)) {
      state.frames.push(m);
      await saveFrame(m);
    }
  }
  
  for (const c of data.collections) {
    const copy = newCollection({
      name: c.name,
      sameFrames: c.sameFrames,
      artworks: JSON.parse(JSON.stringify(c.artworks)),
    });
    state.collections.push(copy);
    await saveCollection(copy);
  }
  renderHome();
  showScreen('screenHome');
}

function wireEvents() {
  document.getElementById('btnNewCollection').addEventListener('click', async () => {
    const c = newCollection({ name: t('home.newDefault') });
    state.collections.push(c);
    await saveCollection(c);
    renderHome();
  });
  document.getElementById('btnLocale').addEventListener('click', () => {
    setLocale(getLocale() === 'es' ? 'en' : 'es');
    applyLocale();
    renderHome();
  });
  document.getElementById('btnBackHome').addEventListener('click', () => {
    showScreen('screenHome');
    renderHome();
  });
  document.getElementById('btnBackWall').addEventListener('click', () => {
    showScreen('screenWall');
    renderWallView();
  });
  document.getElementById('btnPrevCollection').addEventListener('click', () => switchCollection(-1));
  document.getElementById('btnNextCollection').addEventListener('click', () => switchCollection(1));
  document.getElementById('btnDimensions').addEventListener('click', (e) => {
    state.showDimensions = !state.showDimensions;
    e.currentTarget.classList.toggle('on', state.showDimensions);
    renderWallView();
  });
  document.getElementById('btnAddArtwork').addEventListener('click', addArtwork);
  document.getElementById('btnExportJpeg').addEventListener('click', exportCollectionJpegs);
  document.getElementById('btnExportPdf').addEventListener('click', exportCollectionPdf);
  document.getElementById('btnExport').addEventListener('click', exportJson);
  document.getElementById('btnImport').addEventListener('click', () => {
    document.getElementById('fileImport').click();
  });
  document.getElementById('fileImport').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    await importJson(await file.text());
  });
  document.getElementById('btnChangePhoto').addEventListener('click', () => {
    document.getElementById('filePhoto').click();
  });
  document.getElementById('filePhoto').addEventListener('change', (e) => {
    uploadPhoto(e.target.files[0]);
    e.target.value = '';
  });
  
  document.querySelectorAll('.tabs .tab').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.tabs .tab').forEach(x => x.classList.remove('on'));
      tab.classList.add('on');
      document.querySelectorAll('.tab-body').forEach(x => x.classList.add('hidden'));
      const target = { photo: 'tabPhoto', frame: 'tabFrame', mat: 'tabMat' }[tab.dataset.tab];
      document.getElementById(target)?.classList.remove('hidden');
    });
  });
  window.addEventListener('resize', () => {
    if (!document.getElementById('screenWall').classList.contains('hidden')) renderWallView();
  });
  wireEditor();
}

init();