const { invoke } = window.__TAURI__.core;

const $ = (id) => document.getElementById(id);

const els = {
  lockScreen: $("lock-screen"),
  mainScreen: $("main-screen"),
  lockTitle: $("lock-title"),
  master: $("master-password"),
  confirmRow: $("confirm-row"),
  confirm: $("master-confirm"),
  unlockBtn: $("unlock-btn"),
  lockError: $("lock-error"),
  search: $("search"),
  list: $("account-list"),
  addBtn: $("add-btn"),
  lockBtn: $("lock-btn"),
  ttl: $("ttl"),
  ttlSave: $("ttl-save"),
  modal: $("modal"),
  formTitle: $("form-title"),
  fName: $("f-name"),
  fUser: $("f-user"),
  fPass: $("f-pass"),
  fUrl: $("f-url"),
  fNotes: $("f-notes"),
  saveBtn: $("save-btn"),
  cancelBtn: $("cancel-btn"),
  formError: $("form-error"),
  toast: $("toast"),
};

let accounts = [];
let editing = null;
let toastTimer = null;

function toast(msg, ms = 2600) {
  els.toast.textContent = msg;
  els.toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => els.toast.classList.remove("show"), ms);
}

function showScreen(unlocked) {
  els.lockScreen.classList.toggle("hidden", unlocked);
  els.mainScreen.classList.toggle("hidden", !unlocked);
}

function makeBtn(label, cls, onClick) {
  const b = document.createElement("button");
  b.textContent = label;
  if (cls) b.className = cls;
  b.addEventListener("click", onClick);
  return b;
}

function renderAccounts() {
  const q = els.search.value.trim().toLowerCase();
  els.list.textContent = "";
  const filtered = accounts.filter(
    (a) =>
      !q ||
      a.name.toLowerCase().includes(q) ||
      a.username.toLowerCase().includes(q)
  );
  if (filtered.length === 0) {
    const li = document.createElement("li");
    li.className = "empty";
    li.textContent =
      accounts.length === 0 ? "No accounts yet. Click + to add one." : "No matches.";
    els.list.appendChild(li);
    return;
  }
  for (const a of filtered) {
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
      makeBtn("Copy PW", "primary", () => copySecret("copy_password", a.name))
    );
    actions.appendChild(
      makeBtn("Copy user", "", () => copySecret("copy_username", a.name))
    );
    actions.appendChild(makeBtn("Edit", "", () => openModal(a)));
    actions.appendChild(makeBtn("Delete", "danger", () => removeAccount(a.name)));

    li.appendChild(info);
    li.appendChild(actions);
    els.list.appendChild(li);
  }
}

async function copySecret(cmd, name) {
  try {
    const ttl = await invoke(cmd, { name });
    const what = cmd === "copy_password" ? "password" : "username";
    toast(`Copied ${what} — clipboard clears in ${ttl}s`);
  } catch (e) {
    toast(String(e));
  }
}

async function removeAccount(name) {
  if (!confirm(`Delete "${name}"? This cannot be undone.`)) return;
  try {
    await invoke("delete_account", { name });
    toast(`Deleted ${name}`);
    await refresh();
  } catch (e) {
    toast(String(e));
  }
}

function openModal(account) {
  editing = account ? account.name : null;
  els.formTitle.textContent = account ? "Edit account" : "Add account";
  els.fName.value = account ? account.name : "";
  els.fUser.value = account ? account.username : "";
  els.fUrl.value = account ? account.url : "";
  els.fPass.value = "";
  els.fPass.placeholder = account ? "Leave blank to keep current password" : "Password";
  els.fNotes.value = "";
  els.formError.textContent = "";
  els.modal.classList.remove("hidden");
  els.fName.focus();
}

function closeModal() {
  els.modal.classList.add("hidden");
  els.formError.textContent = "";
}

async function saveAccount() {
  els.formError.textContent = "";
  const entry = {
    name: els.fName.value.trim(),
    username: els.fUser.value.trim(),
    password: els.fPass.value,
    url: els.fUrl.value.trim(),
    notes: els.fNotes.value.trim(),
  };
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
  try {
    await invoke("unlock", { master });
    els.master.value = "";
    els.confirm.value = "";
    await refresh();
  } catch (e) {
    els.lockError.textContent = String(e);
  }
}

async function refresh() {
  const unlocked = await invoke("is_unlocked");
  showScreen(unlocked);
  if (unlocked) {
    accounts = await invoke("list_accounts");
    accounts.sort((a, b) => a.name.localeCompare(b.name));
    renderAccounts();
  }
}

async function init() {
  const needsSetup = await invoke("needs_setup");
  els.confirmRow.style.display = needsSetup ? "" : "none";
  els.lockTitle.textContent = needsSetup ? "Create a master password" : "Unlock ClipVault";
  els.ttl.value = await invoke("get_clipboard_ttl");

  els.unlockBtn.addEventListener("click", unlock);
  els.master.addEventListener("keydown", (e) => {
    if (e.key === "Enter") unlock();
  });
  els.confirm.addEventListener("keydown", (e) => {
    if (e.key === "Enter") unlock();
  });
  els.search.addEventListener("input", renderAccounts);
  els.addBtn.addEventListener("click", () => openModal(null));
  els.lockBtn.addEventListener("click", async () => {
    await invoke("lock");
    await refresh();
  });
  els.saveBtn.addEventListener("click", saveAccount);
  els.cancelBtn.addEventListener("click", closeModal);
  els.ttlSave.addEventListener("click", async () => {
    const n = Number(els.ttl.value);
    if (!Number.isFinite(n) || n < 0 || n > 3600) {
      toast("TTL must be between 0 and 3600 seconds");
      return;
    }
    await invoke("set_clipboard_ttl", { ttlSecs: Math.round(n) });
    toast(`Clipboard clear time set to ${Math.round(n)}s`);
  });

  await refresh();
}

init();
