const $ = (id) => document.getElementById(id);
let CATS = MB.CATEGORIES; // replaced with the user's category list on load
const catOf = (m) => { const c = m.category || MB.categorize(m.text); return CATS.some((x) => x.id === c) ? c : "other"; };
// True if the memory is in folder f or any folder nested inside it.
const inFolder = (m, f) => {
  let c = catOf(m);
  const seen = new Set();
  while (c && !seen.has(c)) {
    if (c === f) return true;
    seen.add(c);
    c = (CATS.find((x) => x.id === c) || {}).parent;
  }
  return false;
};

// ---------- tabs ----------
function showTab(name) {
  for (const b of document.querySelectorAll(".tab")) {
    const on = b.dataset.tab === name;
    b.classList.toggle("active", on);
    b.setAttribute("aria-selected", on);
  }
  for (const p of document.querySelectorAll("section[data-panel]")) p.hidden = p.dataset.panel !== name;
  try { localStorage.setItem("mb_tab", name); } catch (e) { }
}
for (const b of document.querySelectorAll(".tab")) b.onclick = () => showTab(b.dataset.tab);
let startTab = "memories";
try { startTab = localStorage.getItem("mb_tab") || startTab; } catch (e) { }
showTab(document.querySelector(`.tab[data-tab="${startTab}"]`) ? startTab : "memories");

const iconBtn = (text, title, onclick, cls = "") => {
  const b = document.createElement("button");
  b.className = "icon " + cls;
  b.textContent = text;
  b.title = title;
  b.onclick = onclick;
  return b;
};

// ---------- memories list ----------
async function render() {
  const q = $("search").value.toLowerCase();
  const f = $("filter").value;
  const all = await MB.getAll();
  $("count").textContent = all.length;
  const list = all
    .filter((m) => m.text.toLowerCase().includes(q) && (!f || inFolder(m, f)))
    .sort((a, b) => (b.pinned - a.pinned) || (b.createdAt - a.createdAt));
  const box = $("list");
  box.textContent = "";
  if (!list.length) {
    const d = document.createElement("div");
    d.className = "empty";
    d.textContent = all.length ? "No memories match your search." : "No memories yet. Add your first one above.";
    box.appendChild(d);
    return;
  }
  for (const m of list) {
    const row = document.createElement("div");
    row.className = "item" + (m.pinned ? " pinned" : "");
    const t = document.createElement("div");
    t.className = "t";
    t.textContent = m.text; // textContent: never render stored text as HTML

    const meta = document.createElement("div");
    meta.className = "meta";
    const catSel = document.createElement("select");
    catSel.className = "chip";
    fillCategories(catSel, null);
    catSel.value = catOf(m);
    catSel.title = "Folder";
    catSel.onchange = async () => { await MB.update(m.id, { category: catSel.value }); render(); };
    const info = document.createElement("span");
    info.className = "info";
    info.textContent = `${m.source}${m.auto ? " · auto" : ""} · ${new Date(m.createdAt).toLocaleDateString()}`;
    const pin = iconBtn(m.pinned ? "★" : "☆", "Pin (inserted first)", async () => { await MB.update(m.id, { pinned: !m.pinned }); render(); }, "pin");
    const del = iconBtn("✕", "Delete", async () => { await MB.remove(m.id); render(); });
    meta.append(catSel, info, pin, del);

    row.append(t, meta);
    box.appendChild(row);
  }
}

$("add").onclick = async () => {
  await MB.add($("new").value, { source: "manual", category: $("cat").value });
  $("new").value = "";
  render();
};
$("search").oninput = render;
$("filter").onchange = render;

// First option is a blank/"all" entry when blankLabel is given.
function fillCategories(sel, blankLabel) {
  sel.textContent = "";
  if (blankLabel !== null) sel.add(new Option(blankLabel, ""));
  for (const c of MB.flattenCategories(CATS)) sel.add(new Option("  ".repeat(c.depth) + c.label, c.id));
}
fillCategories($("cat"), "Auto folder");
fillCategories($("filter"), "All folders");

// ---------- import ----------
// Ask the content script on the active tab for the text selected there.
$("importTab").onclick = async () => {
  const msg = $("importMsg");
  let text = "";
  try {
    const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
    const r = await browser.tabs.sendMessage(tab.id, { type: "get-selection" });
    text = (r && r.text) || "";
  } catch (e) { }
  if (!text) { msg.textContent = "Nothing selected. Select the text on a supported chat page (refresh the page if you just reloaded the extension)."; return; }
  const lines = text.split(/\n+/).filter((l) => l.trim()).length;
  if (lines > 100) { msg.textContent = `Selection has ${lines} lines. Select less.`; return; }
  msg.textContent = `Imported ${await MB.importText(text)}. Review them in the Memories tab.`;
  render();
};

$("importBtn").onclick = async () => {
  const n = await MB.importText($("importText").value);
  $("importText").value = "";
  $("importMsg").textContent = `Imported ${n}. Review them in the Memories tab.`;
  render();
};

// ---------- settings ----------
$("auto").onchange = (e) => MB.setSettings({ autoCapture: e.target.checked });
MB.getSettings().then((s) => ($("auto").checked = s.autoCapture));

$("export").onclick = async () => {
  const blob = new Blob([JSON.stringify(await MB.getAll(), null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "memory-bridge-export.json";
  a.click();
};

$("import").onclick = () => $("file").click();
$("file").onchange = async (e) => {
  const f = e.target.files[0];
  if (!f) return;
  try {
    const data = JSON.parse(await f.text());
    if (!Array.isArray(data)) throw new Error("not a list");
    for (const m of data) if (m && typeof m.text === "string") await MB.add(m.text, { source: "import", category: m.category });
  } catch (err) {
    $("importMsg").textContent = "Import failed: " + err.message;
  }
  e.target.value = "";
  render();
};

// Two-click confirm instead of confirm() so it works in the popup.
let armed = false;
$("clear").onclick = async () => {
  if (!armed) {
    armed = true;
    $("clear").textContent = "Click again to confirm";
    setTimeout(() => { armed = false; $("clear").textContent = "Delete all memories"; }, 3000);
    return;
  }
  await MB.clearAll();
  armed = false;
  $("clear").textContent = "Delete all memories";
  render();
};

// ---------- folders ----------
// Inline editor for one folder row: rename and/or choose a new parent.
function startEdit(c, row) {
  row.textContent = "";
  const input = document.createElement("input");
  input.type = "text";
  input.value = c.label;
  // Disallow the folder itself, its sub-folders (would create a loop), and "Other" as parents.
  const bad = new Set([c.id, "other"]);
  for (let grew = true; grew;) {
    grew = false;
    for (const x of CATS) if (!bad.has(x.id) && bad.has(x.parent)) { bad.add(x.id); grew = true; }
  }
  const sel = document.createElement("select");
  sel.add(new Option("Top level", ""));
  for (const x of MB.flattenCategories(CATS)) if (!bad.has(x.id)) sel.add(new Option("  ".repeat(x.depth) + x.label, x.id));
  sel.value = c.parent || "";
  const msg = document.createElement("span");
  msg.className = "status";
  msg.style.color = "var(--danger)";
  const save = document.createElement("button");
  save.className = "btn pri";
  save.textContent = "Save";
  save.onclick = async () => {
    const ok = await MB.updateCategory(c.id, { label: input.value, parent: sel.value });
    if (!ok) { msg.textContent = "Empty or duplicate name"; return; }
    await refreshCats();
    render();
  };
  const cancel = document.createElement("button");
  cancel.className = "btn";
  cancel.textContent = "Cancel";
  cancel.onclick = () => refreshCats();
  row.append(input, sel, save, cancel, msg);
}

// Load the user's category list, rebuild the dropdowns, and redraw the folder manager.
async function refreshCats() {
  CATS = await MB.getCategories();
  const keepCat = $("cat").value, keepFilter = $("filter").value;
  fillCategories($("cat"), "Auto folder");
  fillCategories($("filter"), "All folders");
  const keepParent = $("newCatParent").value;
  fillCategories($("newCatParent"), "Top level");
  [...$("newCatParent").options].forEach((o) => { if (o.value === "other") o.remove(); });
  if (CATS.some((c) => c.id === keepParent)) $("newCatParent").value = keepParent;
  if (CATS.some((c) => c.id === keepCat)) $("cat").value = keepCat;
  if (CATS.some((c) => c.id === keepFilter)) $("filter").value = keepFilter;

  const box = $("catList");
  box.textContent = "";
  for (const c of MB.flattenCategories(CATS)) {
    const row = document.createElement("div");
    row.className = "frow";
    const name = document.createElement("span");
    name.className = "fname";
    name.textContent = c.label;
    name.style.paddingLeft = c.depth * 16 + "px";
    row.appendChild(name);
    if (c.id !== "other") {
      row.append(
        iconBtn("✎", "Rename or move", () => startEdit(c, row)),
        iconBtn("✕", "Delete folder (contents move up one level)", async () => { await MB.removeCategory(c.id); await refreshCats(); render(); })
      );
    }
    box.appendChild(row);
  }
}

$("addCat").onclick = async () => {
  if (await MB.addCategory($("newCat").value, $("newCatParent").value)) $("newCat").value = "";
  await refreshCats();
};

refreshCats().then(render);
