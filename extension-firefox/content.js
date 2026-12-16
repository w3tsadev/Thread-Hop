// Runs on supported AI chat sites. Adds a small floating widget to insert / save memory.
// NOTE: the selectors below depend on each site's current HTML and WILL break when the
// sites redesign. When that happens, only this ADAPTERS table needs updating.
(function () {
  const host = location.hostname;

  const ADAPTERS = {
    "chatgpt.com": {
      input: ["#prompt-textarea", "div[contenteditable='true']"],
      userMsg: "[data-message-author-role='user']",
    },
    "chat.openai.com": {
      input: ["#prompt-textarea", "div[contenteditable='true']"],
      userMsg: "[data-message-author-role='user']",
    },
    "claude.ai": {
      input: ["div.ProseMirror[contenteditable='true']", "div[contenteditable='true']"],
      userMsg: "[data-testid='user-message']",
    },
    "gemini.google.com": {
      input: ["rich-textarea .ql-editor", "div[contenteditable='true']"],
      userMsg: "user-query .query-text, .user-query-bubble-with-background",
    },
    "www.perplexity.ai": {
      input: ["#ask-input", "textarea", "div[contenteditable='true']"],
      userMsg: null,
    },
    "copilot.microsoft.com": {
      input: ["textarea", "div[contenteditable='true']"],
      userMsg: null,
    },
    // Unverified generic adapters: save/insert rely on the box you last clicked into.
    // Auto-capture is off here until a message selector is confirmed.
    "chat.deepseek.com": { input: ["textarea", "div[contenteditable='true']"], userMsg: null },
    "chat.z.ai": { input: ["textarea", "div[contenteditable='true']"], userMsg: null },
    "z.ai": { input: ["textarea", "div[contenteditable='true']"], userMsg: null },
    "chat.qwen.ai": { input: ["textarea", "div[contenteditable='true']"], userMsg: null },
    "chat.qwenlm.ai": { input: ["textarea", "div[contenteditable='true']"], userMsg: null },
  };
  const site = ADAPTERS[host];
  if (!site) return;

  // ---------- chat box helpers ----------
  // Track text the user selects on the page (e.g. the memory list on a settings page), so it can be
  // imported even if clicking a button clears the live selection. Kept for 5 minutes.
  let lastSel = { text: "", at: 0 };
  document.addEventListener("selectionchange", () => {
    const t = String(window.getSelection() || "").trim();
    if (t) lastSel = { text: t, at: Date.now() };
  });
  function currentSelection() {
    const t = String(window.getSelection() || "").trim();
    if (t) return t;
    return Date.now() - lastSel.at < 5 * 60 * 1000 ? lastSel.text : "";
  }
  // The popup asks for the selection through this message.
  chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    if (sender.id === chrome.runtime.id && msg && msg.type === "get-selection") {
      sendResponse({ text: currentSelection() });
    }
  });

  // Remember the last text box the user clicked into. This works even when the site's markup changes.
  let lastEditable = null;
  document.addEventListener("focusin", (e) => {
    const t = e.composedPath()[0];
    if (!t || !t.tagName) return;
    if (t.getRootNode() === root) return; // ignore our own widget's inputs (e.g. the picker's search box)
    const editable = t.isContentEditable || t.tagName === "TEXTAREA" || (t.tagName === "INPUT" && t.type === "text");
    if (editable) lastEditable = t;
  }, true);

  function findInput() {
    if (lastEditable && lastEditable.isConnected) return lastEditable;
    for (const sel of site.input) {
      // Only visible, non-trivial elements; prefer the last match (the active composer).
      const els = [...document.querySelectorAll(sel)].filter((e) => {
        const r = e.getBoundingClientRect();
        return r.width > 100 && r.height > 10;
      });
      if (els.length) return els[els.length - 1];
    }
    return null;
  }

  function insertIntoInput(text) {
    const el = findInput();
    if (!el) return false;
    el.focus();
    if (el.tagName === "TEXTAREA" || el.tagName === "INPUT") {
      const proto = el.tagName === "TEXTAREA" ? HTMLTextAreaElement : HTMLInputElement;
      const setter = Object.getOwnPropertyDescriptor(proto.prototype, "value").set;
      setter.call(el, text + el.value);
      el.dispatchEvent(new Event("input", { bubbles: true }));
    } else {
      // contenteditable editors (ProseMirror / Quill): move caret to start, then insert as typed text.
      const sel = window.getSelection();
      const range = document.createRange();
      range.setStart(el, 0);
      range.collapse(true);
      sel.removeAllRanges();
      sel.addRange(range);
      document.execCommand("insertText", false, text);
    }
    return true;
  }

  function currentInputText() {
    const el = findInput();
    if (!el) return "";
    return (el.value !== undefined ? el.value : el.innerText || el.textContent || "").trim();
  }

  // ---------- auto-capture of facts from messages you send ----------
  const seen = new Set();
  let primed = false;
  async function scanMessages() {
    if (!site.userMsg) return;
    const nodes = document.querySelectorAll(site.userMsg);
    const settings = await MB.getSettings();
    for (const n of nodes) {
      const text = (n.innerText || "").trim();
      if (!text || seen.has(text)) continue;
      seen.add(text);
      // First pass only records what is already on screen (old chats), so we never bulk-import history.
      if (!primed || !settings.autoCapture) continue;
      for (const fact of MB.extractFacts(text)) {
        const added = await MB.add(fact, { source: host, auto: true });
        if (added) toast("Remembered: " + fact.slice(0, 60));
      }
    }
    primed = true;
  }
  const scanTimer = setInterval(() => {
    // After the extension is reloaded, this old script is orphaned: stop it instead of erroring.
    if (!chrome.runtime || !chrome.runtime.id) return clearInterval(scanTimer);
    scanMessages().catch(() => { });
  }, 2500);

  // ---------- floating widget (shadow DOM so site CSS can't affect it) ----------
  const hostEl = document.createElement("div");
  hostEl.style.cssText = "position:fixed;right:16px;bottom:96px;z-index:2147483647;";
  const root = hostEl.attachShadow({ mode: "open" });
  root.innerHTML = `
    <style>
      .wrap{--card:#fff;--hover:#f3f2ee;--border:#e7e6e1;--text:#161615;--muted:#73726c;--accent:#161615;--on-accent:#fff;
        font:13px/1.4 system-ui,-apple-system,"Segoe UI",sans-serif;color:var(--text);
        display:flex;flex-direction:column;align-items:flex-end;gap:8px}
      @media (prefers-color-scheme:dark){
        .wrap{--card:#181817;--hover:#242422;--border:#2e2e2b;--text:#ececea;--muted:#9a9993;--accent:#ececea;--on-accent:#121211}
      }
      button{font:inherit;color:inherit;cursor:pointer;border:0;background:none}
      .fab{display:flex;align-items:center;gap:8px;padding:8px 14px 8px 9px;border-radius:999px;color:var(--on-accent);font-weight:600;
        background:var(--accent);box-shadow:0 4px 14px #0003}
      .fab:hover{filter:brightness(1.08)}
      .menu{display:none;flex-direction:column;gap:2px;width:260px;padding:6px;background:var(--card);
        border:1px solid var(--border);border-radius:14px;box-shadow:0 10px 30px #0004}
      .wrap.open .menu{display:flex}
      .mi{display:block;width:100%;text-align:left;padding:8px 10px;border-radius:8px}
      .mi:hover{background:var(--hover)}
      .mi.primary{background:var(--accent);color:var(--on-accent);font-weight:600}
      .mi.primary:hover{background:var(--accent);filter:brightness(1.1)}
      .sep{height:1px;margin:4px 2px;background:var(--border)}
      select{width:100%;margin:2px 0 4px;padding:6px 8px;font:inherit;color:var(--text);background:var(--hover);
        border:1px solid var(--border);border-radius:8px}
      input[type=checkbox]{margin-top:2px;accent-color:var(--accent)}
      .panel{display:none;flex-direction:column;width:320px;max-height:380px;background:var(--card);color:var(--text);
        border:1px solid var(--border);border-radius:14px;box-shadow:0 10px 30px #0004;overflow:hidden}
      .panel.show{display:flex}
      .btn{padding:5px 10px;border:1px solid var(--border);border-radius:8px;background:var(--hover)}
      .btn:hover{filter:brightness(.97)}
      .btn.pri{margin-left:auto;background:var(--accent);border-color:var(--accent);color:var(--on-accent);font-weight:600}
      .btn:disabled{opacity:.5;cursor:default}
      .ph,.pf{display:flex;gap:6px;align-items:center;padding:8px 10px}
      .ph{border-bottom:1px solid var(--border)}
      .pf{border-top:1px solid var(--border)}
      #q{flex:1;min-width:0;padding:6px 9px;font:inherit;color:var(--text);background:var(--hover);
        border:1px solid var(--border);border-radius:8px}
      .plist{flex:1;overflow:auto;padding:6px 8px}
      .panel label{display:flex;gap:6px;align-items:flex-start;padding:4px 6px;border-radius:6px;cursor:pointer;word-break:break-word}
      .panel label:hover{background:var(--hover)}
      .fold{margin-top:4px;font-weight:600}
      .toast{display:none;max-width:280px;padding:8px 12px;border-radius:10px;color:#fff;background:#1b1d2a;
        box-shadow:0 4px 14px #0005}
      .toast.show{display:block}
    </style>
    <div class="wrap">
      <div class="toast" id="toast"></div>
      <div class="panel" id="panel">
        <div class="ph"><input id="q" type="text" placeholder="Search memories"><button class="btn" id="pclose" title="Close">✕</button></div>
        <div class="plist" id="plist"></div>
        <div class="pf">
          <button class="btn" id="pall">All</button>
          <button class="btn" id="pnone">None</button>
          <button class="btn pri" id="pgo" disabled>Insert selected (0)</button>
        </div>
      </div>
      <div class="menu">
        <button id="pick" class="mi primary">Choose memories to insert…</button>
        <button id="insert" class="mi">Insert all</button>
        <div class="sep"></div>
        <button id="save" class="mi">Save typed text as memory</button>
        <select id="saveCat" title="Folder to save into"></select>
        <button id="importSel" class="mi">Import selected text as memories</button>
        <div class="sep"></div>
        <button id="open" class="mi">Open my memories ↗</button>
      </div>
      <button id="fab" class="fab" title="Thread Hop">
        <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" style="color:var(--on-accent)">
          <path d="M7 12H17" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
          <circle cx="6.5" cy="12" r="3" fill="currentColor"/><circle cx="17.5" cy="12" r="3" fill="currentColor"/>
        </svg>
        Memory
      </button>
    </div>`;
  document.documentElement.appendChild(hostEl);

  const $ = (id) => root.getElementById(id);
  const wrap = root.querySelector(".wrap");
  let toastTimer;
  function toast(msg) {
    const t = $("toast");
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove("show"), 3000);
  }

  // Shared by "Insert all" and the picker: put the block in the chat box, or copy it as a fallback.
  async function deliver(block) {
    if (insertIntoInput(block)) {
      toast(`Inserted ${block.split("\n").filter((l) => l.startsWith("- ")).length} memories`);
    } else {
      try { await navigator.clipboard.writeText(block); toast("Chat box not found. Copied memory, paste it with Ctrl/Cmd+V"); }
      catch (e) { toast("Couldn't find the chat box"); }
    }
  }

  // Folder dropdown for "Save typed text", refreshed whenever the menu opens.
  async function fillSaveCats() {
    const sel = $("saveCat");
    const keep = sel.value;
    const cats = MB.flattenCategories(await MB.getCategories());
    sel.textContent = "";
    sel.add(new Option("Save into: auto folder", ""));
    for (const c of cats) sel.add(new Option("  ".repeat(c.depth) + c.label, c.id));
    sel.value = cats.some((c) => c.id === keep) ? keep : "";
  }

  $("fab").onclick = () => {
    wrap.classList.toggle("open");
    fillSaveCats().catch(() => { });
  };

  // ---------- picker: choose individual memories or whole folders ----------
  const picked = new Set();
  let pickData = { list: [], cats: [] };
  const catOfMem = (m, ids) => { const c = m.category || MB.categorize(m.text); return ids.has(c) ? c : "other"; };
  const isUnder = (catId, rootId, cats) => {
    for (let c = catId, i = 0; c && i < 50; i++) {
      if (c === rootId) return true;
      c = (cats.find((x) => x.id === c) || {}).parent;
    }
    return false;
  };

  function renderPicker() {
    const { list, cats } = pickData;
    const ids = new Set(cats.map((c) => c.id));
    const q = $("q").value.toLowerCase();
    const items = list.filter((m) => m.text.toLowerCase().includes(q));
    const box = $("plist");
    const scroll = box.scrollTop;
    box.textContent = "";
    for (const c of MB.flattenCategories(cats)) {
      const sub = items.filter((m) => isUnder(catOfMem(m, ids), c.id, cats));
      if (!sub.length) continue;
      // Folder row: ticking it selects every memory in this folder and its sub-folders (a "project").
      const head = document.createElement("label");
      head.className = "fold";
      head.style.paddingLeft = c.depth * 12 + "px";
      const hc = document.createElement("input");
      hc.type = "checkbox";
      hc.checked = sub.every((m) => picked.has(m.id));
      hc.onchange = () => { for (const m of sub) (hc.checked ? picked.add(m.id) : picked.delete(m.id)); renderPicker(); };
      head.append(hc, ` ${c.label} (${sub.length})`);
      box.appendChild(head);
      for (const m of items.filter((x) => catOfMem(x, ids) === c.id)) {
        const row = document.createElement("label");
        row.style.paddingLeft = c.depth * 12 + 18 + "px";
        const cb = document.createElement("input");
        cb.type = "checkbox";
        cb.checked = picked.has(m.id);
        cb.onchange = () => { (cb.checked ? picked.add(m.id) : picked.delete(m.id)); renderPicker(); };
        row.append(cb, " " + m.text); // text node, never HTML
        box.appendChild(row);
      }
    }
    box.scrollTop = scroll;
    $("pgo").textContent = `Insert selected (${picked.size})`;
    $("pgo").disabled = !picked.size;
  }

  $("pick").onclick = async () => {
    const [list, cats] = await Promise.all([MB.getAll(), MB.getCategories()]);
    if (!list.length) return toast("No memories yet. Open the extension popup to add some.");
    pickData = { list, cats };
    picked.clear();
    $("q").value = "";
    renderPicker();
    $("panel").classList.add("show");
    wrap.classList.remove("open");
  };
  $("q").oninput = renderPicker;
  $("pclose").onclick = () => $("panel").classList.remove("show");
  $("pall").onclick = () => { for (const m of pickData.list) picked.add(m.id); renderPicker(); };
  $("pnone").onclick = () => { picked.clear(); renderPicker(); };
  $("pgo").onclick = async () => {
    const chosen = pickData.list.filter((m) => picked.has(m.id));
    if (!chosen.length) return;
    await deliver(MB.buildContextBlock(chosen, 100000, pickData.cats));
    $("panel").classList.remove("show");
  };

  $("insert").onclick = async () => {
    const [list, settings, cats] = await Promise.all([MB.getAll(), MB.getSettings(), MB.getCategories()]);
    const block = MB.buildContextBlock(list, settings.maxChars, cats);
    if (!block) return toast("No memories yet. Open the extension popup to add some.");
    await deliver(block);
    wrap.classList.remove("open");
  };

  $("open").onclick = () => {
    chrome.runtime.sendMessage({ type: "open-manager" }).catch(() => { });
    wrap.classList.remove("open");
  };

  $("save").onclick = async () => {
    const text = currentInputText();
    if (!text) return toast("Type something in the chat box first");
    toast((await MB.add(text, { source: host, category: $("saveCat").value })) ? "Saved to memory" : "Already saved (or too short)");
    wrap.classList.remove("open");
  };

  // One memory per selected line. Refuses huge selections (probably the whole page by accident).
  $("importSel").onclick = async () => {
    const text = currentSelection();
    if (!text) return toast("Select the memory text on the page first, then click this");
    const lines = text.split(/\n+/).filter((l) => l.trim()).length;
    if (lines > 100) return toast(`Selection has ${lines} lines. Select less.`);
    const n = await MB.importText(text);
    toast(n ? `Imported ${n} memories. Review them in the popup.` : "Nothing new to import");
    wrap.classList.remove("open");
  };

  // Surface any failure in the bubble instead of failing silently.
  for (const id of ["insert", "save", "open", "pick", "pgo", "importSel"]) {
    const handler = $(id).onclick;
    $(id).onclick = async () => {
      try { await handler(); }
      catch (e) {
        console.error("[MemoryBridge]", e);
        const stale = /context invalidated/i.test(e.message);
        toast(stale ? "Extension was reloaded. Refresh this tab." : "Error: " + e.message);
      }
    };
  }
})();
