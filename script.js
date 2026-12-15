(function () {
  var KEY = "snippets-v1",
    FKEY = "folders-v1";
  var snippets = [],
    folders = [];
  var activeTag = "",
    activeFolder = "",
    editingId = null,
    pendingDelete = null;
  var renamingFolder = null,
    pendingFolderDelete = null;
  // activeFolder: '' = All, '__none' = Unfiled, otherwise a folder id
  var $ = function (id) {
    return document.getElementById(id);
  };

  function loadKey(k) {
    try {
      var raw = localStorage.getItem(k);
      if (raw) {
        var d = JSON.parse(raw);
        if (Array.isArray(d)) return d;
      }
    } catch (e) {}
    return null;
  }
  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(snippets));
      localStorage.setItem(FKEY, JSON.stringify(folders));
    } catch (e) {}
  }
  function uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  folders = loadKey(FKEY) || [];
  snippets = loadKey(KEY);
  if (!snippets) {
    var fJs = { id: uid(), name: "JavaScript" },
      fGit = { id: uid(), name: "Git" };
    folders = [fJs, fGit];
    snippets = [
      {
        id: uid(),
        title: "Debounce",
        lang: "javascript",
        tags: ["utility"],
        fav: true,
        folder: fJs.id,
        notes:
          "Use on search inputs so an API call does not fire on every keystroke.",
        code: "function debounce(fn, ms = 300) {\n  let t;\n  return (...args) => {\n    clearTimeout(t);\n    t = setTimeout(() => fn(...args), ms);\n  };\n}",
      },
      {
        id: uid(),
        title: "Center with flexbox",
        lang: "css",
        tags: ["layout"],
        fav: false,
        folder: "",
        code: ".center {\n  display: flex;\n  align-items: center;\n  justify-content: center;\n}",
      },
      {
        id: uid(),
        title: "Undo last commit (keep changes)",
        lang: "git",
        tags: ["git"],
        fav: false,
        folder: fGit.id,
        code: "git reset --soft HEAD~1",
      },
      {
        id: uid(),
        title: "New branch from main",
        lang: "git",
        tags: ["git"],
        fav: false,
        folder: fGit.id,
        notes: "Has placeholders: click Copy and fill in the values.",
        code: "git checkout main && git pull\ngit checkout -b {{branch}}",
      },
    ];
    save();
  }

  function folderById(id) {
    return folders.filter(function (f) {
      return f.id === id;
    })[0];
  }
  function toast(msg) {
    var t = $("toast");
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(toast._t);
    toast._t = setTimeout(function () {
      t.classList.remove("show");
    }, 1500);
  }
  function copyText(text) {
    function fallback() {
      var ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      var ok = false;
      try {
        ok = document.execCommand("copy");
      } catch (e) {}
      document.body.removeChild(ta);
      toast(ok ? "Copied ✓" : "Copy failed — select and copy manually");
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () {
        toast("Copied ✓");
      }, fallback);
    } else fallback();
  }
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  // ---------- Folders ----------
  function moveSnippet(id, folderId) {
    var s = snippets.filter(function (x) {
      return x.id === id;
    })[0];
    if (!s) return;
    s.folder = folderId;
    s.updated = Date.now();
    save();
    render();
    toast("Moved to " + (folderId ? folderById(folderId).name : "Unfiled"));
  }

  function addFolder(name) {
    name = name.trim();
    if (!name) return;
    if (
      folders.some(function (f) {
        return f.name.toLowerCase() === name.toLowerCase();
      })
    ) {
      toast("Folder already exists");
      return;
    }
    var f = { id: uid(), name: name };
    folders.push(f);
    activeFolder = f.id;
    activeTag = "";
    save();
    render();
  }

  function renderSidebar() {
    var box = $("folderList");
    box.innerHTML = "";

    function row(id, label, count, real) {
      var r = el("div", "frow" + (activeFolder === id ? " on" : ""));
      if (renamingFolder === id) {
        var inp = el("input");
        inp.value = label;
        inp.maxLength = 40;
        inp.onkeydown = function (e) {
          if (e.key === "Enter") {
            var v = inp.value.trim();
            if (v) {
              folderById(id).name = v;
              save();
            }
            renamingFolder = null;
            render();
          } else if (e.key === "Escape") {
            renamingFolder = null;
            render();
          }
        };
        inp.onblur = function () {
          if (renamingFolder === id) {
            renamingFolder = null;
            render();
          }
        };
        r.appendChild(inp);
        setTimeout(function () {
          inp.focus();
          inp.select();
        }, 0);
        return r;
      }
      var b = el("button", "fname", (real ? "📁 " : "") + label);
      b.onclick = function () {
        activeFolder = id;
        activeTag = "";
        render();
      };
      r.appendChild(b);
      r.appendChild(el("span", "fcount", String(count)));
      if (real) {
        var ed = el("button", "ficon", "✎");
        ed.title = "Rename";
        ed.onclick = function () {
          renamingFolder = id;
          render();
        };
        var del = el(
          "button",
          "ficon danger",
          pendingFolderDelete === id ? "Sure?" : "✕",
        );
        del.title = "Delete folder";
        del.onclick = function () {
          if (pendingFolderDelete === id) {
            snippets.forEach(function (s) {
              if (s.folder === id) s.folder = "";
            });
            folders = folders.filter(function (f) {
              return f.id !== id;
            });
            if (activeFolder === id) activeFolder = "";
            pendingFolderDelete = null;
            save();
            render();
            toast("Folder deleted — snippets moved to Unfiled");
          } else {
            pendingFolderDelete = id;
            render();
            setTimeout(function () {
              if (pendingFolderDelete === id) {
                pendingFolderDelete = null;
                render();
              }
            }, 3000);
          }
        };
        r.appendChild(ed);
        r.appendChild(del);
      }
      // drop target for dragging snippet cards
      if (id !== "") {
        r.ondragover = function (e) {
          e.preventDefault();
          r.classList.add("over");
        };
        r.ondragleave = function () {
          r.classList.remove("over");
        };
        r.ondrop = function (e) {
          e.preventDefault();
          r.classList.remove("over");
          var sid = e.dataTransfer.getData("text/plain");
          if (sid) moveSnippet(sid, id === "__none" ? "" : id);
        };
      }
      return r;
    }

    box.appendChild(row("", "All snippets", snippets.length, false));
    box.appendChild(
      row(
        "__none",
        "Unfiled",
        snippets.filter(function (s) {
          return !s.folder || !folderById(s.folder);
        }).length,
        false,
      ),
    );
    folders
      .slice()
      .sort(function (a, b) {
        return a.name.localeCompare(b.name);
      })
      .forEach(function (f) {
        box.appendChild(
          row(
            f.id,
            f.name,
            snippets.filter(function (s) {
              return s.folder === f.id;
            }).length,
            true,
          ),
        );
      });
  }

  // ---------- Usage tracking + sorting ----------
  function usesLabel(s) {
    return s.uses ? "Used " + s.uses + "×" : "";
  }
  function bumpUse(s) {
    s.uses = (s.uses || 0) + 1;
    s.lastUsed = Date.now();
    save();
    // update the counter in place so cards don't jump around while you copy
    document
      .querySelectorAll('[data-uses="' + s.id + '"]')
      .forEach(function (n) {
        n.textContent = usesLabel(s);
      });
  }
  function sorter(a, b) {
    var mode = $("sortBy").value;
    if (mode === "used")
      return (
        (b.uses || 0) - (a.uses || 0) || (b.updated || 0) - (a.updated || 0)
      );
    if (mode === "recent")
      return (
        (b.lastUsed || 0) - (a.lastUsed || 0) ||
        (b.updated || 0) - (a.updated || 0)
      );
    if (mode === "newest") return (b.updated || 0) - (a.updated || 0);
    if (mode === "az")
      return (a.title || "")
        .toLowerCase()
        .localeCompare((b.title || "").toLowerCase());
    return (
      (b.fav ? 1 : 0) - (a.fav ? 1 : 0) || (b.updated || 0) - (a.updated || 0)
    ); // favorites first
  }

  // ---------- Placeholders: {{name}} ----------
  var VKEY = "vars-v1",
    lastVars = {},
    varSnippet = null;
  try {
    lastVars = JSON.parse(localStorage.getItem(VKEY)) || {};
  } catch (e) {}
  var PH_SRC = "\\{\\{\\s*([A-Za-z_][\\w-]*)\\s*\\}\\}";

  function placeholders(code) {
    var out = [],
      m,
      re = new RegExp(PH_SRC, "g");
    while ((m = re.exec(code))) {
      if (out.indexOf(m[1]) < 0) out.push(m[1]);
    }
    return out;
  }
  function fillCode(code, vals) {
    return code.replace(new RegExp(PH_SRC, "g"), function (all, name) {
      return vals[name] ? vals[name] : all; // empty value keeps {{name}}
    });
  }
  function readVars() {
    var v = {};
    $("varFields")
      .querySelectorAll("input")
      .forEach(function (i) {
        v[i.dataset.name] = i.value;
      });
    return v;
  }
  function updatePreview() {
    $("varPreview").textContent = fillCode(varSnippet.code, readVars());
  }

  function copyWithVars(s) {
    var names = placeholders(s.code);
    if (!names.length) {
      copyText(s.code);
      bumpUse(s);
      return;
    }
    varSnippet = s;
    var box = $("varFields");
    box.innerHTML = "";
    names.forEach(function (n) {
      var wrap = el("div"),
        lab = el("label", null, n),
        inp = el("input");
      inp.dataset.name = n;
      inp.value = lastVars[n] || "";
      inp.oninput = updatePreview;
      inp.onkeydown = function (e) {
        if (e.key === "Enter") confirmVars();
      };
      wrap.appendChild(lab);
      wrap.appendChild(inp);
      box.appendChild(wrap);
    });
    updatePreview();
    $("varOv").classList.add("open");
    box.querySelector("input").focus();
  }
  function confirmVars() {
    var v = readVars();
    Object.keys(v).forEach(function (k) {
      if (v[k]) lastVars[k] = v[k];
    }); // remember last values
    try {
      localStorage.setItem(VKEY, JSON.stringify(lastVars));
    } catch (e) {}
    copyText(fillCode(varSnippet.code, v));
    bumpUse(varSnippet);
    $("varOv").classList.remove("open");
  }

  // ---------- Syntax highlighting ----------
  function highlight(code, lang) {
    lang = (lang || "").toLowerCase();
    var esc = function (s) {
      return s
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");
    };
    var KW =
      "async|await|break|case|catch|class|const|continue|def|default|do|elif|else|export|extends|false|finally|for|from|function|if|import|in|let|new|None|null|of|pass|return|static|switch|this|throw|True|try|typeof|undefined|var|while|yield|select|insert|update|delete|where|join|create|table|set|into|values|echo|fi|then|done";
    var cm = "\\/\\*[\\s\\S]*?\\*\\/|<!--[\\s\\S]*?-->";
    if (/^(python|py|bash|sh|shell|yaml|yml|ruby|git)$/.test(lang))
      cm += "|#.*";
    else if (lang === "sql") cm += "|--.*";
    else if (lang !== "css") cm += "|\\/\\/.*";
    var re = new RegExp(
      "(" +
        cm +
        ")" +
        "|(\"(?:\\\\.|[^\"\\\\\\n])*\"|'(?:\\\\.|[^'\\\\\\n])*'|`(?:\\\\.|[^`\\\\])*`)" +
        "|(\\b\\d+(?:\\.\\d+)?\\b|#[0-9a-fA-F]{3,8}\\b)" +
        "|(\\b(?:" +
        KW +
        ")\\b)" +
        "|(\\b[A-Za-z_$][\\w$]*(?=\\())",
      lang === "sql" ? "gi" : "g",
    );
    var out = "",
      last = 0,
      m;
    while ((m = re.exec(code))) {
      var cls = m[1] ? "c" : m[2] ? "s" : m[3] ? "n" : m[4] ? "k" : "f";
      out +=
        esc(code.slice(last, m.index)) +
        '<span class="t-' +
        cls +
        '">' +
        esc(m[0]) +
        "</span>";
      last = re.lastIndex;
    }
    return out + esc(code.slice(last));
  }

  // ---------- Render ----------
  function inFolder(s) {
    if (activeFolder === "") return true;
    if (activeFolder === "__none") return !s.folder || !folderById(s.folder);
    return s.folder === activeFolder;
  }

  function render() {
    renderSidebar();
    var q = $("search").value.trim().toLowerCase();
    var scoped = snippets.filter(inFolder);

    var langs = Array.from(
      new Set(
        scoped
          .map(function (s) {
            return s.lang;
          })
          .filter(Boolean),
      ),
    ).sort();
    var sel = $("langFilter");
    var cur = sel.value;
    sel.innerHTML = '<option value="">All languages</option>';
    langs.forEach(function (l) {
      var o = el("option", null, l);
      o.value = l;
      sel.appendChild(o);
    });
    sel.value = langs.indexOf(cur) >= 0 ? cur : "";
    var lf = sel.value;

    var tags = Array.from(
      new Set(
        scoped.reduce(function (a, s) {
          return a.concat(s.tags || []);
        }, []),
      ),
    ).sort();
    if (activeTag && tags.indexOf(activeTag) < 0) activeTag = "";
    var chips = $("chips");
    chips.innerHTML = "";
    if (tags.length) {
      var all = el("button", "chip" + (activeTag ? "" : " on"), "all");
      all.onclick = function () {
        activeTag = "";
        render();
      };
      chips.appendChild(all);
      tags.forEach(function (t) {
        var c = el("button", "chip" + (activeTag === t ? " on" : ""), "#" + t);
        c.onclick = function () {
          activeTag = t;
          render();
        };
        chips.appendChild(c);
      });
    }

    var list = scoped
      .filter(function (s) {
        if (lf && s.lang !== lf) return false;
        if (activeTag && (s.tags || []).indexOf(activeTag) < 0) return false;
        if (!q) return true;
        return (
          (
            s.title +
            " " +
            s.code +
            " " +
            (s.notes || "") +
            " " +
            (s.tags || []).join(" ") +
            " " +
            s.lang
          )
            .toLowerCase()
            .indexOf(q) >= 0
        );
      })
      .sort(sorter);

    var grid = $("grid");
    grid.innerHTML = "";
    if (!list.length) {
      grid.appendChild(
        el(
          "div",
          "empty",
          snippets.length
            ? "No snippets here yet."
            : "No snippets yet. Click “+ New” to add your first one.",
        ),
      );
      grid.style.display = "block";
      return;
    }
    grid.style.display = "";
    list.forEach(function (s) {
      var card = el("div", "card");
      card.draggable = true;
      card.ondragstart = function (e) {
        e.dataTransfer.setData("text/plain", s.id);
      };
      var top = el("div", "meta");
      top.appendChild(el("span", "lang", s.lang || "text"));
      var ph = placeholders(s.code);
      if (ph.length)
        top.appendChild(
          el(
            "span",
            "fchip",
            "{ } " + ph.length + (ph.length > 1 ? " vars" : " var"),
          ),
        );
      var f = folderById(s.folder);
      if (f && activeFolder === "")
        top.appendChild(el("span", "fchip", "📁 " + f.name));
      (s.tags || []).forEach(function (t) {
        top.appendChild(el("span", "tag", "#" + t));
      });
      var star = el("button", "star", s.fav ? "★" : "☆");
      star.title = "Favorite";
      star.onclick = function () {
        s.fav = !s.fav;
        save();
        render();
      };
      top.appendChild(star);
      card.appendChild(top);
      card.appendChild(el("h3", null, s.title || "Untitled"));
      var pre = el("pre"),
        codeEl = el("code");
      codeEl.innerHTML = highlight(s.code, s.lang);
      pre.appendChild(codeEl);
      card.appendChild(pre);
      if (s.notes) card.appendChild(el("p", "note", s.notes));
      var act = el("div", "actions");
      var cp = el("button", "primary", "Copy");
      cp.onclick = function () {
        copyWithVars(s);
      };
      var ed = el("button", null, "Edit");
      ed.onclick = function () {
        openEdit(s.id);
      };
      var dup = el("button", null, "Duplicate");
      dup.onclick = function () {
        duplicateSnippet(s);
      };
      var del = el(
        "button",
        "danger",
        pendingDelete === s.id ? "Sure? Click again" : "Delete",
      );
      del.onclick = function () {
        if (pendingDelete === s.id) {
          snippets = snippets.filter(function (x) {
            return x.id !== s.id;
          });
          pendingDelete = null;
          save();
          render();
          toast("Deleted");
        } else {
          pendingDelete = s.id;
          render();
          setTimeout(function () {
            if (pendingDelete === s.id) {
              pendingDelete = null;
              render();
            }
          }, 3000);
        }
      };
      act.appendChild(cp);
      act.appendChild(ed);
      act.appendChild(dup);
      act.appendChild(del);
      var cnt = el("span", "uses", usesLabel(s));
      cnt.dataset.uses = s.id;
      act.appendChild(cnt);
      card.appendChild(act);
      grid.appendChild(card);
    });
  }

  // ---------- Duplicate ----------
  function duplicateSnippet(s) {
    var copy = {
      id: uid(),
      title: (s.title || "Untitled") + " (copy)",
      lang: s.lang,
      tags: (s.tags || []).slice(),
      folder: s.folder || "",
      code: s.code,
      notes: s.notes || "",
      fav: false,
      uses: 0,
      lastUsed: 0,
      updated: Date.now(),
    };
    snippets.unshift(copy);
    save();
    render();
    openEdit(copy.id); // open it right away so you can tweak the copy
    toast("Duplicated — edit the copy");
  }

  // ---------- Editor ----------
  function openEdit(id) {
    editingId = id;
    var s = id
      ? snippets.filter(function (x) {
          return x.id === id;
        })[0]
      : null;
    $("editTitle").textContent = s ? "Edit snippet" : "New snippet";
    $("fTitle").value = s ? s.title : "";
    $("fLang").value = s ? s.lang : "";
    $("fTags").value = s ? (s.tags || []).join(", ") : "";
    $("fCode").value = s ? s.code : "";
    $("fNotes").value = s ? s.notes || "" : "";
    var fs = $("fFolder");
    fs.innerHTML = "";
    var none = el("option", null, "No folder");
    none.value = "";
    fs.appendChild(none);
    folders.forEach(function (f) {
      var o = el("option", null, f.name);
      o.value = f.id;
      fs.appendChild(o);
    });
    // new snippets go into the folder you are currently viewing
    fs.value = s
      ? s.folder || ""
      : folderById(activeFolder)
        ? activeFolder
        : "";
    $("editOv").classList.add("open");
    $("fTitle").focus();
  }
  function closeEdit() {
    $("editOv").classList.remove("open");
    editingId = null;
  }

  function saveEdit() {
    var code = $("fCode").value;
    if (!code.trim()) {
      toast("Code is empty");
      $("fCode").focus();
      return;
    }
    var tags = $("fTags")
      .value.split(",")
      .map(function (t) {
        return t.trim().replace(/^#/, "").toLowerCase();
      })
      .filter(Boolean);
    var data = {
      title: $("fTitle").value.trim() || "Untitled",
      lang: $("fLang").value.trim().toLowerCase() || "text",
      tags: Array.from(new Set(tags)),
      folder: $("fFolder").value,
      code: code,
      notes: $("fNotes").value.trim(),
      updated: Date.now(),
    };
    if (editingId) {
      var s = snippets.filter(function (x) {
        return x.id === editingId;
      })[0];
      if (s) Object.assign(s, data);
    } else {
      data.id = uid();
      data.fav = false;
      snippets.unshift(data);
    }
    save();
    closeEdit();
    render();
    toast("Saved ✓");
  }

  // ---------- Quick add from clipboard ----------
  function detectLang(text) {
    var s = text.trim();
    if (/^[\[{][\s\S]*[\]}]$/.test(s)) {
      try {
        JSON.parse(s);
        return "json";
      } catch (e) {}
    }
    if (
      /^<!doctype html|<html[\s>]|<\/(div|p|span|body|head|ul|li|a|section|h[1-6])>|<(div|span|p|ul|li|section|img|input|button|form|table)[\s>\/]/i.test(
        s,
      )
    )
      return "html";
    if (/^\s*git\s/m.test(s)) return "git";
    if (
      /^\s*(select|insert\s+into|update|delete\s+from|create\s+table|alter\s+table|with)\b[\s\S]*\b(from|into|set|table|values)\b/i.test(
        s,
      )
    )
      return "sql";
    if (
      /^\s*def \w+\(.*\):|^\s*from [\w.]+ import|^\s*print\(|^\s*elif\b|^\s*class \w+(\(.*\))?:\s*$|^\s*import \w+(\.\w+)*\s*$/m.test(
        s,
      ) &&
      !/[;{]\s*$/m.test(s)
    )
      return "python";
    if (
      /\b(const|let|var|function|console\.|require\(|module\.exports|document\.|window\.)\b|=>|^\s*import .+ from |^\s*export /m.test(
        s,
      )
    )
      return "javascript";
    if (/[^{}]*\{\s*[\w-]+\s*:[^}]*\}/.test(s)) return "css";
    if (
      /^\s*(\$ |sudo |cd |ls\b|mkdir |rm |cp |mv |curl |wget |chmod |cat |echo |export |npm |npx |yarn |pnpm |docker |pip |brew |apt)/m.test(
        s,
      )
    )
      return "bash";
    return "text";
  }
  function guessTitle(code) {
    var cut = function (t) {
      return t.length > 50 ? t.slice(0, 47) + "…" : t;
    };
    var lines = code
      .split("\n")
      .map(function (l) {
        return l.trim();
      })
      .filter(Boolean);
    if (!lines.length) return "";
    var m = lines[0].match(
      /^(?:\/\/+|#+(?=\s)|--(?=\s)|\/\*+|<!--)\s*(.+?)\s*(?:\*\/|-->)?$/,
    );
    if (m && lines.length > 1) return cut(m[1]);
    m =
      code.match(/(?:function\s+|def\s+|class\s+)([A-Za-z_$][\w$]*)/) ||
      code.match(/(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=/);
    if (m) return m[1];
    return cut(lines[0]);
  }

  function openFromClipboard(text) {
    if (!text || !text.trim()) {
      toast("Clipboard is empty");
      return;
    }
    openEdit(null);
    var lang = detectLang(text);
    $("fCode").value = text.replace(/\s+$/, "");
    $("fLang").value = lang;
    $("fTitle").value = guessTitle(text);
    toast("Pasted · detected: " + lang);
    $("fTitle").focus();
    $("fTitle").select();
  }
  $("pasteBtn").onclick = function () {
    if (document.querySelector(".overlay.open")) return;
    if (navigator.clipboard && navigator.clipboard.readText) {
      navigator.clipboard.readText().then(openFromClipboard, function () {
        toast(
          "Browser blocked clipboard access — press Ctrl+V on the page instead",
        );
      });
    } else toast("Press Ctrl+V on the page instead");
  };
  // Ctrl+V anywhere (outside inputs) creates a snippet from what you pasted
  document.addEventListener("paste", function (e) {
    var t = e.target;
    if (
      t &&
      (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable)
    )
      return;
    if (document.querySelector(".overlay.open")) return;
    var text = e.clipboardData ? e.clipboardData.getData("text") : "";
    if (!text || !text.trim()) return;
    e.preventDefault();
    openFromClipboard(text);
  });

  // ---------- Export / import ----------
  $("ioBtn").onclick = function () {
    $("ioText").value = "";
    $("ioOv").classList.add("open");
  };
  $("ioClose").onclick = function () {
    $("ioOv").classList.remove("open");
  };
  $("exportBtn").onclick = function () {
    var out = snippets.map(function (s) {
      var f = folderById(s.folder);
      return {
        title: s.title,
        lang: s.lang,
        tags: s.tags,
        fav: !!s.fav,
        folder: f ? f.name : "",
        code: s.code,
        notes: s.notes || "",
        uses: s.uses || 0,
      };
    });
    var json = JSON.stringify(
      {
        folders: folders.map(function (f) {
          return f.name;
        }),
        snippets: out,
      },
      null,
      2,
    );
    $("ioText").value = json;
    copyText(json);
  };
  $("importBtn").onclick = function () {
    try {
      var data = JSON.parse($("ioText").value);
      var arr = Array.isArray(data) ? data : data.snippets; // old exports are a plain array
      if (!Array.isArray(arr)) throw new Error("bad format");
      function folderIdByName(name) {
        name = String(name || "").trim();
        if (!name) return "";
        var f = folders.filter(function (x) {
          return x.name.toLowerCase() === name.toLowerCase();
        })[0];
        if (!f) {
          f = { id: uid(), name: name };
          folders.push(f);
        }
        return f.id;
      }
      if (data.folders && Array.isArray(data.folders))
        data.folders.forEach(folderIdByName);
      var n = 0;
      arr.forEach(function (s) {
        if (s && typeof s.code === "string") {
          snippets.push({
            id: uid(),
            title: String(s.title || "Untitled"),
            lang: String(s.lang || "text"),
            tags: Array.isArray(s.tags) ? s.tags.map(String) : [],
            fav: !!s.fav,
            folder: folderIdByName(s.folder),
            code: s.code,
            notes: String(s.notes || ""),
            uses: Number(s.uses) || 0,
            updated: Date.now(),
          });
          n++;
        }
      });
      save();
      render();
      $("ioOv").classList.remove("open");
      toast("Imported " + n + " snippet(s)");
    } catch (e) {
      toast("Invalid JSON");
    }
  };

  // ---------- Events ----------
  $("varCancel").onclick = function () {
    $("varOv").classList.remove("open");
  };
  $("varCopy").onclick = confirmVars;
  $("newBtn").onclick = function () {
    openEdit(null);
  };
  $("cancelBtn").onclick = closeEdit;
  $("saveBtn").onclick = saveEdit;
  // ---------- Quick copy palette (Ctrl+K) ----------
  var palSel = 0,
    palItems = [];

  function palFind(q) {
    q = q.trim().toLowerCase();
    return snippets
      .filter(function (s) {
        return (
          !q ||
          (
            s.title +
            " " +
            (s.tags || []).join(" ") +
            " " +
            s.lang +
            " " +
            (s.notes || "") +
            " " +
            s.code
          )
            .toLowerCase()
            .indexOf(q) >= 0
        );
      })
      .sort(function (a, b) {
        var at = (a.title || "").toLowerCase().indexOf(q) >= 0 ? 0 : 1; // title matches first
        var bt = (b.title || "").toLowerCase().indexOf(q) >= 0 ? 0 : 1;
        return (
          at - bt ||
          (b.uses || 0) - (a.uses || 0) ||
          (b.fav ? 1 : 0) - (a.fav ? 1 : 0)
        );
      })
      .slice(0, 8);
  }
  function palRender() {
    var box = $("palList");
    box.innerHTML = "";
    if (!palItems.length) {
      box.appendChild(el("div", "empty", "No match"));
      return;
    }
    palItems.forEach(function (s, i) {
      var b = el("button", "pal-item" + (i === palSel ? " sel" : ""));
      b.appendChild(el("span", "lang", s.lang || "text"));
      b.appendChild(
        el("span", "pal-title", (s.fav ? "★ " : "") + (s.title || "Untitled")),
      );
      b.appendChild(el("span", "pal-sub", (s.code || "").split("\n")[0]));
      b.onmouseenter = function () {
        palSel = i;
        palMark();
      };
      b.onclick = function () {
        palChoose(i);
      };
      box.appendChild(b);
    });
  }
  function palMark() {
    Array.prototype.forEach.call($("palList").children, function (n, i) {
      n.classList.toggle("sel", i === palSel);
    });
  }
  function palUpdate() {
    palItems = palFind($("palInput").value);
    palSel = 0;
    palRender();
  }
  function openPal() {
    $("palInput").value = "";
    palUpdate();
    $("palOv").classList.add("open");
    $("palInput").focus();
  }
  function closePal() {
    $("palOv").classList.remove("open");
  }
  function palChoose(i) {
    var s = palItems[i];
    if (!s) return;
    closePal();
    copyWithVars(s); // asks for {{placeholders}} if the snippet has any
  }
  $("palBtn").onclick = openPal;
  $("palInput").oninput = palUpdate;
  $("palInput").onkeydown = function (e) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (palItems.length) {
        palSel = (palSel + 1) % palItems.length;
        palMark();
        scrollSel();
      }
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (palItems.length) {
        palSel = (palSel - 1 + palItems.length) % palItems.length;
        palMark();
        scrollSel();
      }
    } else if (e.key === "Enter") {
      e.preventDefault();
      palChoose(palSel);
    }
  };
  function scrollSel() {
    var n = $("palList").children[palSel];
    if (n && n.scrollIntoView) n.scrollIntoView({ block: "nearest" });
  }
  $("palOv").onmousedown = function (e) {
    if (e.target === this) closePal();
  };

  // ---------- Theme toggle: Auto / Light / Dark ----------
  var THEMES = ["auto", "light", "dark"];
  var THEME_LABEL = { auto: "🌓 Auto", light: "☀️ Light", dark: "🌙 Dark" };
  var theme = "auto";
  try {
    theme = localStorage.getItem("theme-v1") || "auto";
  } catch (e) {}
  if (THEMES.indexOf(theme) < 0) theme = "auto";
  function applyTheme() {
    var root = document.documentElement;
    if (theme === "auto") root.removeAttribute("data-theme");
    else root.setAttribute("data-theme", theme);
    $("themeBtn").textContent = THEME_LABEL[theme];
  }
  $("themeBtn").onclick = function () {
    theme = THEMES[(THEMES.indexOf(theme) + 1) % THEMES.length];
    try {
      localStorage.setItem("theme-v1", theme);
    } catch (e) {}
    applyTheme();
  };
  applyTheme();

  try {
    var sv = localStorage.getItem("sort-v1");
    if (sv) $("sortBy").value = sv;
  } catch (e) {}
  $("sortBy").onchange = function () {
    try {
      localStorage.setItem("sort-v1", this.value);
    } catch (e) {}
    render();
  };
  $("search").oninput = render;
  $("langFilter").onchange = render;
  $("newFolder").onkeydown = function (e) {
    if (e.key === "Enter") {
      addFolder(this.value);
      this.value = "";
    }
  };

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") {
      closeEdit();
      $("ioOv").classList.remove("open");
      $("varOv").classList.remove("open");
      closePal();
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      openPal();
      return;
    }
    if (
      (e.ctrlKey || e.metaKey) &&
      e.key === "Enter" &&
      $("editOv").classList.contains("open")
    )
      saveEdit();
    var tag = (document.activeElement && document.activeElement.tagName) || "";
    if (e.key === "/" && !/INPUT|TEXTAREA|SELECT/.test(tag)) {
      e.preventDefault();
      $("search").focus();
    }
  });
  $("fCode").addEventListener("keydown", function (e) {
    if (e.key === "Tab") {
      e.preventDefault();
      var t = e.target,
        s = t.selectionStart;
      t.value = t.value.slice(0, s) + "  " + t.value.slice(t.selectionEnd);
      t.selectionStart = t.selectionEnd = s + 2;
    }
  });

  render();
})();
