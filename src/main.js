const invoke = (...args) => window.__TAURI__.core.invoke(...args);

const ICON_EYE = '<svg viewBox="0 0 16 16" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M1 8s2.5-4.5 7-4.5S15 8 15 8s-2.5 4.5-7 4.5S1 8 1 8z"/><circle cx="8" cy="8" r="2"/></svg>';
const ICON_EYE_OFF = '<svg viewBox="0 0 16 16" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M1 8s2.5-4.5 7-4.5S15 8 15 8s-2.5 4.5-7 4.5S1 8 1 8z"/><circle cx="8" cy="8" r="2"/><line x1="2.5" y1="13.5" x2="13.5" y2="2.5"/></svg>';
const ICON_KEY = '<svg viewBox="0 0 16 16" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="5.5" cy="10.5" r="2.5"/><path d="M7.5 8.5 14 2"/><path d="M11.5 4.5 13.5 6.5"/><path d="M9.5 6.5 11 8"/></svg>';
const ICON_USER = '<svg viewBox="0 0 16 16" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="8" cy="5" r="2.5"/><path d="M2.5 14c.8-3 3-4.5 5.5-4.5s4.7 1.5 5.5 4.5"/></svg>';
const ICON_CHEVRON = '<svg viewBox="0 0 16 16" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6l4 4 4-4"/></svg>';

export const MAX_TTL = 3600;
export const MIN_FONT_SIZE = 10;
export const MAX_FONT_SIZE = 42;
export const DEFAULT_FONT_SIZE = 28;
export const THEME_KEY = "clipvault.theme";
export const FONT_SIZE_KEY = "clipvault.fontSize";
export const AOT_KEY = "clipvault.alwaysOnTop";

export function filterAccounts(accounts, query) {
  const q = query.trim().toLowerCase();
  if (!q) return accounts;
  return accounts.filter(
    (a) =>
      a.name.toLowerCase().includes(q) ||
      a.username.toLowerCase().includes(q)
  );
}

export function screenFor(unlocked) {
  return unlocked ? "main" : "lock";
}

export function parseTtl(value) {
  const s = String(value).trim();
  if (s === "") return null;
  const n = Number(s);
  if (!Number.isFinite(n) || n < 0 || n > MAX_TTL) return null;
  return Math.round(n);
}

export function parseFontSize(value) {
  const s = String(value).trim();
  if (s === "") return null;
  const n = Number(s);
  if (!Number.isFinite(n) || n < MIN_FONT_SIZE || n > MAX_FONT_SIZE) return null;
  return Math.round(n);
}

export function copyToastMessage(cmd, ttl) {
  const what = cmd === "copy_password" ? "password" : "username";
  return `Copied ${what} — clipboard clears in ${ttl}s`;
}

export function buildEntry(form) {
  return {
    name: form.name.trim(),
    username: form.username.trim(),
    password: form.password,
    url: form.url.trim(),
    notes: form.notes.trim(),
  };
}

export function copyLabelFor(account) {
  return account.username.includes("@") ? "Copy Email" : "Copy Username";
}

export function resolveTheme(choice, prefersDark) {
  if (choice === "system") return prefersDark ? "dark" : "light";
  return choice === "light" || choice === "dark" ? choice : "dark";
}

export const LAYOUT_KEY = "clipvault.layout";
export const COLUMNS_KEY = "clipvault.columns";
export const MIN_COLUMNS = 3;
export const MAX_COLUMNS = 5;
export const DEFAULT_COLUMNS = 4;

export function parseLayout(value) {
  return value === "compact" ? "compact" : "list";
}

export function parseColumns(value) {
  if (value === null || value === undefined || String(value).trim() === "") return DEFAULT_COLUMNS;
  const n = Math.round(Number(value));
  if (!Number.isFinite(n)) return DEFAULT_COLUMNS;
  return Math.min(MAX_COLUMNS, Math.max(MIN_COLUMNS, n));
}

export const BOX_SIZE_KEY = "clipvault.boxSize";
export const MIN_BOX_SIZE = 80;
export const MAX_BOX_SIZE = 240;
export const DEFAULT_BOX_SIZE = 128;

export function parseBoxSize(value) {
  if (value === null || value === undefined || String(value).trim() === "") return DEFAULT_BOX_SIZE;
  const n = Math.round(Number(value));
  if (!Number.isFinite(n)) return DEFAULT_BOX_SIZE;
  return Math.min(MAX_BOX_SIZE, Math.max(MIN_BOX_SIZE, n));
}

// Compact boxes show initials when the full name does not fit the box.
export function initialsFor(name) {
  const words = String(name).trim().split(/[\s\-_./\\]+/).filter(Boolean);
  if (words.length === 0) return "?";
  if (words.length === 1) {
    const chars = [...words[0]];
    return (chars[0] + (chars[1] || "")).toUpperCase();
  }
  return words.slice(0, 2).map((w) => [...w][0].toUpperCase()).join("");
}

export function boxLabel(name, fits) {
  return fits ? name : initialsFor(name);
}

export const MIN_PW_LEN = 8;
export const MAX_PW_LEN = 64;

const CHARSETS = {
  lower: "abcdefghijklmnopqrstuvwxyz",
  upper: "ABCDEFGHIJKLMNOPQRSTUVWXYZ",
  numbers: "0123456789",
  symbols: "!@#$%^&*()-_=+[]{};:,.?",
};

export function generatePassword({ length, lower, upper, numbers, symbols }) {
  const sets = [];
  if (lower) sets.push(CHARSETS.lower);
  if (upper) sets.push(CHARSETS.upper);
  if (numbers) sets.push(CHARSETS.numbers);
  if (symbols) sets.push(CHARSETS.symbols);
  const n0 = Math.round(Number(length));
  if (sets.length === 0 || !Number.isFinite(n0)) return null;
  const n = Math.min(MAX_PW_LEN, Math.max(MIN_PW_LEN, n0));
  const rand = new Uint32Array(n);
  crypto.getRandomValues(rand);
  const out = sets.map((s, i) => s[rand[i] % s.length]);
  const all = sets.join("");
  for (let i = sets.length; i < n; i++) out.push(all[rand[i] % all.length]);
  for (let i = out.length - 1; i > 0; i--) {
    const j = rand[i] % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out.join("");
}

async function init() {
  const $ = (id) => document.getElementById(id);
  const els = {
    lockScreen: $("lock-screen"),
    mainScreen: $("main-screen"),
    settingsScreen: $("settings-screen"),
    lockTitle: $("lock-title"),
    master: $("master-password"),
    masterToggle: $("master-toggle"),
    confirmRow: $("confirm-row"),
    confirm: $("master-confirm"),
    unlockBtn: $("unlock-btn"),
    skipPwBtn: $("skip-pw-btn"),
    lockError: $("lock-error"),
    search: $("search"),
    list: $("account-list"),
    addBtn: $("add-btn"),
    settingsBtn: $("settings-btn"),
    logoutBtn: $("logout-btn"),
    backBtn: $("back-btn"),
    mpStatus: $("mp-status"),
    mpSetBtn: $("mp-set-btn"),
    mpRemoveBtn: $("mp-remove-btn"),
    mpModal: $("mp-modal"),
    mpNew: $("mp-new"),
    mpNewToggle: $("mp-new-toggle"),
    mpConfirm: $("mp-confirm"),
    mpSave: $("mp-save"),
    mpCancel: $("mp-cancel"),
    mpError: $("mp-error"),
    fontSize: $("font-size"),
    fontSave: $("font-save"),
    aot: $("always-on-top"),
    ttl: $("ttl"),
    ttlSave: $("ttl-save"),
    ttlOff: $("ttl-off"),
    modal: $("modal"),
    formTitle: $("form-title"),
    fName: $("f-name"),
    fUser: $("f-user"),
    fPass: $("f-pass"),
    fPassToggle: $("f-pass-toggle"),
    fGenBtn: $("f-gen-btn"),
    genMenu: $("gen-menu"),
    gLower: $("g-lower"),
    gUpper: $("g-upper"),
    gNum: $("g-num"),
    gSym: $("g-sym"),
    gLen: $("g-len"),
    gLenVal: $("g-len-val"),
    gGo: $("g-go"),
    fUrl: $("f-url"),
    fNotes: $("f-notes"),
    saveBtn: $("save-btn"),
    cancelBtn: $("cancel-btn"),
    formError: $("form-error"),
    confirmModal: $("confirm-modal"),
    confirmTitle: $("confirm-title"),
    confirmMsg: $("confirm-msg"),
    confirmYes: $("confirm-yes"),
    confirmNo: $("confirm-no"),
    toast: $("toast"),
    boxMenu: $("box-menu"),
    boxBackdrop: $("box-backdrop"),
    bmEdit: $("bm-edit"),
    bmDelete: $("bm-delete"),
    columnsRow: $("columns-row"),
  };

  let accounts = [];
  let editing = null;
  let toastTimer = null;
  let layout = "list";
  let columns = DEFAULT_COLUMNS;
  let boxSize = DEFAULT_BOX_SIZE;
  let boxAccount = null;
  let boxTrigger = null;

  function toast(msg, ms = 2600) {
    els.toast.textContent = msg;
    els.toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => els.toast.classList.remove("show"), ms);
  }

  function showMain(view) {
    els.lockScreen.classList.add("hidden");
    els.mainScreen.classList.toggle("hidden", view !== "list");
    els.settingsScreen.classList.toggle("hidden", view !== "settings");
  }

  function showScreen(unlocked) {
    if (unlocked) {
      showMain("list");
    } else {
      els.lockScreen.classList.remove("hidden");
      els.mainScreen.classList.add("hidden");
      els.settingsScreen.classList.add("hidden");
    }
  }

  function setBusy(busy) {
    els.unlockBtn.disabled = busy;
    els.unlockBtn.textContent = busy ? "Unlocking…" : "Unlock";
    els.master.disabled = busy;
    els.confirm.disabled = busy;
  }

  function togglePw(input, btn) {
    const show = input.type === "password";
    input.type = show ? "text" : "password";
    btn.innerHTML = show ? ICON_EYE_OFF : ICON_EYE;
  }

  function applyTheme(choice) {
    const resolved = resolveTheme(
      choice,
      typeof matchMedia !== "undefined" &&
        matchMedia("(prefers-color-scheme: dark)").matches
    );
    document.documentElement.dataset.theme = choice;
    document.documentElement.style.colorScheme = resolved;
    try {
      localStorage.setItem(THEME_KEY, choice);
    } catch {}
  }

  function applyFontSize(px) {
    document.documentElement.style.setProperty("--fs", `${px}px`);
    try {
      localStorage.setItem(FONT_SIZE_KEY, String(px));
    } catch {}
  }

  function loadSettings() {
    let theme = "system";
    let fontSize = DEFAULT_FONT_SIZE;
    let aot = false;
    try {
      theme = localStorage.getItem(THEME_KEY) || "system";
      fontSize = parseFontSize(localStorage.getItem(FONT_SIZE_KEY)) ?? DEFAULT_FONT_SIZE;
      aot = localStorage.getItem(AOT_KEY) === "1";
      layout = parseLayout(localStorage.getItem(LAYOUT_KEY));
      columns = parseColumns(localStorage.getItem(COLUMNS_KEY));
      boxSize = parseBoxSize(localStorage.getItem(BOX_SIZE_KEY));
    } catch {}
    applyTheme(theme);
    applyFontSize(fontSize);
    document.querySelectorAll('input[name="theme"]').forEach((r) => {
      r.checked = r.value === theme;
    });
    document.querySelectorAll('input[name="layout"]').forEach((r) => {
      r.checked = r.value === layout;
    });
    document.querySelectorAll('input[name="columns"]').forEach((r) => {
      r.checked = r.value === String(columns);
    });
    document.querySelectorAll('input[name="boxsize"]').forEach((r) => {
      r.checked = r.value === String(boxSize);
    });
    els.fontSize.value = fontSize;
    els.aot.checked = aot;
    applyLayout();
  }

  function applyLayout() {
    const compact = layout === "compact";
    els.list.classList.toggle("compact", compact);
    // inline, not var(): repeat(var(--n), ...) is unreliable in WebKitGTK.
    // Fixed-size boxes: N columns of exactly boxSize px (square rows set in sizeBoxes).
    els.list.style.gridTemplateColumns = compact ? `repeat(${columns}, ${boxSize}px)` : "";
    els.columnsRow.classList.toggle("hidden", !compact);
    try {
      localStorage.setItem(LAYOUT_KEY, layout);
      localStorage.setItem(COLUMNS_KEY, String(columns));
      localStorage.setItem(BOX_SIZE_KEY, String(boxSize));
    } catch {}
    renderAccounts();
  }

  async function refreshMasterStatus() {
    try {
      const has = await invoke("has_master_password");
      els.mpStatus.textContent = has
        ? "A master password is set. The vault file is encrypted and additionally locked behind it."
        : "No master password. The vault file is still encrypted at rest (a random key stored next to it), which protects against someone reading the file — but anyone who opens the app can read it.";
      els.mpSetBtn.textContent = has ? "Change master password" : "Set master password";
      els.mpRemoveBtn.classList.toggle("hidden", !has);
    } catch (e) {
      els.mpStatus.textContent = String(e);
    }
  }

  function confirmDialog(title, msg, yesLabel = "Delete", trigger = null) {
    return new Promise((resolve) => {
      els.confirmTitle.textContent = title;
      els.confirmMsg.textContent = msg;
      els.confirmYes.textContent = yesLabel;
      openNear(els.confirmModal, trigger);
      const done = (val) => {
        els.confirmModal.classList.add("hidden");
        els.confirmYes.removeEventListener("click", onYes);
        els.confirmNo.removeEventListener("click", onNo);
        resolve(val);
      };
      const onYes = () => done(true);
      const onNo = () => done(false);
      els.confirmYes.addEventListener("click", onYes);
      els.confirmNo.addEventListener("click", onNo);
    });
  }

  function makeBtn(label, cls, onClick) {
    const b = document.createElement("button");
    b.textContent = label;
    if (cls) b.className = cls;
    b.addEventListener("click", (e) => onClick(e.currentTarget));
    return b;
  }

  function placeNear(el, trigger) {
    el.style.visibility = "hidden";
    el.style.maxHeight = `${Math.max(120, window.innerHeight - 16)}px`;
    const w = el.offsetWidth;
    const h = el.offsetHeight;
    let left;
    let top;
    if (trigger && trigger.getBoundingClientRect) {
      const r = trigger.getBoundingClientRect();
      left = Math.min(Math.max(8, r.left + r.width / 2 - w / 2), Math.max(8, window.innerWidth - w - 8));
      top = r.bottom + 8;
      if (top + h > window.innerHeight - 8) {
        top = r.top - h - 8;
      }
      if (top < 8) {
        top = Math.max(8, (window.innerHeight - h) / 2);
      }
    } else {
      left = Math.max(8, (window.innerWidth - w) / 2);
      top = Math.max(8, (window.innerHeight - h) / 3);
    }
    el.style.left = `${left}px`;
    el.style.top = `${top}px`;
    el.style.visibility = "";
  }

  function openNear(overlay, trigger) {
    overlay.classList.remove("hidden");
    placeNear(overlay.querySelector(".modal-card"), trigger);
  }

  function renderAccounts() {
    const filtered = filterAccounts(accounts, els.search.value);
    els.list.textContent = "";
    if (filtered.length === 0) {
      const li = document.createElement("li");
      li.className = "empty";
      li.textContent =
        accounts.length === 0
          ? "No accounts yet. Click + to add one."
          : "No matches.";
      els.list.appendChild(li);
      sizeBoxes();
      return;
    }
    for (const a of filtered) {
      els.list.appendChild(layout === "compact" ? buildBox(a) : buildRow(a));
    }
    sizeBoxes();
  }

  // Compact boxes are fixed-size squares: rows are exactly boxSize px tall.
  // (explicit px grid-auto-rows instead of aspect-ratio — WebKitGTK mis-sizes
  // aspect-ratio grid rows after resizes, which made boxes overlap)
  function sizeBoxes() {
    els.list.style.gridAutoRows = layout === "compact" ? `${boxSize}px` : "";
  }

  function buildRow(a) {
    const li = document.createElement("li");
    li.className = "account";

    const info = document.createElement("div");
    info.className = "info";
    const name = document.createElement("div");
    name.className = "name";
    name.textContent = a.name;
    const user = document.createElement("div");
    user.className = "username";
    user.textContent = a.username + (a.url ? "  ·  " + a.url : "");
    info.appendChild(name);
    info.appendChild(user);

    const actions = document.createElement("div");
    actions.className = "actions";
    actions.appendChild(
      makeBtn("Copy Password", "primary", () => copySecret("copy_password", a.name))
    );
    actions.appendChild(
      makeBtn(copyLabelFor(a), "", () => copySecret("copy_username", a.name))
    );
    actions.appendChild(makeBtn("Edit", "", (btn) => openModal(a, btn)));
    actions.appendChild(makeBtn("Delete", "danger", (btn) => removeAccount(a.name, btn)));

    li.appendChild(info);
    li.appendChild(actions);
    return li;
  }

  function iconBtn(icon, title, onClick) {
    const b = document.createElement("button");
    b.type = "button";
    b.title = title;
    b.setAttribute("aria-label", title);
    b.innerHTML = icon;
    b.addEventListener("click", (e) => {
      e.stopPropagation();
      onClick(e.currentTarget);
    });
    return b;
  }

  // Compact mode: a square box with just the name (initials if it doesn't fit)
  // and three icon buttons that ease in on hover; the ▾ opens Edit/Delete.
  function buildBox(a) {
    const li = document.createElement("li");
    li.className = "account box";

    const name = document.createElement("div");
    name.className = "name";
    name.textContent = a.name;
    li.appendChild(name);

    const actions = document.createElement("div");
    actions.className = "actions";
    actions.appendChild(iconBtn(ICON_KEY, "Copy password", () => copySecret("copy_password", a.name)));
    actions.appendChild(iconBtn(ICON_USER, copyLabelFor(a), () => copySecret("copy_username", a.name)));
    actions.appendChild(iconBtn(ICON_CHEVRON, "Edit or delete…", (btn) => openBoxMenu(a, btn)));
    li.appendChild(actions);

    els.list.appendChild(li);
    // swap to initials when the full name overflows the box
    name.textContent = boxLabel(a.name, name.scrollWidth <= name.clientWidth);
    return li;
  }

  function openBoxMenu(a, trigger) {
    boxAccount = a;
    boxTrigger = trigger;
    els.boxBackdrop.classList.remove("hidden");
    els.boxMenu.classList.remove("hidden");
    placeNear(els.boxMenu, trigger);
  }

  function closeBoxMenu() {
    els.boxMenu.classList.add("hidden");
    els.boxBackdrop.classList.add("hidden");
  }

  async function copySecret(cmd, name) {
    try {
      const ttl = await invoke(cmd, { name });
      toast(copyToastMessage(cmd, ttl));
    } catch (e) {
      console.error("copy failed:", e);
      toast(String(e));
    }
  }

  async function removeAccount(name, trigger) {
    const ok = await confirmDialog("Delete account?", `Delete "${name}"? This cannot be undone.`, "Delete", trigger);
    if (!ok) return;
    try {
      await invoke("delete_account", { name });
      toast(`Deleted ${name}`);
      await refresh();
    } catch (e) {
      toast(String(e));
    }
  }

  function openModal(account, trigger) {
    editing = account ? account.name : null;
    els.formTitle.textContent = account ? "Edit account" : "Add account";
    els.fName.value = account ? account.name : "";
    els.fUser.value = account ? account.username : "";
    els.fUrl.value = account ? account.url : "";
    els.fPass.value = "";
    els.fPass.type = "password";
    els.fPassToggle.innerHTML = ICON_EYE;
    els.fPass.placeholder = account ? "Leave blank to keep current password" : "Password";
    els.fNotes.value = "";
    els.formError.textContent = "";
    openNear(els.modal, trigger || els.addBtn);
    els.fName.focus();
  }

  function closeModal() {
    els.modal.classList.add("hidden");
    els.formError.textContent = "";
  }

  async function saveAccount() {
    els.formError.textContent = "";
    const entry = buildEntry({
      name: els.fName.value,
      username: els.fUser.value,
      password: els.fPass.value,
      url: els.fUrl.value,
      notes: els.fNotes.value,
    });
    if (!entry.name) {
      els.formError.textContent = "Name is required.";
      return;
    }
    try {
      if (editing) {
        await invoke("update_account", { oldName: editing, entry });
      } else {
        await invoke("add_account", { entry });
      }
      closeModal();
      await refresh();
      toast(editing ? "Account updated" : "Account added");
    } catch (e) {
      els.formError.textContent = String(e);
    }
  }

  async function doUnlock(master) {
    setBusy(true);
    try {
      await invoke("unlock", { master: master || null });
      els.master.value = "";
      els.confirm.value = "";
      await refresh();
    } catch (e) {
      els.lockError.textContent = String(e);
    } finally {
      setBusy(false);
    }
  }

  async function unlock() {
    els.lockError.textContent = "";
    const master = els.master.value;
    if (!master) {
      els.lockError.textContent = "Enter the master password.";
      return;
    }
    const setup = els.confirmRow.style.display !== "none";
    if (setup && master !== els.confirm.value) {
      els.lockError.textContent = "Passwords do not match.";
      return;
    }
    await doUnlock(master);
  }

  async function saveMasterPassword() {
    els.mpError.textContent = "";
    const nw = els.mpNew.value;
    if (!nw) {
      els.mpError.textContent = "Enter a new master password.";
      return;
    }
    if (nw !== els.mpConfirm.value) {
      els.mpError.textContent = "Passwords do not match.";
      return;
    }
    try {
      await invoke("set_master_password", { newMaster: nw });
      els.mpModal.classList.add("hidden");
      els.mpNew.value = "";
      els.mpConfirm.value = "";
      toast("Master password saved");
      await refreshMasterStatus();
    } catch (e) {
      els.mpError.textContent = String(e);
    }
  }

  async function removeMasterPassword() {
    const ok = await confirmDialog(
      "Remove master password?",
      "The vault will stay encrypted at rest, but the app will open without a password from now on.",
      "Remove",
      els.mpRemoveBtn
    );
    if (!ok) return;
    try {
      await invoke("set_master_password", { newMaster: null });
      toast("Master password removed");
      await refreshMasterStatus();
    } catch (e) {
      toast(String(e));
    }
  }

  async function refresh() {
    const unlocked = await invoke("is_unlocked");
    showScreen(screenFor(unlocked) === "main");
    if (unlocked) {
      const hasMaster = await invoke("has_master_password");
      els.logoutBtn.classList.toggle("hidden", !hasMaster);
      accounts = await invoke("list_accounts");
      accounts.sort((a, b) => a.name.localeCompare(b.name));
      renderAccounts();
    }
  }

  loadSettings();

  const needsSetup = await invoke("needs_setup");
  els.confirmRow.style.display = needsSetup ? "" : "none";
  els.skipPwBtn.classList.toggle("hidden", !needsSetup);
  els.lockTitle.textContent = needsSetup ? "Create a master password" : "Unlock ClipVault";
  const ttl0 = await invoke("get_clipboard_ttl");
  els.ttl.value = ttl0;
  els.ttlOff.checked = ttl0 === 0;
  els.ttl.disabled = ttl0 === 0;

  if (!needsSetup && !(await invoke("has_master_password"))) {
    await invoke("unlock", { master: null });
  }

  try {
    if (els.aot.checked) await invoke("set_always_on_top", { on: true });
  } catch (e) {
    console.error("always-on-top failed:", e);
  }

  els.unlockBtn.addEventListener("click", unlock);
  els.skipPwBtn.addEventListener("click", () => doUnlock(null));
  els.master.addEventListener("keydown", (e) => {
    if (e.key === "Enter") unlock();
  });
  els.confirm.addEventListener("keydown", (e) => {
    if (e.key === "Enter") unlock();
  });
  els.masterToggle.addEventListener("click", () => togglePw(els.master, els.masterToggle));
  els.search.addEventListener("input", renderAccounts);
  els.addBtn.addEventListener("click", (e) => openModal(null, e.currentTarget));
  els.settingsBtn.addEventListener("click", () => {
    showMain("settings");
    refreshMasterStatus();
  });
  els.backBtn.addEventListener("click", () => showMain("list"));
  els.logoutBtn.addEventListener("click", async () => {
    await invoke("lock");
    await refresh();
  });
  els.saveBtn.addEventListener("click", saveAccount);
  els.cancelBtn.addEventListener("click", closeModal);
  els.mpSetBtn.addEventListener("click", () => {
    els.mpError.textContent = "";
    els.mpNew.value = "";
    els.mpConfirm.value = "";
    openNear(els.mpModal, els.mpSetBtn);
    els.mpNew.focus();
  });
  els.mpRemoveBtn.addEventListener("click", removeMasterPassword);
  els.mpSave.addEventListener("click", saveMasterPassword);
  els.mpCancel.addEventListener("click", () => els.mpModal.classList.add("hidden"));
  els.mpNewToggle.addEventListener("click", () => togglePw(els.mpNew, els.mpNewToggle));
  els.fGenBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    const willOpen = els.genMenu.classList.contains("hidden");
    els.genMenu.classList.toggle("hidden");
    if (willOpen) placeNear(els.genMenu, els.fGenBtn);
  });
  [els.gLower, els.gUpper, els.gNum, els.gSym].forEach((cb) => {
    cb.addEventListener("change", () => {
      const any = [els.gLower, els.gUpper, els.gNum, els.gSym].some((c) => c.checked);
      if (!any) {
        cb.checked = true;
        toast("Select at least one character type");
      }
    });
  });
  els.gLen.addEventListener("input", () => {
    els.gLenVal.textContent = els.gLen.value;
  });
  els.gGo.addEventListener("click", () => {
    const pw = generatePassword({
      length: Number(els.gLen.value),
      lower: els.gLower.checked,
      upper: els.gUpper.checked,
      numbers: els.gNum.checked,
      symbols: els.gSym.checked,
    });
    if (pw === null) {
      toast("Select at least one character type");
      return;
    }
    els.fPass.value = pw;
    els.genMenu.classList.add("hidden");
    toast(`Generated a ${pw.length}-character password`);
  });
  document.addEventListener("click", (e) => {
    if (!els.genMenu.classList.contains("hidden") && !els.genMenu.contains(e.target)) {
      els.genMenu.classList.add("hidden");
    }
    if (!els.boxMenu.classList.contains("hidden") && !els.boxMenu.contains(e.target)) {
      closeBoxMenu();
    }
  });
  els.fPassToggle.addEventListener("click", async () => {
    if (editing && els.fPass.value === "") {
      try {
        els.fPass.value = await invoke("reveal_password", { name: editing });
      } catch (e) {
        toast(String(e));
        return;
      }
    }
    togglePw(els.fPass, els.fPassToggle);
  });
  document.querySelectorAll('input[name="theme"]').forEach((r) => {
    r.addEventListener("change", () => applyTheme(r.value));
  });
  document.querySelectorAll('input[name="layout"]').forEach((r) => {
    r.addEventListener("change", () => {
      layout = parseLayout(r.value);
      applyLayout();
    });
  });
  document.querySelectorAll('input[name="columns"]').forEach((r) => {
    r.addEventListener("change", () => {
      columns = parseColumns(r.value);
      applyLayout();
    });
  });
  document.querySelectorAll('input[name="boxsize"]').forEach((r) => {
    r.addEventListener("change", () => {
      boxSize = parseBoxSize(r.value);
      applyLayout();
    });
  });
  // the transparent backdrop guarantees "click outside closes" even where the
  // menu overlaps a box (the topmost element would otherwise eat the click)
  els.boxBackdrop.addEventListener("click", closeBoxMenu);
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeBoxMenu();
  });
  els.bmEdit.addEventListener("click", () => {
    closeBoxMenu();
    if (boxAccount) openModal(boxAccount, boxTrigger);
  });
  els.bmDelete.addEventListener("click", () => {
    closeBoxMenu();
    if (boxAccount) removeAccount(boxAccount.name, boxTrigger);
  });
  window.addEventListener("resize", () => renderAccounts());
  els.fontSave.addEventListener("click", () => {
    const n = parseFontSize(els.fontSize.value);
    if (n === null) {
      toast(`Font size must be between ${MIN_FONT_SIZE} and ${MAX_FONT_SIZE} px`);
      return;
    }
    applyFontSize(n);
    toast(`Font size set to ${n}px`);
  });
  els.aot.addEventListener("change", async () => {
    try {
      localStorage.setItem(AOT_KEY, els.aot.checked ? "1" : "0");
    } catch {}
    try {
      await invoke("set_always_on_top", { on: els.aot.checked });
    } catch (e) {
      toast(String(e));
    }
  });
  document.querySelectorAll(".modal-overlay").forEach((ov) => {
    ov.addEventListener("click", (e) => {
      if (e.target === ov) ov.classList.add("hidden");
    });
  });
  els.ttlOff.addEventListener("change", async () => {
    els.ttl.disabled = els.ttlOff.checked;
    try {
      await invoke("set_clipboard_ttl", { ttlSecs: els.ttlOff.checked ? 0 : Number(els.ttl.value) || 30 });
      toast(
        els.ttlOff.checked
          ? "Auto-clear disabled — clipboard keeps the copied value"
          : `Clipboard clear time set to ${els.ttl.value}s`
      );
    } catch (e) {
      toast(String(e));
    }
  });
  els.ttlSave.addEventListener("click", async () => {
    const n = parseTtl(els.ttl.value);
    if (n === null) {
      toast(`TTL must be between 0 and ${MAX_TTL} seconds`);
      return;
    }
    await invoke("set_clipboard_ttl", { ttlSecs: n });
    toast(`Clipboard clear time set to ${n}s`);
  });

  await refresh();
}

if (typeof document !== "undefined" && typeof window !== "undefined" && window.__TAURI__) {
  init();
}
