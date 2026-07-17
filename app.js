const state = {
  pages: [],
  loaded: new Map(),
  current: 'home',
  searchToken: 0,
  searchMatches: [],
  currentMatchIndex: -1,
  activeQuery: '',
  globalMatches: [],
  globalMatchIndex: -1,
  globalQuery: '',
  searchOverviewOpen: true
};

const OSTEO_TREE = {
  label: 'Osteoarticular', icon: '🦴', children: [
    { label: 'Generalidades', icon: '📖', pageId: 'osteo-generalidades' },
    { label: 'Miembro superior', icon: '💪', children: [
      { label: 'Generalidades', icon: '📖', pageId: 'miembro-superior-generalidades' },
      { label: 'Hombro', icon: '💪', pageId: 'hombro' },
      { label: 'Brazo', icon: '💪', pageId: 'brazo' },
      { label: 'Codo', icon: '💪', pageId: 'codo' },
      { label: 'Antebrazo', icon: '💪', pageId: 'antebrazo' },
      { label: 'Muñeca', icon: '✋', pageId: 'muneca' },
      { label: 'Mano y dedos', icon: '✋', pageId: 'mano' }
    ]},
    { label: 'Miembro inferior', icon: '🦵', children: [
      { label: 'Generalidades', icon: '📖', pageId: 'miembro-inferior-generalidades' },
      { label: 'Cadera y hemipelvis', icon: '🦴', pageId: 'cadera' },
      { label: 'Muslo', icon: '🦵', pageId: 'muslo' },
      { label: 'Rodilla', icon: '🦵', pageId: 'rodilla' },
      { label: 'Pierna', icon: '🦵', pageId: 'pierna' },
      { label: 'Tobillo', icon: '🦶', pageId: 'tobillo' },
      { label: 'Pie y dedos', icon: '🦶', pageId: 'pie' }
    ]},
    { label: 'Columna', icon: '🦴', pageId: 'columna' }
  ]
};


const $ = (id) => document.getElementById(id);
const normalize = (text) => String(text || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const slugify = (text) => normalize(text).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const escapeHtml = (text) => String(text || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');

const els = {
  mainNav: $('mainNav'), catalogGrid: $('catalogGrid'), availabilityBadge: $('availabilityBadge'),
  homePage: $('homePage'), dynamicPage: $('dynamicPage'), breadcrumb: $('breadcrumb'),
  heroEyebrow: $('heroEyebrow'), heroTitle: $('heroTitle'), heroText: $('heroText'), heroChips: $('heroChips'),
  wikiContent: $('wikiContent'), toc: $('toc'), pageIndex: $('pageIndex'), tocToggle: $('tocToggle'),
  searchInput: $('searchInput'), clearBtn: $('clearBtn'), searchPanel: $('searchPanel'), themeBtn: $('themeBtn'),
  sidebar: $('sidebar'), menuBtn: $('menuBtn'), collapseSidebarBtn: $('collapseSidebarBtn'), restoreSidebarBtn: $('restoreSidebarBtn'),
  closeMenuBtn: $('closeMenuBtn'), backdrop: $('backdrop'), backToTop: $('backToTop'), brandBtn: $('brandBtn'),
  openAllSections: $('openAllSections'), closeAllSections: $('closeAllSections'),
  searchNavigator: $('searchNavigator'), previousMatchBtn: $('previousMatchBtn'), nextMatchBtn: $('nextMatchBtn'), searchMatchCounter: $('searchMatchCounter'), searchMatchContext: $('searchMatchContext'), searchOverview: $('searchOverview'),
  tableViewer: $('tableViewer'), tableViewerTitle: $('tableViewerTitle'), tableViewerContent: $('tableViewerContent'),
  tableViewerClose: $('tableViewerClose'), tableZoomOut: $('tableZoomOut'), tableZoomIn: $('tableZoomIn'), tableZoomValue: $('tableZoomValue')
};

function inline(text) {
  return escapeHtml(text)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>')
    .replace(/`(.+?)`/g, '<code>$1</code>');
}

function officialBlock(code) {
  const clean = code.replace(/^\s*\d+\s*\n/, '').trimEnd();
  const tableMatch = clean.match(/(?:^|\n)\s*(Tabla\s+\d+\.[^\n]*)/i);
  const title = tableMatch ? tableMatch[1].trim() : 'Contenido oficial del Baremo';
  const encoded = escapeHtml(clean);
  return `<div class="officialBlock">
    <div class="officialBlockHeader">
      <div><span class="officialBadge">OFICIAL</span><strong>${escapeHtml(title)}</strong></div>
      <div class="officialActions">
        <button type="button" data-block-action="view">Vista completa</button>
        <button type="button" data-block-action="wrap">Ajustar ancho</button>
        <button type="button" data-block-action="copy">Copiar</button>
      </div>
    </div>
    <pre>${encoded}</pre>
  </div>`;
}

function parseMarkdown(md) {
  const lines = md.replace(/\r/g, '').split('\n');
  let html = '', i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) { i++; continue; }
    if (line.startsWith('# ')) { html += `<h1>${inline(line.slice(2))}</h1>`; i++; continue; }
    if (line.startsWith('## ')) { html += `<h2>${inline(line.slice(3))}</h2>`; i++; continue; }
    if (line.startsWith('### ')) { html += `<h3>${inline(line.slice(4))}</h3>`; i++; continue; }
    if (line.startsWith('> ')) { html += `<div class="callout">${inline(line.slice(2))}</div>`; i++; continue; }
    if (line.trim().startsWith('```')) {
      i++; let code = '';
      while (i < lines.length && !lines[i].trim().startsWith('```')) { code += lines[i] + '\n'; i++; }
      if (i < lines.length) i++;
      html += officialBlock(code);
      continue;
    }
    if (/^[-*] /.test(line)) {
      let items = '';
      while (i < lines.length && /^[-*] /.test(lines[i])) { items += `<li>${inline(lines[i].replace(/^[-*] /,''))}</li>`; i++; }
      html += `<ul>${items}</ul>`; continue;
    }
    if (/^\d+\. /.test(line)) {
      let items = '';
      while (i < lines.length && /^\d+\. /.test(lines[i])) { items += `<li>${inline(lines[i].replace(/^\d+\. /,''))}</li>`; i++; }
      html += `<ol>${items}</ol>`; continue;
    }
    if (line.trim().startsWith('|') && lines[i + 1]?.trim().match(/^\|?\s*:?-+/)) {
      const rows = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        rows.push(lines[i].trim().replace(/^\||\|$/g,'').split('|').map(c => c.trim())); i++;
      }
      const head = rows[0], body = rows.slice(2);
      html += `<div class="tableWrap"><table><thead><tr>${head.map(c=>`<th>${inline(c)}</th>`).join('')}</tr></thead><tbody>${body.map(r=>`<tr>${r.map(c=>`<td${/%$/.test(c)?' class="percent"':''}>${inline(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
      continue;
    }
    let paragraph = line.trim(); i++;
    while (i < lines.length && lines[i].trim() && !/^(#|>|[-*] |\d+\. |\|)/.test(lines[i])) { paragraph += ' ' + lines[i].trim(); i++; }
    html += `<p>${inline(paragraph)}</p>`;
  }
  return html;
}

function extractDocument(md, page) {
  const titleMatch = md.match(/^#\s+(.+)$/m);
  const quoteMatch = md.match(/^>\s+(.+)$/m);
  const title = titleMatch ? titleMatch[1] : `${page.icono || ''} ${page.titulo}`;
  const description = quoteMatch ? quoteMatch[1].replace(/\*\*/g,'') : page.descripcion;
  const sectionRegex = /^##\s+(.+)$/gm;
  const matches = [...md.matchAll(sectionRegex)];
  const sections = matches.map((m, idx) => {
    const start = m.index + m[0].length;
    const end = matches[idx + 1]?.index ?? md.length;
    const sectionTitle = m[1].trim();
    return { id: slugify(sectionTitle), title: sectionTitle, body: md.slice(start, end).trim() };
  });
  return { title, description, sections, searchText: normalize(`${page.titulo} ${(page.alias||[]).join(' ')} ${page.descripcion} ${md}`) };
}

async function loadPage(page) {
  if (state.loaded.has(page.id)) return state.loaded.get(page.id);
  const response = await fetch(page.archivo);
  if (!response.ok) throw new Error(`No se pudo cargar ${page.archivo}`);
  const md = await response.text();
  const doc = extractDocument(md, page);
  state.loaded.set(page.id, doc);
  return doc;
}

function renderTreeNode(node, depth = 0, path = []) {
  const nodePath = [...path, node.label];
  if (node.children) {
    const branchId = `tree-${slugify(nodePath.join('-'))}`;
    const containedPages = [...new Set(node.children.flatMap(child => collectTreePages(child)))];
    return `<div class="treeBranch ${depth === 0 ? 'rootBranch open' : ''}" data-tree-branch data-contains-pages="${containedPages.join(' ')}">
      <button type="button" class="treeBranchHeader depth-${depth}" data-tree-toggle="${branchId}" aria-expanded="${depth === 0 ? 'true' : 'false'}">
        <span class="treeNodeIcon">${node.icon || '•'}</span>
        <span class="treeNodeLabel">${escapeHtml(node.label)}</span>
        <span class="treeChevron">${depth === 0 ? '⌃' : '⌄'}</span>
      </button>
      <div class="treeChildren ${depth === 0 ? 'open' : ''}" id="${branchId}">
        ${node.children.map(child => renderTreeNode(child, depth + 1, nodePath)).join('')}
      </div>
    </div>`;
  }

  const targetAttr = node.targetTitle ? ` data-target-title="${escapeHtml(node.targetTitle)}"` : '';
  const hasSections = !node.targetTitle;
  return `<div class="treePageWrap depth-${depth}" data-tree-page-wrap data-page-path="${escapeHtml(nodePath.join(' > '))}">
    <div class="navPageRow treePageRow">
      <button class="navItem treePageItem ${hasSections ? 'hasSubmenu' : ''}" data-page="${node.pageId}"${targetAttr} aria-expanded="false">
        <span class="treeNodeIcon">${node.icon || '•'}</span><span>${escapeHtml(node.label)}</span>
      </button>
      ${hasSections ? `<button type="button" class="navSubmenuToggle" data-submenu-toggle="${node.pageId}" aria-expanded="false" aria-label="Abrir o cerrar secciones de ${escapeHtml(node.label)}"><span class="navChevron">⌄</span></button>` : ''}
    </div>
    ${hasSections ? `<div id="submenu-${node.pageId}" class="navSubmenu treeSubmenu"></div>` : ''}
  </div>`;
}

function collectTreePages(node) {
  if (node.pageId) return [node.pageId];
  return (node.children || []).flatMap(collectTreePages);
}

function renderFlatGroup(group, pages, groupIndex) {
  const groupId = `nav-group-${groupIndex}`;
  return `<div class="navGroup" data-group-wrapper data-contains-pages="${pages.map(p=>p.id).join(' ')}">
    <button type="button" class="navGroupHeader" data-group-toggle="${groupId}" aria-expanded="false">
      <span>${escapeHtml(group)}</span><span class="groupChevron">⌄</span>
    </button>
    <div class="navGroupPages collapsed" id="${groupId}">
      ${pages.map(p => `<div class="navPageRow"><button class="navItem hasSubmenu" data-page="${p.id}" aria-expanded="false"><span>${p.icono || '•'}</span><span>${escapeHtml(p.titulo)}</span></button><button type="button" class="navSubmenuToggle" data-submenu-toggle="${p.id}" aria-expanded="false" aria-label="Abrir o cerrar secciones de ${escapeHtml(p.titulo)}"><span class="navChevron">⌄</span></button></div><div id="submenu-${p.id}" class="navSubmenu"></div>`).join('')}
    </div>
  </div>`;
}

function renderNavigation() {
  const osteoIds = new Set(collectTreePages(OSTEO_TREE));
  const otherPages = state.pages.filter(p => !osteoIds.has(p.id));
  const groups = [...new Set(otherPages.map(p => p.grupo))];

  els.mainNav.innerHTML = `
    <button class="navItem homeNav active" data-page="home"><span>⌂</span><span>Inicio</span></button>
    <div class="navigationTree">${renderTreeNode(OSTEO_TREE)}</div>
    ${groups.map((group, index) => renderFlatGroup(group, otherPages.filter(p => p.grupo === group), index)).join('')}`;

  els.mainNav.querySelectorAll('[data-page]').forEach(btn => btn.addEventListener('click', async () => {
    if (btn.dataset.page === 'home') return showHome();
    const targetTitle = btn.dataset.targetTitle;
    if (targetTitle) {
      const page = state.pages.find(p => p.id === btn.dataset.page);
      if (!page) return;
      const doc = await loadPage(page);
      const section = doc.sections.find(s => s.title === targetTitle);
      return showPage(btn.dataset.page, section?.id || null);
    }
    showPage(btn.dataset.page);
  }));

  els.mainNav.querySelectorAll('[data-tree-toggle]').forEach(btn => btn.addEventListener('click', () => {
    const panel = $(btn.dataset.treeToggle);
    const open = panel.classList.toggle('open');
    btn.setAttribute('aria-expanded', String(open));
    btn.querySelector('.treeChevron').textContent = open ? '⌃' : '⌄';
  }));

  els.mainNav.querySelectorAll('[data-group-toggle]').forEach(btn => btn.addEventListener('click', () => {
    const panel = $(btn.dataset.groupToggle);
    const opening = panel.classList.contains('collapsed');
    panel.classList.toggle('collapsed', !opening);
    btn.setAttribute('aria-expanded', String(opening));
    btn.querySelector('.groupChevron').textContent = opening ? '⌃' : '⌄';
  }));

  els.mainNav.querySelectorAll('[data-submenu-toggle]').forEach(btn => btn.addEventListener('click', async () => {
    const pageId = btn.dataset.submenuToggle;
    const submenu = $(`submenu-${pageId}`);
    if (!submenu.innerHTML.trim()) {
      const page = state.pages.find(p => p.id === pageId);
      if (page) {
        const doc = await loadPage(page);
        submenu.innerHTML = doc.sections.map(s => `<button type="button" data-sidebar-target="${s.id}" data-sidebar-page="${pageId}">${escapeHtml(s.title)}</button>`).join('');
        submenu.querySelectorAll('[data-sidebar-target]').forEach(link => link.addEventListener('click', () => showPage(link.dataset.sidebarPage, link.dataset.sidebarTarget)));
      }
    }
    const open = submenu.classList.toggle('open');
    btn.setAttribute('aria-expanded', String(open));
    btn.querySelector('.navChevron').textContent = open ? '⌃' : '⌄';
    btn.closest('.navPageRow')?.querySelector('.navItem')?.setAttribute('aria-expanded', String(open));
  }));
}

function expandNavigationPath(pageId) {
  els.mainNav.querySelectorAll('[data-contains-pages]').forEach(wrapper => {
    const pages = (wrapper.dataset.containsPages || '').split(/\s+/);
    if (!pages.includes(pageId)) return;
    const treeChildren = wrapper.querySelector(':scope > .treeChildren');
    const treeHeader = wrapper.querySelector(':scope > .treeBranchHeader');
    if (treeChildren && treeHeader) {
      treeChildren.classList.add('open');
      treeHeader.setAttribute('aria-expanded', 'true');
      const chevron = treeHeader.querySelector('.treeChevron'); if (chevron) chevron.textContent = '⌃';
    }
    const groupPages = wrapper.querySelector(':scope > .navGroupPages');
    const groupHeader = wrapper.querySelector(':scope > .navGroupHeader');
    if (groupPages && groupHeader) {
      groupPages.classList.remove('collapsed');
      groupHeader.setAttribute('aria-expanded', 'true');
      const chevron = groupHeader.querySelector('.groupChevron'); if (chevron) chevron.textContent = '⌃';
    }
  });
}

function getBreadcrumbParts(page) {
  if (page.grupo === 'Osteoarticular') {
    const parts = ['Inicio', 'Osteoarticular'];
    if (page.subgrupo && page.subgrupo !== 'Generalidades') parts.push(page.subgrupo);
    parts.push(page.titulo);
    return parts;
  }
  return ['Inicio', page.grupo, page.titulo];
}

function renderCatalog() {
  els.availabilityBadge.textContent = `${state.pages.length} capítulos disponibles`;
  els.catalogGrid.innerHTML = state.pages.map(p => `<button class="catalogCard available" data-open-page="${p.id}"><span class="catalogIcon">${p.icono || '📘'}</span><span class="catalogText"><strong>${escapeHtml(p.titulo)}</strong><small>${escapeHtml(p.descripcion)}</small></span><span class="catalogArrow">→</span></button>`).join('');
  els.catalogGrid.querySelectorAll('[data-open-page]').forEach(btn => btn.addEventListener('click', () => showPage(btn.dataset.openPage)));
}

function setActiveNav(pageId) { document.querySelectorAll('.navItem[data-page]').forEach(item => item.classList.toggle('active', item.dataset.page === pageId)); }
function showHome() { state.current='home'; els.homePage.hidden=false; els.dynamicPage.hidden=true; setActiveNav('home'); window.scrollTo({top:0,behavior:'smooth'}); closeMenu(); }

async function showPage(pageId, targetId=null, query='', options={}) {
  const page=state.pages.find(p=>p.id===pageId); if(!page)return;
  const doc=await loadPage(page);
  state.current=pageId; els.homePage.hidden=true; els.dynamicPage.hidden=false; setActiveNav(pageId); expandNavigationPath(pageId);
  els.breadcrumb.innerHTML=getBreadcrumbParts(page).map((part,index)=>index===0?escapeHtml(part):`<span>›</span> ${escapeHtml(part)}`).join(' ');
  els.heroEyebrow.textContent=page.grupo;
  els.heroTitle.innerHTML=doc.title;
  els.heroText.textContent=doc.description;
  els.heroChips.innerHTML=doc.sections.slice(0,6).map(s=>`<a href="#${s.id}" data-target="${s.id}">${escapeHtml(s.title.replace(/^\d+\.\s*/,''))}</a>`).join('');
  els.wikiContent.innerHTML=doc.sections.map((s,idx)=>`<section class="section ${idx<2?'open':''}" id="${s.id}" data-search="${escapeHtml(normalize(s.title+' '+s.body))}"><button class="sectionHeader" aria-expanded="${idx<2}"><h2>${escapeHtml(s.title)}</h2><span class="chevron">⌄</span></button><div class="sectionBody">${parseMarkdown(s.body)}</div></section>`).join('');
  els.toc.innerHTML=doc.sections.map(s=>`<button type="button" data-target="${s.id}">${escapeHtml(s.title)}</button>`).join('');
  const submenu=$(`submenu-${pageId}`);
  if(submenu){
    submenu.innerHTML=doc.sections.map(s=>`<button type="button" data-sidebar-target="${s.id}" data-sidebar-page="${pageId}">${escapeHtml(s.title)}</button>`).join('');
    submenu.querySelectorAll('[data-sidebar-target]').forEach(link=>link.addEventListener('click',()=>showPage(link.dataset.sidebarPage,link.dataset.sidebarTarget)));
  }
  wirePageLinks(); wireOfficialBlocks();
  const activeNav = document.querySelector(`.navItem[data-page="${pageId}"]`);
  const toggleBtn = document.querySelector(`[data-submenu-toggle="${pageId}"]`);
  activeNav?.setAttribute('aria-expanded','true'); submenu?.classList.add('open');
  toggleBtn?.setAttribute('aria-expanded','true'); if (toggleBtn?.querySelector('.navChevron')) toggleBtn.querySelector('.navChevron').textContent='⌃';
  const groupPages = activeNav?.closest('.navGroupPages'); groupPages?.classList.remove('collapsed');
  const groupHeader = groupPages?.previousElementSibling; if(groupHeader){groupHeader.setAttribute('aria-expanded','true'); const c=groupHeader.querySelector('.groupChevron'); if(c)c.textContent='⌃';}
  closeMenu();
  if(options.preserveGlobal && state.globalQuery) {
    requestAnimationFrame(()=>highlightGlobalMatchOnCurrentPage(options.globalIndex, options.smooth !== false));
  } else if(query) {
    requestAnimationFrame(()=>activateGlobalSearch(query,pageId,targetId));
  } else if(targetId) requestAnimationFrame(()=>goToSection(targetId));
  else { resetPageSearch(); window.scrollTo({top:0,behavior:'smooth'}); }
}

function wirePageLinks(){
  els.wikiContent.querySelectorAll('.sectionHeader').forEach(button=>button.addEventListener('click',()=>{const section=button.closest('.section');const open=section.classList.toggle('open');button.setAttribute('aria-expanded',String(open));}));
  [els.heroChips, els.toc].forEach(container=>container?.querySelectorAll('[data-target]').forEach(button=>button.addEventListener('click',e=>{e.preventDefault();goToSection(button.dataset.target);})));
}
let tableViewerZoom = 100;

function openTableViewer(block){
  if(!els.tableViewer || !block) return;
  const title = block.querySelector('.officialBlockHeader strong')?.textContent || 'Contenido oficial del Baremo';
  const content = block.querySelector('pre')?.textContent || '';
  tableViewerZoom = 100;
  els.tableViewerTitle.textContent = title;
  els.tableViewerContent.textContent = content;
  els.tableViewerContent.style.fontSize = `${tableViewerZoom}%`;
  els.tableZoomValue.textContent = `${tableViewerZoom}%`;
  els.tableViewer.hidden = false;
  els.tableViewer.setAttribute('aria-hidden','false');
  document.body.classList.add('viewerOpen');
}

function closeTableViewer(){
  if(!els.tableViewer) return;
  els.tableViewer.hidden = true;
  els.tableViewer.setAttribute('aria-hidden','true');
  document.body.classList.remove('viewerOpen');
}

function changeTableZoom(delta){
  tableViewerZoom = Math.min(180, Math.max(70, tableViewerZoom + delta));
  els.tableViewerContent.style.fontSize = `${tableViewerZoom}%`;
  els.tableZoomValue.textContent = `${tableViewerZoom}%`;
}

function enhanceResponsiveTables(){
  els.wikiContent.querySelectorAll('.tableWrap table').forEach(table=>{
    const headers=[...table.querySelectorAll('thead th')].map(th=>th.textContent.trim());
    table.classList.add('responsiveDataTable');
    table.querySelectorAll('tbody tr').forEach(row=>{
      [...row.children].forEach((cell,index)=>{
        cell.dataset.label=headers[index] || `Columna ${index+1}`;
      });
    });
  });
}

function wireOfficialBlocks(){
  document.querySelectorAll('[data-block-action="view"]').forEach(btn=>btn.addEventListener('click',()=>openTableViewer(btn.closest('.officialBlock'))));
  document.querySelectorAll('[data-block-action="wrap"]').forEach(btn=>btn.addEventListener('click',()=>{const block=btn.closest('.officialBlock');const wrapped=block.classList.toggle('wrapped');btn.textContent=wrapped?'Ver columnas':'Ajustar ancho';}));
  document.querySelectorAll('[data-block-action="copy"]').forEach(btn=>btn.addEventListener('click',async()=>{const text=btn.closest('.officialBlock').querySelector('pre').textContent;await navigator.clipboard.writeText(text);const old=btn.textContent;btn.textContent='Copiado';setTimeout(()=>btn.textContent=old,1200);}));
  enhanceResponsiveTables();
}
function setAllSections(open){document.querySelectorAll('.section').forEach(section=>{section.classList.toggle('open',open);section.querySelector('.sectionHeader')?.setAttribute('aria-expanded',String(open));});}
function goToSection(id){
  const section=$(id);if(!section)return;
  section.classList.add('open','searchFocus');
  section.querySelector('.sectionHeader')?.setAttribute('aria-expanded','true');
  section.scrollIntoView({behavior:'smooth',block:'start'});
  setTimeout(()=>section.classList.remove('searchFocus'),1400);
  els.searchPanel.hidden=true;
}

function clearHighlights(root=document){
  root.querySelectorAll('mark.searchMark').forEach(mark=>mark.replaceWith(document.createTextNode(mark.textContent)));
  root.normalize?.();
}

function resetPageSearch(clearGlobal=true){
  clearHighlights(els.wikiContent);
  state.searchMatches=[]; state.currentMatchIndex=-1; state.activeQuery='';
  if(clearGlobal){state.globalMatches=[];state.globalMatchIndex=-1;state.globalQuery='';}
  els.searchNavigator.hidden=true;
  els.searchMatchCounter.textContent='0 / 0';
  els.searchMatchContext.textContent='';
}

function highlightAllMatches(root,query){
  clearHighlights(root);
  const q=normalize(query.trim()); if(!q)return[];
  const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT,{acceptNode(node){
    const parent=node.parentElement;
    if(!node.nodeValue.trim() || !parent || ['SCRIPT','STYLE','MARK','BUTTON'].includes(parent.tagName)) return NodeFilter.FILTER_REJECT;
    return normalize(node.nodeValue).includes(q)?NodeFilter.FILTER_ACCEPT:NodeFilter.FILTER_REJECT;
  }});
  const nodes=[]; while(walker.nextNode())nodes.push(walker.currentNode);
  nodes.forEach(node=>{
    const original=node.nodeValue, normalized=normalize(original); let cursor=0, idx=normalized.indexOf(q); if(idx<0)return;
    const frag=document.createDocumentFragment();
    while(idx>=0){
      frag.append(document.createTextNode(original.slice(cursor,idx)));
      const mark=document.createElement('mark'); mark.className='searchMark'; mark.textContent=original.slice(idx,idx+q.length); frag.append(mark);
      cursor=idx+q.length; idx=normalized.indexOf(q,cursor);
    }
    frag.append(document.createTextNode(original.slice(cursor))); node.replaceWith(frag);
  });
  return [...root.querySelectorAll('mark.searchMark')];
}

function countOccurrences(text, query){
  const hay=normalize(text), needle=normalize(query.trim());
  if(!needle)return 0;
  let count=0, from=0, at=hay.indexOf(needle,from);
  while(at>=0){count++;from=at+needle.length;at=hay.indexOf(needle,from);}
  return count;
}

async function buildGlobalMatches(query){
  const q=query.trim(); if(!q)return[];
  const matches=[];
  for(const page of state.pages){
    const doc=await loadPage(page);
    for(const section of doc.sections){
      const count=countOccurrences(section.body,q);
      for(let occurrence=0;occurrence<count;occurrence++){
        matches.push({pageId:page.id,pageTitle:page.titulo,sectionId:section.id,sectionTitle:section.title,occurrence});
      }
    }
  }
  return matches;
}

function updateSearchNavigator() {
  const total = state.globalMatches.length;

  els.searchNavigator.hidden = total === 0;
  els.searchMatchCounter.textContent = total
    ? `${state.globalMatchIndex + 1} / ${total}`
    : '0 / 0';

  const active = total
    ? state.globalMatches[state.globalMatchIndex]
    : null;

  const byPage = [];
  const indexByPage = new Map();

  state.globalMatches.forEach((match, index) => {
    let item = indexByPage.get(match.pageId);

    if (!item) {
      item = {
        pageId: match.pageId,
        pageTitle: match.pageTitle,
        count: 0,
        firstIndex: index,
        pageNumber: byPage.length + 1
      };

      indexByPage.set(match.pageId, item);
      byPage.push(item);
    }

    item.count++;
  });

  const activePage = active
    ? indexByPage.get(active.pageId)
    : null;

  els.searchMatchContext.textContent = active
    ? `${active.pageTitle} · ${active.sectionTitle} · página ${
        activePage?.pageNumber || 1
      } de ${byPage.length}`
    : '';

  els.previousMatchBtn.disabled = total < 2;
  els.nextMatchBtn.disabled = total < 2;

  if (!els.searchOverview) return;

  if (!total) {
    els.searchOverview.innerHTML = '';
    return;
  }

  els.searchOverview.innerHTML = `
    <div class="searchOverviewHeader">
      <div class="searchOverviewSummary">
        <strong>
          ${total} ${total === 1 ? 'coincidencia' : 'coincidencias'}
        </strong>

        <span>
          en ${byPage.length} ${byPage.length === 1 ? 'página' : 'páginas'}
        </span>
      </div>

      <button
        type="button"
        class="searchOverviewToggle"
        id="searchOverviewToggle"
        aria-expanded="${state.searchOverviewOpen}"
        title="${
          state.searchOverviewOpen
            ? 'Ocultar páginas con coincidencias'
            : 'Mostrar páginas con coincidencias'
        }"
      >
        <span>
          ${
            state.searchOverviewOpen
              ? 'Ocultar páginas'
              : 'Mostrar páginas'
          }
        </span>

        <svg
          viewBox="0 0 24 24"
          aria-hidden="true"
          class="${state.searchOverviewOpen ? 'open' : ''}"
        >
          <path d="M6 9l6 6 6-6"></path>
        </svg>
      </button>
    </div>

    <div
      class="searchOverviewPages ${
        state.searchOverviewOpen ? 'open' : 'collapsed'
      }"
      id="searchOverviewPages"
    >
      ${byPage.map(item => `
        <button
          type="button"
          class="searchPageCount ${
            active?.pageId === item.pageId ? 'active' : ''
          }"
          data-global-page-index="${item.firstIndex}"
          title="Ir a la primera coincidencia en ${
            escapeHtml(item.pageTitle)
          }"
        >
          <span class="searchPageNumber">
            ${String(item.pageNumber).padStart(2, '0')}
          </span>

          <span class="searchPageName">
            ${escapeHtml(item.pageTitle)}
          </span>

          <strong>${item.count}</strong>
        </button>
      `).join('')}
    </div>
  `;

  const overviewToggle = document.getElementById(
    'searchOverviewToggle'
  );

  overviewToggle?.addEventListener('click', () => {
    state.searchOverviewOpen = !state.searchOverviewOpen;

    const pages = document.getElementById(
      'searchOverviewPages'
    );

    const icon = overviewToggle.querySelector('svg');
    const label = overviewToggle.querySelector('span');

    overviewToggle.setAttribute(
      'aria-expanded',
      String(state.searchOverviewOpen)
    );

    overviewToggle.title = state.searchOverviewOpen
      ? 'Ocultar páginas con coincidencias'
      : 'Mostrar páginas con coincidencias';

    label.textContent = state.searchOverviewOpen
      ? 'Ocultar páginas'
      : 'Mostrar páginas';

    pages.classList.toggle(
      'open',
      state.searchOverviewOpen
    );

    pages.classList.toggle(
      'collapsed',
      !state.searchOverviewOpen
    );

    icon.classList.toggle(
      'open',
      state.searchOverviewOpen
    );
  });

  els.searchOverview
    .querySelectorAll('[data-global-page-index]')
    .forEach(button => {
      button.addEventListener('click', () => {
        highlightGlobalMatchOnCurrentPage(
          Number(button.dataset.globalPageIndex),
          true
        );
      });
    });
}

function highlightCurrentPage(query){
  state.activeQuery=query;
  state.searchMatches=highlightAllMatches(els.wikiContent,query);
  state.searchMatches.forEach(mark=>{
    const section=mark.closest('.section');
    if(section){section.classList.add('open');section.querySelector('.sectionHeader')?.setAttribute('aria-expanded','true');}
  });
}

function focusLocalMatchForGlobal(globalMatch, smooth=true){
  state.searchMatches.forEach(m=>m.classList.remove('currentSearchMark'));
  const section=document.getElementById(globalMatch.sectionId);
  const sectionMarks=section?[...section.querySelectorAll('mark.searchMark')]:[];
  const mark=sectionMarks[globalMatch.occurrence] || sectionMarks[0] || state.searchMatches[0];
  if(!mark){updateSearchNavigator();return;}
  state.currentMatchIndex=state.searchMatches.indexOf(mark);
  mark.classList.add('currentSearchMark');
  const parentSection=mark.closest('.section');
  if(parentSection){parentSection.classList.add('open');parentSection.querySelector('.sectionHeader')?.setAttribute('aria-expanded','true');}
  mark.scrollIntoView({behavior:smooth?'smooth':'auto',block:'center'});
  updateSearchNavigator();
}

async function highlightGlobalMatchOnCurrentPage(index, smooth=true){
  const total=state.globalMatches.length;if(!total)return;
  state.globalMatchIndex=(index+total)%total;
  const match=state.globalMatches[state.globalMatchIndex];
  if(state.current!==match.pageId){
    await showPage(match.pageId,null,'',{preserveGlobal:true,globalIndex:state.globalMatchIndex,smooth});
    return;
  }
  highlightCurrentPage(state.globalQuery);
  focusLocalMatchForGlobal(match,smooth);
}

async function navigateGlobalMatch(delta){
  const total=state.globalMatches.length;if(!total)return;
  const next=(state.globalMatchIndex+delta+total)%total;
  await highlightGlobalMatchOnCurrentPage(next,true);
}

async function activateGlobalSearch(query,pageId=null,targetId=null){
  const normalizedQuery=normalize(query.trim());
  if(!normalizedQuery)return;
  if(state.globalQuery!==normalizedQuery || !state.globalMatches.length){
    state.globalQuery=normalizedQuery;
    state.globalMatches=await buildGlobalMatches(query);
  }
  let index=0;
  if(pageId){
    const exact=state.globalMatches.findIndex(item=>item.pageId===pageId && (!targetId || item.sectionId===targetId));
    if(exact>=0)index=exact;
  }
  state.globalMatchIndex=index;
  if(state.globalMatches.length) await highlightGlobalMatchOnCurrentPage(index,true);
  else if(targetId) goToSection(targetId);
  updateSearchNavigator();
  els.searchPanel.hidden=true;
}

function makeSnippet(text,query){const plain=text.replace(/[`#>*_|]/g,' ').replace(/\s+/g,' ').trim();const n=normalize(plain),q=normalize(query);const idx=n.indexOf(q);const start=Math.max(0,idx-55),end=Math.min(plain.length,idx+q.length+90);return `${start?'…':''}${plain.slice(start,end)}${end<plain.length?'…':''}`;}
async function getSearchResults(query){
  const q=normalize(query.trim());if(!q)return[];
  const terms=q.split(/\s+/).filter(Boolean),out=[];
  for(const page of state.pages){
    const doc=await loadPage(page);
    const pageHay=normalize(`${page.titulo} ${page.grupo} ${(page.alias||[]).join(' ')} ${page.descripcion}`);
    if(terms.every(t=>pageHay.includes(t))) out.push({page,section:doc.sections[0]||{id:'',title:'Página principal',body:page.descripcion},score:30,snippet:page.descripcion});
    for(const section of doc.sections){
      const hay=normalize(`${section.title} ${section.body}`);
      if(terms.every(t=>hay.includes(t))){
        const score=(terms.some(t=>normalize(section.title).includes(t))?20:0)+(pageHay.includes(q)?10:0);
        out.push({page,section,score,snippet:makeSnippet(section.body,query)});
      }
    }
  }
  const unique=new Map();for(const item of out.sort((a,b)=>b.score-a.score)){const key=`${item.page.id}:${item.section.id}`;if(!unique.has(key))unique.set(key,item);}
  return [...unique.values()].slice(0,40);
}
async function renderSearchPanel(query){
  const token=++state.searchToken;if(!query.trim()){els.searchPanel.hidden=true;return;}
  els.searchPanel.hidden=false;els.searchPanel.innerHTML='<div class="searchEmpty">Buscando en todo el Baremo…</div>';
  const results=await getSearchResults(query);if(token!==state.searchToken)return;
  els.searchPanel.innerHTML=results.length?results.map(r=>`<button class="searchResult" data-search-page="${r.page.id}" data-search-target="${r.section.id}"><strong>${escapeHtml(r.section.title)}</strong><span>${escapeHtml(r.page.titulo)} · ${escapeHtml(r.page.grupo)}</span><small>${escapeHtml(r.snippet||'')}</small></button>`).join(''):`<div class="searchEmpty">No se encontraron coincidencias para “${escapeHtml(query)}”.</div>`;
  els.searchPanel.querySelectorAll('[data-search-target]').forEach(btn=>btn.addEventListener('click',()=>showPage(btn.dataset.searchPage,btn.dataset.searchTarget,query)));
}

function debounce(fn,delay=180){let timer;return(...args)=>{clearTimeout(timer);timer=setTimeout(()=>fn(...args),delay);};}
function setTheme(theme){document.documentElement.dataset.theme=theme;localStorage.setItem('wiki-art-theme',theme);}
function openMenu(){els.sidebar.classList.add('open');els.backdrop.hidden=false;}
function closeMenu(){els.sidebar.classList.remove('open');els.backdrop.hidden=true;}
function toggleSidebar(){if(window.innerWidth<=1050){openMenu();return;}document.body.classList.toggle('sidebarCollapsed');localStorage.setItem('wiki-art-sidebar-collapsed',document.body.classList.contains('sidebarCollapsed'));}

els.tableViewerClose?.addEventListener('click',closeTableViewer);
els.tableViewer?.querySelectorAll('[data-table-viewer-close]').forEach(el=>el.addEventListener('click',closeTableViewer));
els.tableZoomOut?.addEventListener('click',()=>changeTableZoom(-10));
els.tableZoomIn?.addEventListener('click',()=>changeTableZoom(10));
document.addEventListener('keydown',e=>{if(e.key==='Escape' && els.tableViewer && !els.tableViewer.hidden)closeTableViewer();});

async function init(){try{const res=await fetch('contenido/paginas.json');if(!res.ok)throw new Error('No se pudo cargar paginas.json');state.pages=await res.json();renderNavigation();renderCatalog();showHome();Promise.allSettled(state.pages.map(loadPage));}catch(error){els.homePage.innerHTML=`<div class="callout"><strong>No se pudo iniciar la Wiki.</strong><br>Usá Live Server en VS Code. Error: ${escapeHtml(error.message)}</div>`;}}

els.brandBtn.addEventListener('click',showHome);
els.searchInput.addEventListener('input',debounce(e=>renderSearchPanel(e.target.value)));
els.searchInput.addEventListener('keydown',async e=>{if(e.key==='Enter'){const first=(await getSearchResults(els.searchInput.value))[0];if(first)showPage(first.page.id,first.section.id,els.searchInput.value);}if(e.key==='Escape'){els.searchPanel.hidden=true;els.searchInput.blur();}});
els.clearBtn.addEventListener('click',()=>{els.searchInput.value='';els.searchPanel.hidden=true;resetPageSearch();els.searchInput.focus();});
document.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();els.searchInput.focus();els.searchInput.select();}});
document.addEventListener('click',e=>{if(!e.target.closest('.globalSearch'))els.searchPanel.hidden=true;});
els.themeBtn.addEventListener('click',()=>setTheme(document.documentElement.dataset.theme==='dark'?'light':'dark'));
els.menuBtn.addEventListener('click',toggleSidebar);els.collapseSidebarBtn.addEventListener('click',toggleSidebar);els.restoreSidebarBtn.addEventListener('click',toggleSidebar);els.closeMenuBtn.addEventListener('click',closeMenu);els.backdrop.addEventListener('click',closeMenu);
els.tocToggle.addEventListener('click',()=>{const open=els.pageIndex.classList.toggle('open');els.tocToggle.setAttribute('aria-expanded',String(open));});
els.openAllSections.addEventListener('click',()=>setAllSections(true));els.closeAllSections.addEventListener('click',()=>setAllSections(false));
els.previousMatchBtn.addEventListener('click',()=>navigateGlobalMatch(-1));
els.nextMatchBtn.addEventListener('click',()=>navigateGlobalMatch(1));
window.addEventListener('scroll',()=>els.backToTop.classList.toggle('visible',window.scrollY>420),{passive:true});els.backToTop.addEventListener('click',()=>window.scrollTo({top:0,behavior:'smooth'}));
setTheme(localStorage.getItem('wiki-art-theme')||'light');if(localStorage.getItem('wiki-art-sidebar-collapsed')==='true'&&window.innerWidth>1050)document.body.classList.add('sidebarCollapsed');
init();
