const $ = (s) => document.querySelector(s);
const app = $('#app');
const rd = $('#rd');
const aud = $('#aud');

const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])
  );

const STY = {
  classico: 'Romântico clássico',
  minimal: 'Elegante e minimalista',
  vintage: 'Vintage',
  delicado: 'Delicado e feminino',
  moderno: 'Moderno e sofisticado',
};

const fdate = (d) =>
  d ? new Date(d + 'T12:00').toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' }) : '';

const miniBook = (b) =>
  `<div class="bk" data-s="${esc(b.style || 'classico')}"><div class="mini"><div><i>♥</i><b>${esc(b.a || 'Você')} &amp; ${esc(b.b || 'Eu')}</b></div></div></div>`;

function toast(m) {
  const t = document.createElement('div');
  t.className = 'toast';
  t.textContent = m;
  document.body.append(t);
  setTimeout(() => t.remove(), 3000);
}

/* ---------- tokens locais de propriedade (apenas para identificar seus livros no banco) ---------- */
function getTokens() {
  try {
    return JSON.parse(localStorage.getItem('nh_tokens') || '{}');
  } catch {
    return {};
  }
}

function saveToken(id, token) {
  const tokens = getTokens();
  tokens[id] = token;
  localStorage.setItem('nh_tokens', JSON.stringify(tokens));
}

function removeToken(id) {
  const tokens = getTokens();
  delete tokens[id];
  localStorage.setItem('nh_tokens', JSON.stringify(tokens));
}

function getOwnerToken(id) {
  return getTokens()[id] || '';
}

async function api(path, options = {}, ownerId = '') {
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  if (ownerId) {
    const tok = getOwnerToken(ownerId);
    if (tok) headers['x-owner-token'] = tok;
  }
  const res = await fetch(path, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Erro ${res.status}`);
  }
  return data;
}

/* ---------- compressão de imagem ---------- */
function compressImg(file, max = 900) {
  return new Promise((ok, no) => {
    const r = new FileReader();
    r.onload = () => {
      const i = new Image();
      i.onload = () => {
        const k = Math.min(1, max / Math.max(i.width, i.height));
        const c = document.createElement('canvas');
        c.width = Math.round(i.width * k);
        c.height = Math.round(i.height * k);
        c.getContext('2d').drawImage(i, 0, 0, c.width, c.height);
        ok(c.toDataURL('image/jpeg', 0.72));
      };
      i.onerror = no;
      i.src = r.result;
    };
    r.onerror = no;
    r.readAsDataURL(file);
  });
}

/* ---------- estado e roteamento ---------- */
let currentBook = null;
let curPageIdx = 0;

const view = (h) => {
  app.innerHTML = h;
};

const go = (h) => {
  location.hash = h;
};

window.addEventListener('hashchange', route);

async function route() {
  const [r, id] = (location.hash.slice(1) || 'inicio').split('/');
  closeReader();

  if (r === 'livro' && id) {
    return loadReaderView(id);
  }
  if (r === 'painel') {
    return dash();
  }
  if (r === 'editar' && id) {
    return loadEditorView(id);
  }
  return home();
}

/* ---------- início ---------- */
function home() {
  const demo = { style: 'classico', a: 'Ela', b: 'Ele' };
  view(`
    <div class="wrap">
      <nav>
        <span class="logo" onclick="go('inicio')">Nossa História</span>
        <button class="btn g s" onclick="go('painel')">Meus livros</button>
      </nav>
      <section class="hero">
        <div>
          <h1>Transforme sua história de amor em um livro inesquecível.</h1>
          <p>Conte como tudo começou com fotos, cartas e uma música. Seu amor vira um livro de páginas que viram, salvo na nuvem para abrir no celular ou no PC.</p>
          <p><button class="btn" id="startBtn" onclick="start()">Criar meu livro</button></p>
        </div>
        ${miniBook(demo)}
      </section>
      <section class="steps">
        <div class="step">
          <h3>Escreva</h3>
          <p>Cinco capítulos prontos: o começo, os momentos, as cartas, as lembranças e o futuro. Use só os que quiser.</p>
        </div>
        <div class="step">
          <h3>Enfeite</h3>
          <p>Fotos em cada página, cinco estilos de capa e uma música de fundo.</p>
        </div>
        <div class="step">
          <h3>Entregue</h3>
          <p>Compartilhe o link pelo WhatsApp para abrir em qualquer celular ou computador, com senha se preferir.</p>
        </div>
      </section>
      <h2 style="margin:10px 0 18px;text-align:center">Páginas por dentro</h2>
      <div class="preview-grid">
        ${['classico', 'vintage', 'delicado']
          .map(
            (s) => `
          <div class="bk preview-card" data-s="${s}">
            <div style="font-family:var(--hf);font-size:1.6rem;color:var(--c1);text-align:center">Este livro é seu.</div>
            <p style="font-family:var(--hand);font-size:1.25rem;text-align:center;margin-top:18px">${STY[s]}</p>
          </div>`
          )
          .join('')}
      </div>
      <p style="text-align:center;margin:40px 0 10px">
        <button class="btn" onclick="start()">Criar meu livro</button>
      </p>
    </div>
  `);
}

async function start() {
  const tokens = getTokens();
  if (Object.keys(tokens).length === 0) {
    await createNewBook();
  } else {
    go('painel');
  }
}

async function createNewBook() {
  try {
    toast('Criando livro no banco de dados...');
    const { book, ownerToken } = await api('/api/books', { method: 'POST' });
    saveToken(book.id, ownerToken);
    currentBook = book;
    curPageIdx = 0;
    go('editar/' + book.id);
  } catch (err) {
    toast(err.message || 'Erro ao criar livro.');
  }
}

/* ---------- painel ---------- */
async function dash() {
  view(`
    <div class="wrap">
      <nav>
        <span class="logo" onclick="go('inicio')">Nossa História</span>
        <button class="btn" onclick="createNewBook()">Novo livro</button>
      </nav>
      <div class="loading-box">Carregando seus livros...</div>
    </div>
  `);

  try {
    const tokens = getTokens();
    const { books } = await api('/api/books/mine', {
      method: 'POST',
      body: JSON.stringify({ tokens }),
    });

    view(`
      <div class="wrap">
        <nav>
          <span class="logo" onclick="go('inicio')">Nossa História</span>
          <button class="btn" onclick="createNewBook()">Novo livro</button>
        </nav>
        <h2 style="margin-bottom:16px">Meus livros</h2>
        ${
          books.length
            ? books
                .map(
                  (b) => `
          <div class="panel card">
            ${miniBook(b).replace('class="mini"', 'class="mini" style="width:86px;padding:6px;transform:none"')}
            <div style="flex:1;min-width:180px">
              <h3 style="margin:0">${esc(b.title)}</h3>
              <div class="sv">${esc(b.a)} ${b.a && b.b ? '&amp;' : ''} ${esc(b.b)} · ${b.pub ? 'Publicado' : 'Rascunho'}</div>
            </div>
            <div class="row">
              <button class="btn s" onclick="go('livro/${b.id}')">Ler</button>
              <button class="btn g s" onclick="go('editar/${b.id}')">Editar</button>
              <button class="btn g s" onclick="exportBookById('${b.id}')">Baixar</button>
              <button class="btn g s" onclick="togPub('${b.id}', ${!b.pub})">${b.pub ? 'Despublicar' : 'Publicar'}</button>
              <button class="btn g s" onclick="delBook('${b.id}')">Excluir</button>
            </div>
          </div>`
                )
                .join('')
            : '<div class="panel"><p>Você ainda não criou nenhum livro neste navegador. Clique em <strong>Novo livro</strong> para começar.</p></div>'
        }
      </div>
    `);
  } catch (err) {
    toast(err.message || 'Erro ao carregar livros.');
  }
}

async function togPub(id, nextPub) {
  try {
    await api(`/api/books/${id}`, { method: 'PATCH', body: JSON.stringify({ pub: nextPub }) }, id);
    dash();
  } catch (err) {
    toast(err.message);
  }
}

async function delBook(id) {
  if (!confirm('Excluir este livro para sempre?')) return;
  try {
    await api(`/api/books/${id}`, { method: 'DELETE' }, id);
    removeToken(id);
    toast('Livro excluído.');
    dash();
  } catch (err) {
    toast(err.message);
  }
}

/* ---------- editor ---------- */
async function loadEditorView(id) {
  view(`
    <div class="wrap">
      <nav><span class="logo" onclick="go('painel')">← Meus livros</span></nav>
      <div class="loading-box">Abrindo editor...</div>
    </div>
  `);
  try {
    const data = await api(`/api/books/${id}`, {}, id);
    if (!data.isOwner) {
      view(`
        <div class="wrap">
          <nav><span class="logo" onclick="go('inicio')">Nossa História</span></nav>
          <div class="panel">
            <h2>Sem permissão de edição</h2>
            <p>Apenas quem criou este livro neste navegador pode editá-lo.</p>
            <button class="btn" onclick="go('livro/${id}')">Ler o livro</button>
          </div>
        </div>
      `);
      return;
    }
    currentBook = data.book;
    curPageIdx = Math.min(curPageIdx, Math.max(0, currentBook.pages.length - 1));
    renderEditor();
  } catch (err) {
    view(`
      <div class="wrap">
        <nav><span class="logo" onclick="go('painel')">← Meus livros</span></nav>
        <div class="panel"><h2>${esc(err.message)}</h2><button class="btn" onclick="go('painel')">Voltar</button></div>
      </div>
    `);
  }
}

function renderEditor() {
  const b = currentBook;
  const p = b.pages[curPageIdx] || null;
  const f = (k, l, t = 'text') =>
    `<label>${l}</label><input type="${t}" value="${esc(b[k])}" oninput="updBook('${k}', this.value)">`;

  view(`
    <div class="wrap">
      <nav>
        <span class="logo" onclick="go('painel')">← Meus livros</span>
        <span class="sv" id="sv">Salvo no banco ✓</span>
      </nav>
      <div class="grid2">
        <div>
          <div class="panel">
            <h3>O casal</h3>
            ${f('a', 'Nome da primeira pessoa')}
            ${f('b', 'Nome da segunda pessoa')}
            ${f('title', 'Título do livro')}
            ${f('phrase', 'Frase romântica da capa')}
            <div class="grid2">
              <div>${f('met', 'Data em que se conheceram', 'date')}</div>
              <div>${f('start', 'Início do relacionamento', 'date')}</div>
            </div>
            <label>Foto de capa</label>
            <input type="file" accept="image/*" onchange="upImg(this, 'cover')">
            ${b.cover ? `<p class="sv">Foto adicionada ✓ <button class="btn g s" onclick="updBookImmediate('cover', '')">Remover</button></p>` : ''}
            <label>Dedicatória</label>
            <textarea oninput="updBook('ded', this.value)" style="min-height:86px">${esc(b.ded)}</textarea>
            <label>Mensagem especial (página final)</label>
            <textarea oninput="updBook('end', this.value)" style="min-height:86px">${esc(b.end)}</textarea>
            ${f('sign', 'Assinatura')}
          </div>

          <div class="panel">
            <h3>Estilo e música</h3>
            <label>Estilo do livro</label>
            <select class="f" onchange="updBookImmediate('style', this.value)">
              ${Object.entries(STY)
                .map(([k, v]) => `<option value="${k}" ${b.style === k ? 'selected' : ''}>${v}</option>`)
                .join('')}
            </select>
            <label>Música de fundo (arquivo de áudio até 2 MB)</label>
            <input type="file" accept="audio/*" onchange="upMusic(this)">
            ${b.music ? `<p class="sv">Música adicionada ✓ <button class="btn g s" onclick="updBookImmediate('music', '')">Remover</button></p>` : ''}
          </div>

          <div class="panel">
            <h3>Compartilhar</h3>
            <label style="display:flex;align-items:center;gap:8px;cursor:pointer">
              <input type="checkbox" ${b.pub ? 'checked' : ''} onchange="updBookImmediate('pub', this.checked)">
              Livro público (qualquer pessoa com o link abre)
            </label>
            <label>Senha (opcional)</label>
            <input type="password" placeholder="${b.hasPassword ? 'Senha definida — digite para trocar' : 'Sem senha'}" onchange="setPass(this.value)">
            <div class="row" style="margin-top:14px">
              <button class="btn s" onclick="shareWA('${b.id}')">WhatsApp</button>
              <button class="btn g s" onclick="copyL('${b.id}')">Copiar link</button>
              <button class="btn g s" onclick="go('livro/${b.id}')">Ler o livro</button>
              <button class="btn s" onclick="downloadBookHtml(currentBook)">Baixar (.html)</button>
            </div>
            <p class="sv">Tudo é salvo automaticamente no banco de dados. Qualquer pessoa com o link pode abrir no celular ou no PC.</p>
          </div>
        </div>

        <div>
          <div class="panel">
            <h3>Páginas</h3>
            ${
              b.pages
                .map(
                  (q, i) => `
              <div class="pl ${i === curPageIdx ? 'on' : ''}">
                <span onclick="curPageIdx=${i};renderEditor()">${esc(q.title || 'Sem título')}</span>
                <button class="ib" aria-label="Subir" onclick="mvPage(${i}, -1)">↑</button>
                <button class="ib" aria-label="Descer" onclick="mvPage(${i}, 1)">↓</button>
                <button class="ib" aria-label="Excluir" onclick="rmPage(${i})">✕</button>
              </div>`
                )
                .join('') || '<p class="sv">Nenhuma página. Adicione uma abaixo.</p>'
            }
            <div class="row" style="margin-top:10px">
              <button class="btn g s" onclick="addPage('text')">+ Texto</button>
              <button class="btn g s" onclick="addPage('photo')">+ Foto</button>
              <button class="btn g s" onclick="addPage('letter')">+ Carta</button>
            </div>
          </div>

          ${
            p
              ? `
            <div class="panel">
              <h3>Editar página</h3>
              <label>Título</label>
              <input type="text" value="${esc(p.title)}" oninput="updPage('title', this.value)">
              <label>Tipo</label>
              <select class="f" onchange="updPageImmediate('type', this.value)">
                ${[
                  ['text', 'Texto'],
                  ['photo', 'Foto e legenda'],
                  ['letter', 'Carta manuscrita'],
                ]
                  .map(([k, v]) => `<option value="${k}" ${p.type === k ? 'selected' : ''}>${v}</option>`)
                  .join('')}
              </select>
              <label>Texto</label>
              <textarea oninput="updPage('text', this.value)">${esc(p.text)}</textarea>
              <label>Foto</label>
              <input type="file" accept="image/*" onchange="upImg(this, 'p')">
              ${p.img ? `<p class="sv">Foto adicionada ✓ <button class="btn g s" onclick="updPageImmediate('img', '')">Remover</button></p>` : ''}
              <label>Legenda</label>
              <input type="text" value="${esc(p.cap)}" oninput="updPage('cap', this.value)">
            </div>`
              : ''
          }
        </div>
      </div>
    </div>
  `);
}

function setSaveStatus(text) {
  const e = $('#sv');
  if (e) e.textContent = text;
}

let bookTimer = null;
let pendingBookPatch = {};

function updBook(k, v) {
  currentBook[k] = v;
  pendingBookPatch[k] = v;
  setSaveStatus('Salvando...');
  clearTimeout(bookTimer);
  bookTimer = setTimeout(flushBookPatch, 500);
}

async function flushBookPatch() {
  const patch = { ...pendingBookPatch };
  pendingBookPatch = {};
  if (Object.keys(patch).length === 0) return;
  try {
    await api(`/api/books/${currentBook.id}`, { method: 'PATCH', body: JSON.stringify(patch) }, currentBook.id);
    setSaveStatus('Salvo no banco ✓');
  } catch (err) {
    setSaveStatus('Erro ao salvar');
    toast(err.message);
  }
}

async function updBookImmediate(k, v) {
  currentBook[k] = v;
  setSaveStatus('Salvando...');
  try {
    await api(`/api/books/${currentBook.id}`, { method: 'PATCH', body: JSON.stringify({ [k]: v }) }, currentBook.id);
    setSaveStatus('Salvo no banco ✓');
    renderEditor();
  } catch (err) {
    setSaveStatus('Erro ao salvar');
    toast(err.message);
  }
}

let pageTimer = null;
let pendingPagePatch = {};

function updPage(k, v) {
  const p = currentBook.pages[curPageIdx];
  if (!p) return;
  p[k] = v;
  pendingPagePatch[k] = v;
  if (k === 'title') {
    const s = $('.pl.on span');
    if (s) s.textContent = v || 'Sem título';
  }
  setSaveStatus('Salvando...');
  clearTimeout(pageTimer);
  pageTimer = setTimeout(() => flushPagePatch(p.id), 500);
}

async function flushPagePatch(pageId) {
  const patch = { ...pendingPagePatch };
  pendingPagePatch = {};
  if (Object.keys(patch).length === 0) return;
  try {
    await api(
      `/api/books/${currentBook.id}/pages/${pageId}`,
      { method: 'PATCH', body: JSON.stringify(patch) },
      currentBook.id
    );
    setSaveStatus('Salvo no banco ✓');
  } catch (err) {
    setSaveStatus('Erro ao salvar');
    toast(err.message);
  }
}

async function updPageImmediate(k, v) {
  const p = currentBook.pages[curPageIdx];
  if (!p) return;
  p[k] = v;
  setSaveStatus('Salvando...');
  try {
    await api(
      `/api/books/${currentBook.id}/pages/${p.id}`,
      { method: 'PATCH', body: JSON.stringify({ [k]: v }) },
      currentBook.id
    );
    setSaveStatus('Salvo no banco ✓');
    renderEditor();
  } catch (err) {
    setSaveStatus('Erro ao salvar');
    toast(err.message);
  }
}

async function upImg(el, where) {
  if (!el.files[0]) return;
  try {
    setSaveStatus('Enviando imagem...');
    const d = await compressImg(el.files[0], where === 'cover' ? 700 : 900);
    if (where === 'cover') {
      await updBookImmediate('cover', d);
    } else {
      await updPageImmediate('img', d);
    }
  } catch {
    toast('Não foi possível processar a imagem.');
  }
}

function upMusic(el) {
  const f = el.files[0];
  if (!f) return;
  if (f.size > 2.2e6) {
    toast('Música muito grande (máx. 2 MB).');
    return;
  }
  const r = new FileReader();
  r.onload = () => updBookImmediate('music', r.result);
  r.readAsDataURL(f);
}

async function setPass(v) {
  setSaveStatus('Salvando senha...');
  try {
    await api(
      `/api/books/${currentBook.id}`,
      { method: 'PATCH', body: JSON.stringify({ password: v }) },
      currentBook.id
    );
    currentBook.hasPassword = Boolean(v);
    setSaveStatus('Salvo no banco ✓');
    toast(v ? 'Senha definida.' : 'Senha removida.');
  } catch (err) {
    toast(err.message);
  }
}

async function addPage(type) {
  try {
    setSaveStatus('Adicionando página...');
    const title = type === 'letter' ? 'Uma carta para você' : 'Nova página';
    const { page } = await api(
      `/api/books/${currentBook.id}/pages`,
      { method: 'POST', body: JSON.stringify({ type, title }) },
      currentBook.id
    );
    currentBook.pages.push(page);
    curPageIdx = currentBook.pages.length - 1;
    setSaveStatus('Salvo no banco ✓');
    renderEditor();
  } catch (err) {
    toast(err.message);
  }
}

async function mvPage(i, d) {
  const a = currentBook.pages;
  const j = i + d;
  if (j < 0 || j >= a.length) return;
  [a[i], a[j]] = [a[j], a[i]];
  curPageIdx = j;
  renderEditor();
  try {
    setSaveStatus('Salvando ordem...');
    await api(
      `/api/books/${currentBook.id}/pages`,
      { method: 'PUT', body: JSON.stringify({ order: a.map((p) => p.id) }) },
      currentBook.id
    );
    setSaveStatus('Salvo no banco ✓');
  } catch (err) {
    toast(err.message);
  }
}

async function rmPage(i) {
  if (!confirm('Excluir esta página?')) return;
  const p = currentBook.pages[i];
  if (!p) return;
  try {
    setSaveStatus('Excluindo...');
    await api(`/api/books/${currentBook.id}/pages/${p.id}`, { method: 'DELETE' }, currentBook.id);
    currentBook.pages.splice(i, 1);
    curPageIdx = Math.max(0, Math.min(curPageIdx, currentBook.pages.length - 1));
    setSaveStatus('Salvo no banco ✓');
    renderEditor();
  } catch (err) {
    toast(err.message);
  }
}

/* ---------- compartilhamento e exportação offline ---------- */
const bookLink = (id) => location.href.split('#')[0] + '#livro/' + id;

function shareWA(id) {
  window.open('https://wa.me/?text=' + encodeURIComponent('Fiz um livro para você ♥ ' + bookLink(id)), '_blank');
}

function copyL(id) {
  (navigator.clipboard ? navigator.clipboard.writeText(bookLink(id)) : Promise.reject())
    .then(() => toast('Link copiado!'))
    .catch(() => prompt('Copie o link:', bookLink(id)));
}

async function exportBookById(id) {
  try {
    const data = await api(`/api/books/${id}`, {}, id);
    if (data.book) downloadBookHtml(data.book);
  } catch (err) {
    toast(err.message);
  }
}

function downloadBookHtml(b) {
  const cssLink = '<link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,600;1,400&family=Pinyon+Script&family=Caveat:wght@500&family=Jost:wght@400;500&display=swap" rel="stylesheet">';
  const safeData = JSON.stringify(b).replace(/</g, '\\u003c');
  const html = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>${esc(b.title)}</title>${cssLink}<link rel="stylesheet" href="${location.origin}/styles.css"></head><body><div id="rd" class="bk" data-s="${esc(b.style)}"></div><audio id="aud" loop></audio><script>
const b=${safeData};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fdate=d=>d?new Date(d+'T12:00').toLocaleDateString('pt-BR',{day:'numeric',month:'long',year:'numeric'}):'';
const rd=document.getElementById('rd'),aud=document.getElementById('aud');
const pgs=[{k:'cover'},{k:'ded'},...b.pages.map(p=>({k:'p',p})),{k:'end'}];
let idx=0,snd=true,busy=false;
function pageHTML(x,n){
 if(x.k==='cover')return \`<div class="pgs cover"><div class="ring" style="\${b.cover?\`background-image:url(\${b.cover})\`:''}">\${b.cover?'':'<span>♥</span>'}</div><h2>\${esc(b.title)}</h2><p>\${esc(b.phrase)}</p><p style="font-size:1.4rem">\${esc(b.a)} \${b.a&&b.b?'&amp;':''} \${esc(b.b)}</p>\${b.met?\`<p style="font-size:.9rem">desde \${fdate(b.start||b.met)}</p>\`:''}</div>\`;
 if(x.k==='ded')return \`<div class="pgs dark"><h2>Este livro é seu.</h2><p style="font-size:1.5rem;font-family:var(--hand)">\${esc(b.b||b.a)}</p><div class="t" style="margin-top:12px">\${esc(b.ded)}</div></div>\`;
 if(x.k==='end')return \`<div class="pgs dark"><h2>Com todo o meu amor</h2><div class="t">\${esc(b.end)}</div><p style="font-family:var(--script);font-size:2.2rem;color:var(--ac);margin-top:16px">\${esc(b.sign||b.a)}</p><div style="font-size:2rem;color:var(--ros)">♥</div></div>\`;
 const p=x.p;return \`<div class="pgs \${p.type==='letter'?'hand':''}"><h2>\${esc(p.title)}</h2>\${p.img?\`<img src="\${p.img}" alt="\${esc(p.cap)}">\`:''}\${p.cap?\`<div class="cap">\${esc(p.cap)}</div>\`:''}<div class="t">\${esc(p.text)}</div><div class="num">\${n}</div></div>\`;
}
rd.innerHTML=\`<div class="rtop"><button class="btn g s" onclick="show(0)">Capa</button><select id="chs" onchange="show(+this.value)"></select><div class="row"><button class="btn g s" id="mb" onclick="togM()">♪ Música</button></div></div><div class="stage"><div class="leaf" id="lf"></div></div><div class="rbot"><div class="prog"><i id="pr"></i></div><div class="nv"><button class="btn s" onclick="flip(-1)">← Anterior</button><span id="pn" class="sv"></span><button class="btn s" onclick="flip(1)">Próxima →</button></div></div>\`;
document.getElementById('chs').innerHTML=pgs.map((x,i)=>\`<option value="\${i}">\${x.k==='cover'?'Capa':x.k==='ded'?'Dedicatória':x.k==='end'?'Final':esc(x.p.title)}</option>\`).join('');
if(b.music){aud.src=b.music;aud.volume=.6}else document.getElementById('mb').hidden=true;
function show(i){idx=i;const lf=document.getElementById('lf');lf.style.transform='';lf.style.opacity=1;lf.innerHTML=pageHTML(pgs[i],i);document.getElementById('chs').value=i;document.getElementById('pr').style.width=(i/(pgs.length-1)*100)+'%';document.getElementById('pn').textContent=(i+1)+' de '+pgs.length;}
function flip(d){if(busy)return;const j=idx+d;if(j<0||j>=pgs.length)return;busy=true;const lf=document.getElementById('lf');lf.style.transform=d>0?'rotateY(-100deg)':'rotateY(10deg)';lf.style.opacity=.2;setTimeout(()=>{show(j);busy=false},320);}
function togM(){if(aud.paused){aud.play().then(()=>document.getElementById('mb').textContent='❚❚ Música').catch(()=>{})}else{aud.pause();document.getElementById('mb').textContent='♪ Música'}}
show(0);
<\/script></body></html>`;

  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `livro-${(b.a || 'nosso-amor').toLowerCase().replace(/\s+/g, '-')}.html`;
  a.click();
  URL.revokeObjectURL(a.href);
}

/* ---------- leitor ---------- */
let R = { b: null, i: 0, pgs: [], snd: true, busy: false };

async function loadReaderView(id) {
  view(`
    <div class="wrap">
      <nav><span class="logo" onclick="go('inicio')">Nossa História</span></nav>
      <div class="loading-box">Abrindo livro...</div>
    </div>
  `);

  try {
    const data = await api(`/api/books/${id}`, {}, id);
    if (data.locked) {
      view(`
        <div class="wrap" style="max-width:440px;padding-top:12vh">
          <div class="panel">
            <h2>Livro protegido ♥</h2>
            <p class="sv">${esc(data.title)}</p>
            <label>Senha</label>
            <input type="password" id="pw" onkeydown="if(event.key==='Enter')unlockBook('${id}')">
            <div class="row" style="margin-top:14px">
              <button class="btn" onclick="unlockBook('${id}')">Abrir livro</button>
              <button class="btn g" onclick="go('inicio')">Voltar</button>
            </div>
          </div>
        </div>
      `);
      return;
    }

    view(`<div class="wrap"><nav><span class="logo" onclick="go('inicio')">Nossa História</span></nav></div>`);
    openReader(data.book);
  } catch (err) {
    view(`
      <div class="wrap">
        <nav><span class="logo" onclick="go('inicio')">Nossa História</span></nav>
        <div class="panel">
          <h2>${esc(err.message)}</h2>
          <p>Verifique se o link está correto ou se o livro está publicado.</p>
          <button class="btn" onclick="go('inicio')">Voltar ao início</button>
        </div>
      </div>
    `);
  }
}

async function unlockBook(id) {
  const pw = $('#pw')?.value ?? '';
  try {
    const data = await api(`/api/books/${id}/verify`, {
      method: 'POST',
      body: JSON.stringify({ password: pw }),
    });
    view(`<div class="wrap"><nav><span class="logo" onclick="go('inicio')">Nossa História</span></nav></div>`);
    openReader(data.book);
  } catch (err) {
    toast(err.message || 'Senha incorreta.');
  }
}

function buildPages(b) {
  const L = [{ k: 'cover' }, { k: 'ded' }];
  (b.pages || []).forEach((p) => L.push({ k: 'p', p }));
  L.push({ k: 'end' });
  return L;
}

function pageHTML(x, b, n) {
  if (x.k === 'cover') {
    return `
      <div class="pgs cover">
        <div class="ring" style="${b.cover ? `background-image:url(${b.cover})` : ''}">
          ${b.cover ? '' : '<span>♥</span>'}
        </div>
        <h2>${esc(b.title)}</h2>
        <p>${esc(b.phrase)}</p>
        <p style="font-size:1.4rem">${esc(b.a)} ${b.a && b.b ? '&amp;' : ''} ${esc(b.b)}</p>
        ${b.met || b.start ? `<p style="font-size:.92rem">desde ${fdate(b.start || b.met)}</p>` : ''}
      </div>`;
  }
  if (x.k === 'ded') {
    return `
      <div class="pgs dark">
        <h2>Este livro é seu.</h2>
        <p style="font-size:1.5rem;font-family:var(--hand)">${esc(b.b || b.a)}</p>
        <div class="t" style="margin-top:12px">${esc(b.ded)}</div>
      </div>`;
  }
  if (x.k === 'end') {
    return `
      <div class="pgs dark">
        <h2>Com todo o meu amor</h2>
        <div class="t">${esc(b.end)}</div>
        <p style="font-family:var(--script);font-size:2.2rem;color:var(--ac);margin-top:16px">${esc(b.sign || b.a)}</p>
        <div style="font-size:2rem;color:var(--ros)">♥</div>
      </div>`;
  }
  const p = x.p;
  return `
    <div class="pgs ${p.type === 'letter' ? 'hand' : ''}">
      <h2>${esc(p.title)}</h2>
      ${p.img ? `<img src="${p.img}" alt="${esc(p.cap)}">` : ''}
      ${p.cap ? `<div class="cap">${esc(p.cap)}</div>` : ''}
      <div class="t">${esc(p.text)}</div>
      <div class="num">${n}</div>
    </div>`;
}

function openReader(b) {
  R.b = b;
  R.i = 0;
  R.pgs = buildPages(b);
  rd.hidden = false;
  rd.className = 'bk';
  rd.dataset.s = b.style || 'classico';

  rd.innerHTML = `
    <div class="rtop">
      <button class="btn g s" onclick="show(0)">Capa</button>
      <select id="chs" aria-label="Capítulos" onchange="show(+this.value)"></select>
      <div class="row">
        <button class="btn g s" id="mb" onclick="togM()">♪ Música</button>
        <input type="range" id="vol" min="0" max="1" step=".05" value=".6" aria-label="Volume" oninput="aud.volume=this.value" style="width:70px">
        <button class="btn g s" onclick="R.snd=!R.snd;this.textContent=R.snd?'Som: sim':'Som: não'">Som: sim</button>
        <button class="btn g s" onclick="fs()">Tela cheia</button>
        <button class="btn s" onclick="exitReader()">Fechar</button>
      </div>
    </div>
    <div class="stage"><div class="leaf" id="lf"></div></div>
    <div class="rbot">
      <div class="prog"><i id="pr"></i></div>
      <div class="nv">
        <button class="btn s" onclick="flip(-1)">← Anterior</button>
        <span id="pn" class="sv"></span>
        <button class="btn s" onclick="flip(1)">Próxima →</button>
      </div>
    </div>`;

  $('#chs').innerHTML = R.pgs
    .map(
      (x, i) =>
        `<option value="${i}">${
          x.k === 'cover' ? 'Capa' : x.k === 'ded' ? 'Dedicatória' : x.k === 'end' ? 'Final' : esc(x.p.title)
        }</option>`
    )
    .join('');

  aud.pause();
  if (b.music) {
    aud.src = b.music;
    aud.volume = 0.6;
  } else {
    aud.removeAttribute('src');
    $('#mb').hidden = true;
    $('#vol').hidden = true;
  }

  show(0);

  let sx = 0;
  const lf = $('#lf');
  lf.onpointerdown = (e) => (sx = e.clientX);
  lf.onpointerup = (e) => {
    const d = e.clientX - sx;
    if (Math.abs(d) > 50) flip(d < 0 ? 1 : -1);
  };

  document.onkeydown = (e) => {
    if (rd.hidden) return;
    if (e.key === 'ArrowRight') flip(1);
    if (e.key === 'ArrowLeft') flip(-1);
    if (e.key === 'Escape') exitReader();
  };
}

function exitReader() {
  closeReader();
  if (getOwnerToken(R.b?.id)) {
    go('editar/' + R.b.id);
  } else {
    go('inicio');
  }
}

function show(i) {
  R.i = i;
  const x = R.pgs[i];
  const lf = $('#lf');
  lf.style.transform = '';
  lf.style.opacity = 1;
  lf.innerHTML = pageHTML(x, R.b, i);
  $('#chs').value = i;
  $('#pr').style.width = (i / Math.max(1, R.pgs.length - 1)) * 100 + '%';
  $('#pn').textContent = i + 1 + ' de ' + R.pgs.length;
  if (x.k === 'end') hearts();
}

function flip(d) {
  if (R.busy) return;
  const j = R.i + d;
  if (j < 0 || j >= R.pgs.length) return;
  R.busy = true;
  const lf = $('#lf');
  beep();
  if (d > 0) {
    lf.style.transform = 'rotateY(-100deg)';
    lf.style.opacity = 0.15;
    setTimeout(() => {
      lf.style.transition = 'none';
      show(j);
      lf.style.transform = 'rotateY(8deg)';
      lf.offsetWidth;
      lf.style.transition = '';
      lf.style.transform = '';
      R.busy = false;
    }, 520);
  } else {
    lf.style.transition = 'none';
    lf.style.transform = 'rotateY(-100deg)';
    lf.style.opacity = 0.15;
    lf.innerHTML = pageHTML(R.pgs[j], R.b, j);
    lf.offsetWidth;
    lf.style.transition = '';
    lf.style.transform = '';
    lf.style.opacity = 1;
    setTimeout(() => {
      show(j);
      R.busy = false;
    }, 540);
  }
}

function beep() {
  if (!R.snd) return;
  try {
    const c = beep.c || (beep.c = new (window.AudioContext || window.webkitAudioContext)());
    const n = c.createBuffer(1, c.sampleRate * 0.25, c.sampleRate);
    const d = n.getChannelData(0);
    for (let i = 0; i < d.length; i++) {
      d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 2) * 0.25;
    }
    const s = c.createBufferSource();
    const f = c.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 2500;
    s.buffer = n;
    s.connect(f).connect(c.destination);
    s.start();
  } catch {}
}

function togM() {
  if (aud.paused) {
    aud
      .play()
      .then(() => ($('#mb').textContent = '❚❚ Música'))
      .catch(() => toast('O navegador bloqueou o áudio.'));
  } else {
    aud.pause();
    $('#mb').textContent = '♪ Música';
  }
}

function fs() {
  document.fullscreenElement
    ? document.exitFullscreen()
    : (rd.requestFullscreen || rd.webkitRequestFullscreen || (() => toast('Tela cheia indisponível neste aparelho.'))).call(rd);
}

function hearts() {
  for (let i = 0; i < 14; i++) {
    const h = document.createElement('div');
    h.className = 'fall';
    h.textContent = '♥';
    h.style.left = Math.random() * 100 + 'vw';
    h.style.fontSize = 14 + Math.random() * 22 + 'px';
    h.style.animationDelay = Math.random() * 1.5 + 's';
    document.body.append(h);
    setTimeout(() => h.remove(), 4800);
  }
}

function closeReader() {
  rd.hidden = true;
  aud.pause();
  if (document.fullscreenElement) document.exitFullscreen();
}

route();
