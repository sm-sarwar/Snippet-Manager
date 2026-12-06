(function(){
  var KEY = 'snippets-v1';
  var snippets = [], activeTag = '', editingId = null, pendingDelete = null;
  var $ = function(id){ return document.getElementById(id); };

  function load(){
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) { var d = JSON.parse(raw); if (Array.isArray(d)) return d; }
    } catch(e) {}
    return null;
  }
  function save(){ try { localStorage.setItem(KEY, JSON.stringify(snippets)); } catch(e) {} }
  function uid(){ return Date.now().toString(36) + Math.random().toString(36).slice(2,7); }

  snippets = load();
  if (!snippets) {
    snippets = [
      { id: uid(), title: 'Debounce', lang: 'javascript', tags: ['utility'], fav: true, code: 'function debounce(fn, ms = 300) {\n  let t;\n  return (...args) => {\n    clearTimeout(t);\n    t = setTimeout(() => fn(...args), ms);\n  };\n}' },
      { id: uid(), title: 'Center with flexbox', lang: 'css', tags: ['layout'], fav: false, code: '.center {\n  display: flex;\n  align-items: center;\n  justify-content: center;\n}' },
      { id: uid(), title: 'Undo last commit (keep changes)', lang: 'git', tags: ['git'], fav: false, code: 'git reset --soft HEAD~1' }
    ];
    save();
  }

  function toast(msg){
    var t = $('toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toast._t); toast._t = setTimeout(function(){ t.classList.remove('show'); }, 1500);
  }

  function copyText(text){
    function fallback(){
      var ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      var ok = false;
      try { ok = document.execCommand('copy'); } catch(e) {}
      document.body.removeChild(ta);
      toast(ok ? 'Copied ✓' : 'Copy failed — select and copy manually');
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function(){ toast('Copied ✓'); }, fallback);
    } else fallback();
  }

  function el(tag, cls, text){
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  function render(){
    var q = $('search').value.trim().toLowerCase();
    var lf = $('langFilter').value;

    // language dropdown
    var langs = Array.from(new Set(snippets.map(function(s){ return s.lang; }).filter(Boolean))).sort();
    var sel = $('langFilter'); var cur = sel.value;
    sel.innerHTML = '<option value="">All languages</option>';
    langs.forEach(function(l){ var o = el('option', null, l); o.value = l; sel.appendChild(o); });
    sel.value = langs.indexOf(cur) >= 0 ? cur : '';
    lf = sel.value;

    // tag chips
    var tags = Array.from(new Set(snippets.reduce(function(a,s){ return a.concat(s.tags||[]); }, []))).sort();
    if (activeTag && tags.indexOf(activeTag) < 0) activeTag = '';
    var chips = $('chips'); chips.innerHTML = '';
    if (tags.length) {
      var all = el('button', 'chip' + (activeTag ? '' : ' on'), 'all'); all.onclick = function(){ activeTag = ''; render(); }; chips.appendChild(all);
      tags.forEach(function(t){
        var c = el('button', 'chip' + (activeTag === t ? ' on' : ''), '#' + t);
        c.onclick = function(){ activeTag = t; render(); }; chips.appendChild(c);
      });
    }

    var list = snippets.filter(function(s){
      if (lf && s.lang !== lf) return false;
      if (activeTag && (s.tags||[]).indexOf(activeTag) < 0) return false;
      if (!q) return true;
      return (s.title + ' ' + s.code + ' ' + (s.tags||[]).join(' ') + ' ' + s.lang).toLowerCase().indexOf(q) >= 0;
    }).sort(function(a,b){ return (b.fav?1:0) - (a.fav?1:0) || (b.updated||0) - (a.updated||0); });

    var grid = $('grid'); grid.innerHTML = '';
    if (!list.length) {
      grid.appendChild(el('div', 'empty', snippets.length ? 'No snippets match your search.' : 'No snippets yet. Click “+ New” to add your first one.'));
      grid.style.display = 'block'; return;
    }
    grid.style.display = '';
    list.forEach(function(s){
      var card = el('div', 'card');
      var top = el('div', 'meta');
      top.appendChild(el('span', 'lang', s.lang || 'text'));
      (s.tags||[]).forEach(function(t){ top.appendChild(el('span', 'tag', '#' + t)); });
      var star = el('button', 'star', s.fav ? '★' : '☆'); star.title = 'Favorite';
      star.onclick = function(){ s.fav = !s.fav; save(); render(); };
      top.appendChild(star);
      card.appendChild(top);
      card.appendChild(el('h3', null, s.title || 'Untitled'));
      card.appendChild(el('pre', null, s.code));
      var act = el('div', 'actions');
      var cp = el('button', 'primary', 'Copy'); cp.onclick = function(){ copyText(s.code); };
      var ed = el('button', null, 'Edit'); ed.onclick = function(){ openEdit(s.id); };
      var del = el('button', 'danger', pendingDelete === s.id ? 'Sure? Click again' : 'Delete');
      del.onclick = function(){
        if (pendingDelete === s.id) {
          snippets = snippets.filter(function(x){ return x.id !== s.id; });
          pendingDelete = null; save(); render(); toast('Deleted');
        } else {
          pendingDelete = s.id; render();
          setTimeout(function(){ if (pendingDelete === s.id) { pendingDelete = null; render(); } }, 3000);
        }
      };
      act.appendChild(cp); act.appendChild(ed); act.appendChild(del);
      card.appendChild(act);
      grid.appendChild(card);
    });
  }

  function openEdit(id){
    editingId = id;
    var s = id ? snippets.filter(function(x){ return x.id === id; })[0] : null;
    $('editTitle').textContent = s ? 'Edit snippet' : 'New snippet';
    $('fTitle').value = s ? s.title : '';
    $('fLang').value = s ? s.lang : '';
    $('fTags').value = s ? (s.tags||[]).join(', ') : '';
    $('fCode').value = s ? s.code : '';
    $('editOv').classList.add('open');
    $('fTitle').focus();
  }
  function closeEdit(){ $('editOv').classList.remove('open'); editingId = null; }

  function saveEdit(){
    var code = $('fCode').value;
    if (!code.trim()) { toast('Code is empty'); $('fCode').focus(); return; }
    var tags = $('fTags').value.split(',').map(function(t){ return t.trim().replace(/^#/, '').toLowerCase(); }).filter(Boolean);
    var data = { title: $('fTitle').value.trim() || 'Untitled', lang: $('fLang').value.trim().toLowerCase() || 'text', tags: Array.from(new Set(tags)), code: code, updated: Date.now() };
    if (editingId) {
      var s = snippets.filter(function(x){ return x.id === editingId; })[0];
      if (s) Object.assign(s, data);
    } else {
      data.id = uid(); data.fav = false; snippets.unshift(data);
    }
    save(); closeEdit(); render(); toast('Saved ✓');
  }

  // Export / import
  $('ioBtn').onclick = function(){ $('ioText').value = ''; $('ioOv').classList.add('open'); };
  $('ioClose').onclick = function(){ $('ioOv').classList.remove('open'); };
  $('exportBtn').onclick = function(){
    var json = JSON.stringify(snippets, null, 2);
    $('ioText').value = json; copyText(json);
  };
  $('importBtn').onclick = function(){
    try {
      var arr = JSON.parse($('ioText').value);
      if (!Array.isArray(arr)) throw new Error('not array');
      var n = 0;
      arr.forEach(function(s){
        if (s && typeof s.code === 'string') {
          snippets.push({ id: uid(), title: String(s.title || 'Untitled'), lang: String(s.lang || 'text'), tags: Array.isArray(s.tags) ? s.tags.map(String) : [], fav: !!s.fav, code: s.code, updated: Date.now() });
          n++;
        }
      });
      save(); render(); $('ioOv').classList.remove('open'); toast('Imported ' + n + ' snippet(s)');
    } catch(e) { toast('Invalid JSON'); }
  };

  $('newBtn').onclick = function(){ openEdit(null); };
  $('cancelBtn').onclick = closeEdit;
  $('saveBtn').onclick = saveEdit;
  $('search').oninput = render;
  $('langFilter').onchange = render;

  document.addEventListener('keydown', function(e){
    if (e.key === 'Escape') { closeEdit(); $('ioOv').classList.remove('open'); }
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && $('editOv').classList.contains('open')) saveEdit();
    var tag = (document.activeElement && document.activeElement.tagName) || '';
    if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(tag)) { e.preventDefault(); $('search').focus(); }
  });
  // Tab key inserts two spaces in the code box
  $('fCode').addEventListener('keydown', function(e){
    if (e.key === 'Tab') {
      e.preventDefault();
      var t = e.target, s = t.selectionStart;
      t.value = t.value.slice(0, s) + '  ' + t.value.slice(t.selectionEnd);
      t.selectionStart = t.selectionEnd = s + 2;
    }
  });

  render();
})();