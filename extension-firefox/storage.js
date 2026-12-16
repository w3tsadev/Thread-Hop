// Shared storage + helpers. Loaded by the content script and the popup.
// All data stays in chrome.storage.local on this device. No network calls anywhere.
(function (root) {
  const KEY = "mb_memories";
  const SETTINGS_KEY = "mb_settings";
  const DEFAULT_SETTINGS = { autoCapture: false, maxChars: 1500 }; // auto-capture is opt-in

  // Patterns that suggest a durable personal fact or preference in a user message.
  const FACT_PATTERNS = [
    /\bremember (?:that )?(.{6,300})/i,
    /\bmy name is ([^.!?\n]{2,80})/i,
    /\bi(?:'m| am) (?:a |an )?([^.!?\n]{3,120})/i,
    /\bi work (?:at|as|in|on|for) ([^.!?\n]{2,120})/i,
    /\bi (?:prefer|like|love|hate|dislike|use) ([^.!?\n]{3,120})/i,
    /\bi live in ([^.!?\n]{2,80})/i,
    /\balways ([^.!?\n]{5,150})/i,
    /\bnever ([^.!?\n]{5,150})/i,
  ];

  const CATEGORIES = [
    { id: "personal", label: "Personal" },
    { id: "preference", label: "Preferences" },
    { id: "engineering", label: "Engineering" },
    { id: "project", label: "Projects & apps" },
    { id: "feedback", label: "How I want you to work" },
    { id: "reference", label: "References & links" },
    { id: "other", label: "Other" },
  ];
  // Guess a category from the wording. Heuristic only; the user can change it in the popup.
  function categorize(text) {
    if (/https?:\/\//i.test(text)) return "reference";
    if (/\b(code|coding|typescript|javascript|python|react|api|backend|frontend|database|sql|tests?|git|docker|aws|framework|librar(?:y|ies)|function|stack|deploy|linux|rust|java|golang)\b/i.test(text)) return "engineering";
    if (/\b(project|app|repo|working on|building|company|product|startup)\b/i.test(text)) return "project";
    if (/\b(prefer|like|love|hate|dislike|always|never|concise|short|tone|format|style|bullet)\b/i.test(text)) return "preference";
    if (/\b(my name|i live|i'm a|i am a|i work|born|family|years old)\b/i.test(text)) return "personal";
    return "other";
  }

  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const norm = (s) => s.toLowerCase().replace(/\s+/g, " ").trim();

  async function getAll() {
    const r = await chrome.storage.local.get(KEY);
    return r[KEY] || [];
  }
  async function saveAll(list) {
    await chrome.storage.local.set({ [KEY]: list });
  }
  async function getSettings() {
    const r = await chrome.storage.local.get(SETTINGS_KEY);
    return { ...DEFAULT_SETTINGS, ...(r[SETTINGS_KEY] || {}) };
  }
  async function setSettings(patch) {
    const cur = await getSettings();
    await chrome.storage.local.set({ [SETTINGS_KEY]: { ...cur, ...patch } });
  }

  // Add a memory. Skips exact duplicates. Returns the new item or null.
  async function add(text, { source = "manual", auto = false, category = "" } = {}) {
    text = (text || "").trim().slice(0, 600);
    if (text.length < 3) return null;
    const list = await getAll();
    if (list.some((m) => norm(m.text) === norm(text))) return null;
    const item = { id: uid(), text, source, auto, pinned: false, category: category || categorize(text), createdAt: Date.now() };
    list.unshift(item);
    await saveAll(list);
    return item;
  }
  async function update(id, patch) {
    const list = await getAll();
    const i = list.findIndex((m) => m.id === id);
    if (i >= 0) list[i] = { ...list[i], ...patch };
    await saveAll(list);
  }
  async function remove(id) {
    await saveAll((await getAll()).filter((m) => m.id !== id));
  }

  // Pull candidate facts out of a user's chat message (heuristic, no AI call).
  function extractFacts(message) {
    const out = [];
    for (const sentence of message.split(/(?<=[.!?])\s+|\n+/)) {
      for (const re of FACT_PATTERNS) {
        if (re.test(sentence) && sentence.length <= 300) {
          out.push(sentence.trim());
          break;
        }
      }
    }
    return out.slice(0, 3);
  }

  // Build the text block that gets inserted into a chat box. Pinned first, then newest.
  function buildContextBlock(list, maxChars, cats = CATEGORIES) {
    const ids = new Set(cats.map((c) => c.id));
    const catOf = (m) => { const c = m.category || categorize(m.text); return ids.has(c) ? c : "other"; };
    const sorted = [...list].sort((a, b) => (b.pinned - a.pinned) || (b.createdAt - a.createdAt));
    const picked = [];
    let size = 0;
    for (const m of sorted) {
      if (size + m.text.length + 2 > maxChars) break;
      picked.push(m);
      size += m.text.length + 2;
    }
    if (!picked.length) return "";
    // Group by category so the receiving AI sees structure, like its own built-in memory.
    let out = "Background about me (from my saved memory, use it where relevant):\n";
    for (const c of flatten(cats)) {
      const items = picked.filter((m) => catOf(m) === c.id);
      if (!items.length) continue;
      out += c.path + ":\n" + items.map((m) => "- " + m.text).join("\n") + "\n";
    }
    return out + "\n";
  }

  // Remove the stored list entirely (not just empty it).
  async function clearAll() {
    await chrome.storage.local.remove(KEY);
  }
  // Bulk import from pasted text, one memory per line. Bullets and numbering are stripped.
  async function importText(text) {
    let n = 0;
    for (const raw of (text || "").split(/\n+/)) {
      const line = raw.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, "").trim();
      if (line.length >= 3 && (await add(line, { source: "import" }))) n++;
    }
    return n;
  }

  // Turn the flat category list (each with an optional `parent` id) into a depth-first
  // ordered list with `depth` and a full `path` such as "Work / Client X".
  function flatten(cats) {
    const ids = new Set(cats.map((c) => c.id));
    const kids = {};
    for (const c of cats) {
      const p = c.parent && ids.has(c.parent) ? c.parent : "";
      (kids[p] = kids[p] || []).push(c);
    }
    const out = [];
    (function walk(p, depth, path) {
      for (const c of kids[p] || []) {
        const full = path ? path + " / " + c.label : c.label;
        out.push({ ...c, depth, path: full });
        walk(c.id, depth + 1, full);
      }
    })("", 0, "");
    return out;
  }

  // User-editable category list ("folders"). Falls back to the built-in defaults.
  async function getCategories() {
    const s = await getSettings();
    return s.categories && s.categories.length ? s.categories : CATEGORIES;
  }
  async function addCategory(label, parent = "") {
    label = (label || "").trim().slice(0, 40);
    if (!label) return false;
    const cats = await getCategories();
    if (!parent || parent === "other" || !cats.some((c) => c.id === parent)) parent = ""; // "Other" stays a leaf
    if (cats.some((c) => (c.parent || "") === parent && c.label.toLowerCase() === label.toLowerCase())) return false;
    const slug = label.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || uid();
    let id = parent ? parent + "/" + slug : slug;
    if (cats.some((c) => c.id === id)) id += "-" + uid().slice(-4);
    const rest = cats.filter((c) => c.id !== "other");
    const other = cats.filter((c) => c.id === "other");
    await setSettings({ categories: [...rest, { id, label, parent }, ...other] });
    return true;
  }
  // Deleting a category keeps its memories: they move to "Other". "Other" itself can't be deleted.
  async function removeCategory(id) {
    if (id === "other") return;
    const all = await getCategories();
    const gone = all.find((c) => c.id === id);
    if (!gone) return;
    // Sub-folders and memories move up one level (to "Other" if there is no parent).
    const up = gone.parent || "";
    const cats = all.filter((c) => c.id !== id).map((c) => (c.parent === id ? { ...c, parent: up } : c));
    await setSettings({ categories: cats });
    const list = await getAll();
    await saveAll(list.map((m) => (m.category === id ? { ...m, category: up || "other" } : m)));
  }

  // Rename and/or move a folder. Returns false for an empty or duplicate name, or an invalid move
  // (into itself or one of its own sub-folders). Memories keep pointing at the same folder id.
  async function updateCategory(id, { label, parent } = {}) {
    if (id === "other") return false;
    const cats = await getCategories();
    const cur = cats.find((c) => c.id === id);
    if (!cur) return false;
    label = (label === undefined ? cur.label : label).trim().slice(0, 40);
    if (!label) return false;
    let p = parent === undefined ? cur.parent || "" : parent;
    if (p === "other" || !cats.some((c) => c.id === p)) p = "";
    let a = p;
    for (let i = 0; a && i < 50; i++) {
      if (a === id) return false;
      a = (cats.find((c) => c.id === a) || {}).parent;
    }
    if (cats.some((c) => c.id !== id && (c.parent || "") === p && c.label.toLowerCase() === label.toLowerCase())) return false;
    await setSettings({ categories: cats.map((c) => (c.id === id ? { ...c, label, parent: p } : c)) });
    return true;
  }

  root.MB = { CATEGORIES, flattenCategories: flatten, updateCategory, getCategories, addCategory, removeCategory, categorize, clearAll, importText, getAll, saveAll, getSettings, setSettings, add, update, remove, extractFacts, buildContextBlock };
})(typeof self !== "undefined" ? self : window);
