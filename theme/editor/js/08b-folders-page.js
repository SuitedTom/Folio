  /* ================= the Folders page =================
     The folders on top, each drawn as the PS5 shows it, and the games left in
     the row under them. Click a folder = its games, name and look beside the
     wall (from below on a phone). Pick games, then a folder, or drag one onto
     it, to put them there. */
  var foldOpen = -1, foldOff = null, foldFresh = false, foldAdding = false, foldFind = '', foldTouched = '', foldUps = {};
  function foldGame(id) { return (foldGames || []).filter(function (g) { return g.id === id; })[0] || { id: id, name: '', icon: '' }; }
  function gameN(n) { return n + (n === 1 ? ' game' : ' games'); }
  var FOLD_SIGN = '<svg viewBox="0 0 24 24"><path d="M3 7a2 2 0 0 1 2-2h4.3l2 2.3H19a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>';

  function showFolders(extra) {
    view.innerHTML = (query || onlyModified ? '' :
      '<div class="pane" id="fpane"><div>' +
        '<div class="tools-row"><div class="seg" id="fspace" role="group" aria-label="Which row"><button type="button" data-s="game">Games</button><button type="button" data-s="media">Media</button></div>' +
        '<span class="dim" id="fsum"></span><span class="sp"></span>' +
        '<button type="button" id="flook">How folders look</button>' +
        '<button type="button" class="ico" id="frefresh" title="Ask the PS5 for its games again" aria-label="Ask the PS5 for its games again">' + IC.again + '</button></div>' +
        '<div class="folders" id="ffolders"></div>' +
        '<div class="wall-head"><h3>In the row</h3><p class="tip">Pick games, then the folder they go into' + (TOUCH ? '.' : ', or drag them onto it.') + '</p>' +
        '<label class="find">' + IC.find + '<input id="fsearch" type="search" placeholder="Find a game" autocomplete="off"></label></div>' +
        '<div id="fgames"></div>' +
      '</div><div class="side" id="fside"></div></div>') + '<div id="fset" style="margin-top:44px;scroll-margin-top:96px"></div>';
    /* how folders look: for all of them, then the fields of theme.js */
    var set = document.getElementById('fset');
    if (!query && !onlyModified) {
      set.innerHTML = '<div class="wall-head"><h3>How folders look</h3><span class="sp"></span><button type="button" class="ui-chip" title="Only the settings that are not as the PS5 has them">Changed only</button></div>';
      set.querySelector('button').onclick = function () { onlyModified = true; renderTabs(); };
      set.firstChild.appendChild(advEl);
      set.style.maxWidth = '900px';
      var fv = document.createElement('section');
      fv.className = 'section';
      fv.innerHTML = '<h2><span>All folders</span></h2><div class="line"><span>Colour</span><span class="a row"></span></div><div class="line"><span>Opacity</span><span class="b row"></span></div>' +
        '<div class="line"><span>Icons</span><span class="row"><button type="button" id="fremake">Make them again</button></span></div>';
      fv.querySelector('.a').appendChild(uiColourHybrid({
        id: 'fcolor', value: /^#[0-9a-f]{6}$/i.test(foldField('foldersColor')) ? foldField('foldersColor') : '#24345a', compact: true,
        title: 'Behind the games of every folder that has no colour of its own',
        onChange: function (out) { if (out) { setField('foldersColor', jsString(out)); foldSave(foldParse(foldValue())); } }
      }));
      var fav = document.createElement('span');
      fav.className = 'ui-alpha-val';
      var fa = uiSlider({
        id: 'falpha', min: 0, max: 1, step: 0.05, value: foldAlphaDef(), ariaLabel: 'Opacity of the folders that have none of their own',
        onInput: function (v) { fav.textContent = Math.round(v * 100) + '%'; },
        onChange: function (v) { setField('foldersAlpha', String(parseFloat(v))); foldSave(foldParse(foldValue())); }
      });
      fav.textContent = Math.round(Number(fa.value) * 100) + '%';
      fv.querySelector('.b').appendChild(fa); fv.querySelector('.b').appendChild(fav);
      set.appendChild(fv);
      document.getElementById('fremake').onclick = function () { foldSave(foldParse(foldValue())); };
    }
    var own = /^(folders|foldersIcon|foldersPosition|foldersColor|foldersAlpha)$/;
    showSections((extra || []).map(function (g) {
      return { name: g.name, cls: g.cls, fields: g.fields.filter(function (f) { return !own.test(f.key); }) };
    }).filter(function (g) { return g.fields.length; }), query, set);
    if (query || onlyModified) return;

    document.getElementById('flook').onclick = function () { set.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
    document.getElementById('frefresh').onclick = function () { picForget('/icon?p='); foldGames = null; loadFoldGames(); };
    document.querySelectorAll('#fspace button').forEach(function (b) {
      b.onclick = function () { foldSpace = b.dataset.s; foldPage = 0; foldSel = []; foldClose(); drawFolders(); };
    });
    var fs = document.getElementById('fsearch');
    fs.value = foldQuery;
    fs.oninput = function () { foldQuery = fs.value; foldPage = 0; drawFolders(); };
    document.getElementById('fpane').onclick = function (ev) { if (ev.target === this) foldClose(); };
    if (foldValue() === null) {
      document.getElementById('ffolders').innerHTML = '<p class="tip">This theme is from a version of Folio without folders.</p>';
      return;
    }
    loadFoldGames();
  }
  function loadFoldGames() {
    drawFolders();
    if (foldGames) return;
    /* the folders' own icons and the mosaics (cache) */
    Promise.all([request('GET', '/backgrounds?kind=folders'), request('GET', '/backgrounds?kind=mosaics')]).then(function (two) {
      try { foldBgs = JSON.parse(two[0]).concat(JSON.parse(two[1])).filter(function (n) { return /\.png$/i.test(n); }); } catch (e) { foldBgs = []; }
      drawFolders();
    }).catch(function () {});
    fetchGames().then(drawFolders, function (e) { drawFolders(); fail(e); });
  }

  /* a folder as the PS5 draws it: its first three games and "+2", or the
     folder sign in the first square that is free */
  function foldPic(f, cls) {
    var m = document.createElement('span');
    m.className = 'mosaic' + (cls ? ' ' + cls : '');
    if (!foldIsAuto(f)) {
      m.className += ' own';
      var first = f.icon ? null : foldGame(f.ids[0]);
      if (first && first.icon) m.appendChild(picEl(iconUrl(first), first.name));
      else if (foldUps[f.icon]) m.innerHTML = '<img alt="" src="' + foldUps[f.icon] + '">';
      else m.innerHTML = '<span class="pic" style="position:absolute;inset:0"><span class="noimg"></span></span>';
      var no = m.querySelector('.noimg');
      if (no) no.textContent = f.icon ? 'Your picture' : 'First game';
      return m;
    }
    m.style.setProperty('--fc', f.color || foldField('foldersColor') || '#24345a');
    m.style.setProperty('--fa', foldAlpha(f));
    var n = Math.min(f.ids.length, 3);
    for (var k = 0; k < 4; k++) {
      if (k < n) { var g = foldGame(f.ids[k]); m.appendChild(picEl(iconUrl(g), g.name || g.id)); }
      else m.insertAdjacentHTML('beforeend', '<span class="n">' + (k === 3 && f.ids.length > 3 ? '+' + (f.ids.length - 3) : k === n ? FOLD_SIGN : '') + '</span>');
    }
    return m;
  }
  /* to = folder number, -1 = back to the row; before = id to insert before */
  function foldPut(ids, to, before) {
    var list = foldParse(foldValue());
    list.forEach(function (f) { f.ids = f.ids.filter(function (x) { return ids.indexOf(x) < 0; }); });
    if (to >= 0 && list[to]) {
      var at = before ? list[to].ids.indexOf(before) : -1;
      if (at < 0) at = list[to].ids.length;
      list[to].ids.splice.apply(list[to].ids, [at, 0].concat(ids));
    }
    foldSel = [];
    foldSave(list);
  }
  function foldNew(ids) {
    var list = foldParse(foldValue()), n = list.length + 1;
    while (list.some(function (f) { return f.name === 'Folder ' + n; })) n++;
    list.forEach(function (f) { f.ids = f.ids.filter(function (x) { return ids.indexOf(x) < 0; }); });
    list.push({ name: 'Folder ' + n, icon: 'auto', pos: 1, space: foldSpace, color: '', alpha: null, ids: ids.slice() });
    foldSel = [];
    foldAdding = !ids.length;
    foldSave(list);
    foldShow(list.length - 1, true);
  }
  function foldDrop(el, to, before) {
    el.ondragover = function (ev) { ev.preventDefault(); ev.stopPropagation(); el.classList.add('over'); };
    el.ondragleave = function () { el.classList.remove('over'); };
    el.ondrop = function (ev) {
      ev.preventDefault(); ev.stopPropagation(); el.classList.remove('over');
      var id = ev.dataTransfer.getData('text/plain');
      if (!id || id === before) return;
      foldPut(foldSel.indexOf(id) >= 0 ? foldSel : [id], to, before);
    };
  }
  function foldDrag(el, id) {
    el.draggable = true;
    el.ondragstart = function (ev) { ev.dataTransfer.setData('text/plain', id); ev.dataTransfer.effectAllowed = 'move'; };
  }
  function foldShow(i, name) {
    foldOpen = i; foldFresh = !foldOff; foldFind = '';
    if (!foldOff) foldOff = uiOnTop(foldClose);
    drawFolders();
    foldFresh = false;
    var s = document.querySelector('#fside .side-body');
    if (s) s.scrollTop = 0;
    if (name) { var n = document.querySelector('#fside .name-in'); if (n) { n.focus({ preventScroll: true }); n.select(); } }
  }
  function foldClose() {
    foldOpen = -1; foldAdding = false;
    if (foldOff) { var off = foldOff; foldOff = null; off(); }
    drawFolders();
  }

  /* how many games are in folders: on the page and on the Folders button */
  function foldCount() {
    if (!foldGames) return;
    var keep = foldSpace;
    foldSpace = 'game';
    var all = rowGames(), inside = {}, n = 0, fs = foldParse(foldValue());
    foldSpace = keep;
    fs.forEach(function (f) { f.ids.forEach(function (id) { inside[id] = true; }); });
    all.forEach(function (g) { if (inside[g.id]) n++; });
    var b = tabsEl.querySelector('button[data-tab="folders"]');
    if (b) b.title = n + ' of ' + gameN(all.length) + ' in folders';
  }
  function drawFolders() {
    var gEl = document.getElementById('fgames'), fEl = document.getElementById('ffolders'), pane = document.getElementById('fpane');
    if (!gEl || !fEl) return;
    var list = foldParse(foldValue()), inside = {};
    list.forEach(function (f) { f.ids.forEach(function (id) { inside[id] = f.name; }); });
    if (foldOpen >= 0 && (!list[foldOpen] || list[foldOpen].space !== foldSpace)) { foldOpen = -1; if (foldOff) { foldOff(); foldOff = null; } }
    document.querySelectorAll('#fspace button').forEach(function (b) { b.classList.toggle('on', b.dataset.s === foldSpace); });
    var games = rowGames(), nIn = games.filter(function (g) { return inside[g.id]; }).length, mine = list.filter(function (f) { return f.space === foldSpace; });
    document.getElementById('fsum').textContent = foldGames ? nIn + ' of ' + gameN(games.length) + ' in ' + mine.length + (mine.length === 1 ? ' folder' : ' folders') : '';

    fEl.innerHTML = '';
    list.forEach(function (f, i) {
      if (f.space !== foldSpace) return;
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'folder' + (foldOpen === i ? ' on' : '');
      b.appendChild(foldPic(f));
      b.insertAdjacentHTML('beforeend', '<b></b><small></small>');
      b.querySelector('b').textContent = f.name;
      b.querySelector('small').textContent = gameN(f.ids.length);
      b.onclick = function () { if (foldSel.length) foldPut(foldSel, i); else if (foldOpen === i) foldClose(); else foldShow(i); };
      foldDrop(b, i);
      fEl.appendChild(b);
    });
    var nw = document.createElement('button');
    nw.type = 'button'; nw.id = 'fnew';
    nw.className = 'folder new';
    nw.innerHTML = '<span class="mosaic">' + IC.plus + '</span><b>New folder</b>' + (mine.length ? '' : '<small>Put games together</small>');
    nw.onclick = function () { foldNew(foldSel); };
    fEl.appendChild(nw);

    /* the games that are left in the row */
    var grid = document.createElement('div'), q = foldQuery.trim().toLowerCase();
    var free = games.filter(function (g) { return !inside[g.id] && (!q || (g.name + ' ' + g.id).toLowerCase().indexOf(q) >= 0); });
    grid.className = 'games';
    gEl.innerHTML = '';
    if (!foldGames) { wallWait(gEl, gamesBad, loadFoldGames); foldBar(list); return; }
    gEl.className = '';
    var say = !foldGames.length ? 'No games yet. Open the Home on the PS5 once, then ask again with the round arrow.'
      : !free.length ? (q ? 'No game in the row matches “' + foldQuery.trim() + '”.' : 'Every game is in a folder.') : '';
    if (say) { var p = document.createElement('p'); p.className = 'tip'; p.textContent = say; gEl.appendChild(p); }
    var pages = Math.max(1, Math.ceil(free.length / FOLD_PAGE));
    if (foldPage >= pages) foldPage = pages - 1;
    free.slice(foldPage * FOLD_PAGE, (foldPage + 1) * FOLD_PAGE).forEach(function (g) {
      var t = document.createElement('button'), on = foldSel.indexOf(g.id) >= 0;
      t.type = 'button';
      t.className = 'tile' + (on ? ' sel' : '');
      t.title = g.name + ' (' + g.id + ')';
      t.setAttribute('aria-pressed', on ? 'true' : 'false');
      t.appendChild(picEl(iconUrl(g), g.id));
      t.insertAdjacentHTML('beforeend', '<b></b>');
      t.querySelector('b').textContent = g.name || g.id;
      foldDrag(t, g.id);
      t.onclick = function () {
        var at = foldSel.indexOf(g.id);
        if (at < 0) foldSel.push(g.id); else foldSel.splice(at, 1);
        t.classList.toggle('sel', at < 0); t.setAttribute('aria-pressed', at < 0 ? 'true' : 'false');
        foldBar(list);
      };
      grid.appendChild(t);
    });
    foldDrop(grid, -1);
    gEl.appendChild(grid);
    if (pages > 1) gEl.appendChild(pagerEl(foldPage, pages, function (to) { foldPage = to; drawFolders(); document.getElementById('fsearch').scrollIntoView({ block: 'center' }); }));
    foldBar(list);

    pane.classList.toggle('open', foldOpen >= 0);
    pane.classList.toggle('fresh', foldFresh);
    foldSide(list);
    foldCount();
  }
  function pagerEl(at, pages, go) {
    var p = document.createElement('div');
    p.className = 'pager';
    p.innerHTML = '<button type="button" class="ico" aria-label="Previous page">' + IC.left + '</button><span></span><button type="button" class="ico" aria-label="Next page">' + IC.right + '</button>';
    p.firstChild.disabled = at === 0; p.lastChild.disabled = at >= pages - 1;
    p.children[1].textContent = (at + 1) + ' of ' + pages;
    p.firstChild.onclick = function () { go(at - 1); };
    p.lastChild.onclick = function () { go(at + 1); };
    return p;
  }
  /* games are picked: where to */
  function foldBar(list) {
    var old = document.getElementById('putbar');
    if (old) old.remove();
    if (!foldSel.length || !document.getElementById('fgames')) return;
    var bar = document.createElement('div');
    bar.className = 'putbar'; bar.id = 'putbar';
    if (old) bar.style.animation = 'none';
    bar.innerHTML = '<b></b><div class="to"></div><button type="button" class="ico small" title="Pick none" aria-label="Pick none">' + IC.close + '</button>';
    bar.firstChild.textContent = 'Put ' + (foldSel.length === 1 ? 'it' : gameN(foldSel.length)) + ' in';
    var to = bar.children[1];
    var chip = function (icon, text, go) {
      var b = document.createElement('button');
      b.type = 'button';
      b.innerHTML = icon + '<span></span>';
      b.querySelector('span').textContent = text;
      b.onclick = go;
      to.appendChild(b);
    };
    list.forEach(function (f, i) { if (f.space === foldSpace) chip(IC.folder, f.name, function () { foldPut(foldSel, i); }); });
    chip(IC.plus, 'New folder', function () { foldNew(foldSel); });
    bar.lastChild.onclick = function () { foldSel = []; drawFolders(); };
    document.body.insertBefore(bar, statusEl);
  }

  /* ---- the open folder ---- */
  function foldSide(list) {
    var side = document.getElementById('fside'), i = foldOpen, f = list[i];
    if (!f) { side.innerHTML = ''; return; }
    var was = side.querySelector('.side-body'), top = was ? was.scrollTop : 0;
    side.innerHTML = '<div class="side-head"><div><h3></h3><small></small></div><button type="button" class="ico" title="Close" aria-label="Close">' + IC.close + '</button></div>' +
      '<div class="side-body"><input class="name-in" type="text" maxlength="40" aria-label="Name of the folder">' +
      '<h4>Games <small>' + (f.ids.length > 1 ? (TOUCH ? 'touch one to move it' : 'drag them into order') : '') + '</small></h4><div class="inside"></div>' +
      '<div class="row"><button type="button" class="fadd"></button></div><div class="fpick"></div>' +
      '<h4>Look</h4>' +
      '<div class="line"><span>Icon</span><span class="row ic"></span></div>' +
      '<div class="line"><span>Colour</span><span class="row co"></span></div>' +
      '<div class="line"><span>Opacity</span><span class="row op"></span></div>' +
      '<div class="line"><span>Place in the row</span><span class="row"><span class="dim">0 is the first</span><input class="pos" type="number" min="0" max="99" inputmode="numeric" aria-label="Place in the row, 0 is the first"></span></div>' +
      '<div class="row" style="margin-top:22px"><button type="button" class="danger fdel">Delete folder</button></div>' +
      '<input class="ff" type="file" accept=".png,image/png" hidden></div>';
    var $ = function (c) { return side.querySelector(c); };
    var pic = document.createElement('span');
    pic.className = 'ficon';
    pic.appendChild(foldPic(f));
    $('.side-head').insertBefore(pic, $('.side-head').firstChild);
    $('h3').textContent = f.name;
    $('.side-head small').textContent = gameN(f.ids.length);
    $('.ico').onclick = foldClose;
    var change = function (fn) { var l = foldParse(foldValue()); if (l[i]) { fn(l[i], l); foldSave(l); } };
    /* the colour and the opacity are part of the mosaic: a folder with another icon goes back to it */
    var look = function (k, v) { change(function (x) { x[k] = v; if (!foldIsAuto(x)) x.icon = 'auto'; }); };
    var name = $('.name-in');
    name.value = f.name;
    name.onchange = function () { change(function (x) { x.name = name.value; }); };
    name.onkeydown = function (ev) { if (ev.key === 'Enter') name.blur(); };

    var inside = $('.inside');
    if (!f.ids.length) inside.innerHTML = '<p class="tip" style="grid-column:1/-1">Nothing in it yet. An empty folder is not shown on the PS5.</p>';
    f.ids.forEach(function (id, at) {
      var g = foldGame(id), d = document.createElement('div');
      d.className = 'fold-game';
      d.title = (g.name || id) + ' (' + id + ')';
      d.appendChild(picEl(iconUrl(g), id));
      d.insertAdjacentHTML('beforeend', '<b></b><button type="button" class="x" title="Take it out of the folder" aria-label="Take it out of the folder">' + IC.close + '</button>' +
        (at ? '<button type="button" class="l" title="Earlier" aria-label="Earlier">' + IC.left + '</button>' : '') +
        (at < f.ids.length - 1 ? '<button type="button" class="r" title="Later" aria-label="Later">' + IC.right + '</button>' : ''));
      d.querySelector('b').textContent = g.name || id;
      d.querySelector('.x').onclick = function () { foldPut([id], -1); };
      [['.l', -1], ['.r', 1]].forEach(function (m) {
        var b = d.querySelector(m[0]);
        if (b) b.onclick = function () { change(function (x) { var t = x.ids[at]; x.ids[at] = x.ids[at + m[1]]; x.ids[at + m[1]] = t; }); };
      });
      d.onclick = function (ev) { if (!ev.target.closest('button')) { foldTouched = foldTouched === id ? '' : id; inside.querySelectorAll('.fold-game').forEach(function (x) { x.classList.toggle('on', x === d && foldTouched === id); }); } };
      if (foldTouched === id) d.classList.add('on');
      foldDrag(d, id);
      foldDrop(d, i, id);
      inside.appendChild(d);
    });
    foldDrop(inside, i);

    /* every game of the row to pick from, the ones of other folders too */
    var add = $('.fadd'), box = $('.fpick');
    add.innerHTML = foldAdding ? 'Done adding' : IC.plus + 'Add games';
    add.onclick = function () { foldAdding = !foldAdding; foldFind = ''; drawFolders(); };
    if (foldAdding) {
      var inp = document.createElement('input'), grid = document.createElement('div'), of = {};
      inp.type = 'search'; inp.placeholder = 'Find a game'; inp.value = foldFind; inp.style.cssText = 'width:100%;margin-top:12px;border-radius:99px';
      grid.className = 'pickgrid';
      list.forEach(function (x, n) { x.ids.forEach(function (id) { of[id] = n; }); });
      var fill = function () {
        var q = foldFind.trim().toLowerCase();
        grid.innerHTML = '';
        rowGames().filter(function (g) { return !q || (g.name + ' ' + g.id).toLowerCase().indexOf(q) >= 0; }).forEach(function (g) {
          var t = document.createElement('button'), on = of[g.id] === i;
          t.type = 'button';
          t.className = 'tile' + (on ? ' sel' : '');
          t.title = g.name + (of[g.id] >= 0 && !on ? ' (now in ' + list[of[g.id]].name + ')' : '');
          t.setAttribute('aria-pressed', on ? 'true' : 'false');
          t.appendChild(picEl(iconUrl(g), g.id));
          t.insertAdjacentHTML('beforeend', '<b></b>');
          t.querySelector('b').textContent = g.name || g.id;
          t.onclick = function () { foldPut([g.id], on ? -1 : i); };
          grid.appendChild(t);
        });
        if (!grid.firstChild) grid.innerHTML = '<p class="tip" style="grid-column:1/-1">No game by that name.</p>';
      };
      inp.oninput = function () { foldFind = inp.value; fill(); };
      fill();
      box.appendChild(inp); box.appendChild(grid);
    }

    var ownIcons = foldBgs.filter(function (n) { return !/^(folio|zt)_folder_/.test(n); });
    var opts = [['auto', 'Its games (mosaic)'], ['', 'Its first game']].concat(ownIcons.map(function (n) { return [n, n]; }));
    if (f.icon && !foldIsAuto(f) && ownIcons.indexOf(f.icon) < 0) opts.push([f.icon, f.icon]);
    $('.ic').appendChild(uiSelect({
      options: opts, value: foldIsAuto(f) ? 'auto' : f.icon, compact: true, ariaLabel: 'Folder icon',
      onChange: function (val) { change(function (x) { x.icon = val; }); }
    }));
    var up = document.createElement('button'), ff = $('.ff');
    up.type = 'button'; up.textContent = 'Upload'; up.title = 'A square .png of yours as its icon';
    up.onclick = function () { ff.click(); };
    $('.ic').appendChild(up);
    ff.onchange = function () {
      var file = ff.files && ff.files[0];
      if (!file) return;
      var nm = 'folio_up_' + foldHash(file.name + file.size) + '.png';
      /* the folder's own picture goes to /data/Folio/folders */
      upPost('/background?kind=folders&name=' + encodeURIComponent(nm), file).then(function (r) {
        if (!r.ok) throw new Error('The PS5 did not take the picture (' + r.status + ').');
        if (foldBgs.indexOf(nm) < 0) foldBgs.push(nm);
        foldUps[nm] = URL.createObjectURL(file);
        change(function (x) { x.icon = nm; });
      }).catch(fail);
    };
    $('.co').appendChild(uiColourHybrid({
      value: f.color || foldField('foldersColor') || '#24345a', compact: true, title: 'Behind its games',
      onChange: function (out) { if (out) look('color', out); }
    }));
    var av = document.createElement('span');
    av.className = 'ui-alpha-val';
    var fa = uiSlider({
      min: 0, max: 1, step: 0.05, value: foldAlpha(f), ariaLabel: 'Folder opacity',
      onInput: function (v) { av.textContent = Math.round(v * 100) + '%'; },
      onChange: function (v) { look('alpha', parseFloat(v)); }
    });
    av.textContent = Math.round(Number(fa.value) * 100) + '%';
    $('.op').appendChild(fa); $('.op').appendChild(av);
    var pos = $('.pos');
    pos.value = f.pos != null ? f.pos : '';
    pos.placeholder = foldField('foldersPosition') || '1';
    pos.onchange = function () { var v = parseInt(pos.value, 10); change(function (x) { x.pos = isNaN(v) ? null : Math.max(0, v); }); };
    $('.fdel').onclick = function () {
      var go = function () { var l = foldParse(foldValue()); l.splice(i, 1); foldClose(); foldSave(l); };
      if (!f.ids.length) return go();
      uiBox({ title: 'Delete ' + f.name + '?', message: 'Its ' + gameN(f.ids.length) + ' go back to the row. Nothing is deleted from the PS5.', ok: 'Delete folder', danger: true }).then(function (ok) { if (ok) go(); });
    };
    $('.side-body').scrollTop = top;
  }
