(function () {
  var UKEY = "unlocked-v1";
  var $ = function (id) {
    return document.getElementById(id);
  };
  var unlocked = false;
  try {
    unlocked = localStorage.getItem(UKEY) === "1";
  } catch (e) {}

  function inApp() {
    return document.body.classList.contains("in-app");
  }
  function enterApp() {
    document.body.classList.add("in-app");
    window.scrollTo(0, 0);
  }
  function goHome() {
    document.body.classList.remove("in-app");
    syncButton();
    window.scrollTo(0, 0);
  }

  // Block app shortcuts (Ctrl+K, "/", paste) while on the home page.
  // Capture phase runs before script.js's listeners.
  ["keydown", "paste"].forEach(function (type) {
    document.addEventListener(
      type,
      function (e) {
        if (inApp()) return;
        if (type === "keydown" && e.key === "Escape") return;
        var t = e.target;
        // let the puzzle input work normally
        if (t && t.id === "pzAns") return;
        e.stopImmediatePropagation();
        if (type === "paste") e.preventDefault();
      },
      true,
    );
  });

  // ---------- typing animation in the code card ----------
  var demo =
    "// all your code, one place\n" +
    "const vault = new Snippets();\n\n" +
    "vault.save('debounce');\n" +
    "vault.copy('{{name}}');\n" +
    "// Ctrl+K -> instant copy";
  var typed = $("typed"),
    ti = 0;
  function type() {
    if (!typed) return;
    typed.textContent = demo.slice(0, ti);
    ti++;
    if (ti <= demo.length) setTimeout(type, 38);
  }
  type();

  // ---------- locked button + vague hints ----------
  var hints = [
    "Locked. There is a way in, but it is not on a button.",
    "Not everything on this page is just decoration.",
    "Look at the code window. Some dots do more than they seem.",
  ];
  var hi = 0;
  function syncButton() {
    var b = $("enterBtn");
    if (unlocked) {
      b.textContent = "Open Snippets";
      b.classList.remove("locked");
      $("hintline").textContent = "Puzzle solved. Welcome back.";
    } else {
      b.textContent = "🔒 Get Started";
      b.classList.add("locked");
    }
  }
  $("enterBtn").onclick = function () {
    var b = this;
    if (unlocked) return enterApp();
    b.classList.remove("shake");
    void b.offsetWidth;
    b.classList.add("shake");
    $("hintline").textContent = hints[Math.min(hi, hints.length - 1)];
    hi++;
  };
  $("homeBtn").onclick = goHome;
  syncButton();

  // ---------- random question generators ----------
  function rnd(a, b) {
    return a + Math.floor(Math.random() * (b - a + 1));
  }
  function pick(arr) {
    return arr[rnd(0, arr.length - 1)];
  }
  function uniqueInts(n, lo, hi) {
    var out = [];
    while (out.length < n) {
      var v = rnd(lo, hi);
      if (out.indexOf(v) < 0) out.push(v);
    }
    return out;
  }
  var WORDS = [
    "debounce",
    "snippet",
    "browser",
    "console",
    "function",
    "object",
    "string",
    "vault",
    "cursor",
    "branch",
    "commit",
    "syntax",
  ];

  var GENS = [
    function concat() {
      var a = rnd(2, 9),
        b = rnd(2, 9);
      return { code: 'console.log("' + a + '" + ' + b + ");", ans: "" + a + b };
    },
    function minus() {
      var a = rnd(10, 40),
        b = rnd(2, 9);
      return { code: 'console.log("' + a + '" - ' + b + ");", ans: "" + (a - b) };
    },
    function typeofQ() {
      var t = pick([
        ["null", "object"],
        ["[]", "object"],
        ["undefined", "undefined"],
        ["NaN", "number"],
        ['"' + rnd(1, 99) + '"', "string"],
        ["true", "boolean"],
        ["() => {}", "function"],
      ]);
      return { code: "console.log(typeof " + t[0] + ");", ans: t[1] };
    },
    function maxQ() {
      var n = uniqueInts(4, 3, 99);
      return {
        code: "console.log(Math.max(" + n.join(", ") + "));",
        ans: "" + Math.max.apply(null, n),
      };
    },
    function lenQ() {
      var w = pick(WORDS);
      return { code: 'console.log("' + w + '".length);', ans: "" + w.length };
    },
    function upperQ() {
      var w = pick(WORDS);
      return {
        code: 'console.log("' + w + '".toUpperCase());',
        ans: w.toUpperCase().toLowerCase(),
      };
    },
    function revFirst() {
      var n = uniqueInts(4, 1, 50);
      return {
        code: "console.log([" + n.join(", ") + "].reverse()[0]);",
        ans: "" + n[n.length - 1],
      };
    },
    function indexOfQ() {
      var n = uniqueInts(5, 1, 60);
      var i = rnd(0, 4);
      return {
        code: "console.log([" + n.join(", ") + "].indexOf(" + n[i] + "));",
        ans: "" + i,
      };
    },
    function sliceQ() {
      var w = pick(WORDS);
      var i = rnd(0, 2),
        j = rnd(i + 2, Math.min(w.length, i + 5));
      return {
        code: 'console.log("' + w + '".slice(' + i + ", " + j + "));",
        ans: w.slice(i, j),
      };
    },
    function parseQ() {
      var n = rnd(10, 99);
      return {
        code: 'console.log(parseInt("' + n + 'px") + 1);',
        ans: "" + (n + 1),
      };
    },
    function modQ() {
      var a = rnd(10, 60),
        b = rnd(3, 9);
      return { code: "console.log(" + a + " % " + b + ");", ans: "" + (a % b) };
    },
    function floatQ() {
      return pick([
        { code: "console.log(0.1 + 0.2 === 0.3);", ans: "false" },
        { code: "console.log(1 + 2 === 3);", ans: "true" },
        { code: "console.log([] + [] === '');", ans: "true" },
      ]);
    },
  ];

  var LEVELS = 3;
  var Q = [],
    qi = 0;

  function newRound() {
    // three different generator kinds, random order, random values
    var idx = GENS.map(function (_, i) {
      return i;
    });
    Q = [];
    while (Q.length < LEVELS) {
      var k = idx.splice(rnd(0, idx.length - 1), 1)[0];
      Q.push(GENS[k]());
    }
    qi = 0;
  }
  function norm(s) {
    return String(s)
      .trim()
      .toLowerCase()
      .replace(/^["'`]|["'`]$/g, "");
  }

  function renderStep() {
    var st = $("pzSteps");
    st.innerHTML = "";
    Q.forEach(function (_, i) {
      var d = document.createElement("div");
      d.className = "step" + (i < qi ? " done" : "");
      st.appendChild(d);
    });
    $("pzCode").textContent = Q[qi].code;
    $("pzTitle").textContent = "Level " + (qi + 1) + " of " + Q.length;
    $("pzAns").value = "";
    $("pzMsg").className = "msg";
    $("pzMsg").textContent = "What does this print? Type it and press Enter.";
    $("pzAns").focus();
  }
  function openPuzzle() {
    newRound();
    $("pzWin").style.display = "none";
    $("pzMain").style.display = "";
    $("pzOv").classList.add("open");
    renderStep();
  }
  function closePuzzle() {
    $("pzOv").classList.remove("open");
  }
  function check() {
    if (norm($("pzAns").value) === norm(Q[qi].ans)) {
      qi++;
      if (qi >= Q.length) return win();
      renderStep();
    } else {
      $("pzMsg").className = "msg bad";
      $("pzMsg").textContent = "Not quite. Think it through and try again.";
      $("pzAns").select();
    }
  }
  function win() {
    unlocked = true;
    try {
      localStorage.setItem(UKEY, "1");
    } catch (e) {}
    $("pzMain").style.display = "none";
    $("pzWin").style.display = "";
    syncButton();
  }


  var clicks = 0,
    clickT = null;
  $("dotG").onclick = function () {
    var d = this;
    d.classList.remove("pulse");
    void d.offsetWidth;
    d.classList.add("pulse");
    clicks++;
    clearTimeout(clickT);
    clickT = setTimeout(function () {
      clicks = 0;
    }, 1500);
    if (clicks >= 3) {
      clicks = 0;
      if (unlocked) {
        $("hintline").textContent = "You already solved it.";
        return;
      }
      openPuzzle();
    }
  };

  $("pzCheck").onclick = check;
  $("pzAns").onkeydown = function (e) {
    if (e.key === "Enter") check();
  };
  $("pzClose").onclick = closePuzzle;
  $("pzEnter").onclick = function () {
    closePuzzle();
    enterApp();
  };
  $("pzOv").onmousedown = function (e) {
    if (e.target === this) closePuzzle();
  };
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") closePuzzle();
  });
})();