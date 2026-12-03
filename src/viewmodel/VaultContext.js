// ViewModel layer: app state + actions. UI components consume this context and
// never touch the VaultStore/clipboard directly. Auto-lock timer lives here.
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { VaultStore } from "../data/vault";
import { copyWithTtl } from "../service/clipboard";
import { clampTtl, clampAutoLock, parseFontSize, copyLabelFor } from "../model";

const Ctx = createContext(null);

export function VaultProvider({ children }) {
  const storeRef = useRef(null);
  if (!storeRef.current) storeRef.current = new VaultStore();
  const store = storeRef.current;

  const [unlocked, setUnlocked] = useState(false);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [accounts, setAccounts] = useState([]);
  const [settings, setSettings] = useState(store.getSettings());
  const [view, setView] = useState("home"); // home | settings | account
  const [editing, setEditing] = useState(null); // account being edited or null
  const [activity, setActivity] = useState(0); // bump to reset the auto-lock timer

  const touch = useCallback(() => setActivity((a) => a + 1), []);

  useEffect(() => {
    store.open(null).then(
      (r) => {
        setNeedsSetup(r.created);
        if (!store.hasMaster()) {
          setUnlocked(true);
          setAccounts(store.listAccounts());
          setSettings(store.getSettings());
        } else {
          setUnlocked(false);
        }
      },
      (e) => setError(String(e.message || e))
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // auto-lock after idle timeout (0 = disabled)
  useEffect(() => {
    if (!unlocked || settings.autoLockSecs === 0) return;
    const t = setTimeout(() => {
      store.lock();
      setUnlocked(false);
      setAccounts([]);
      setView("home");
    }, clampAutoLock(settings.autoLockSecs) * 1000);
    return () => clearTimeout(t);
  }, [unlocked, settings.autoLockSecs, activity]); // eslint-disable-line react-hooks/exhaustive-deps

  const refreshAccounts = useCallback(() => {
    setAccounts(store.listAccounts());
    setSettings(store.getSettings());
  }, []);

  const unlock = useCallback(async (master) => {
    setBusy(true);
    setError("");
    try {
      await store.open(master || null);
      setUnlocked(true);
      setNeedsSetup(false); // vault now exists — never show "create vault" again
      refreshAccounts();
      touch();
    } catch (e) {
      setError(String(e.message || e));
    } finally {
      setBusy(false);
    }
  }, []);

  const createVault = useCallback(async (master) => {
    // first run: master may be empty string -> no master password
    return unlock(master);
  }, [unlock]);

  const lock = useCallback(() => {
    store.lock();
    setUnlocked(false);
    setAccounts([]);
    setView("home");
    setEditing(null);
  }, []);

  const addAccount = useCallback(async (entry) => {
    await store.add(entry);
    refreshAccounts();
    touch();
  }, []);

  const updateAccount = useCallback(async (oldName, entry) => {
    await store.update(oldName, entry);
    refreshAccounts();
    touch();
  }, []);

  const deleteAccount = useCallback(async (name) => {
    store.remove(name);
    refreshAccounts();
    touch();
  }, []);

  // The one-click copy path: the password never enters React state (W-08).
  const copySecret = useCallback(async (name, usernameOnly) => {
    const secret = await store.readSecret(name, usernameOnly);
    await copyWithTtl(secret, clampTtl(settings.ttl));
    touch();
    return clampTtl(settings.ttl);
  }, [settings.ttl]);

  const readPassword = useCallback(async (name) => {
    const pw = await store.readSecret(name, false);
    touch();
    return pw;
  }, []);

  const saveSettings = useCallback((patch) => {
    if (patch.fontSize !== undefined) {
      const n = parseFontSize(patch.fontSize);
      if (n === null) throw new Error(`font size must be ${10}-${42} px`);
      patch = { ...patch, fontSize: n };
    }
    if (patch.ttl !== undefined) patch = { ...patch, ttl: clampTtl(patch.ttl) };
    if (patch.autoLockSecs !== undefined) patch = { ...patch, autoLockSecs: clampAutoLock(patch.autoLockSecs) };
    store.saveSettings(patch);
    setSettings(store.getSettings());
    touch();
  }, []);

  const setMaster = useCallback(async (master) => { await store.setMaster(master); setSettings(store.getSettings()); }, []);
  const changeMaster = useCallback(async (o, n) => { await store.changeMaster(o, n); }, []);
  const removeMaster = useCallback(async (master) => { await store.removeMaster(master); setSettings(store.getSettings()); }, []);

  const value = useMemo(() => ({
    unlocked, needsSetup, busy, error, accounts, settings, view,
    setView, editing, setEditing,
    unlock, createVault, lock, addAccount, updateAccount, deleteAccount,
    copySecret, readPassword, saveSettings, setMaster, changeMaster, removeMaster,
    hasMaster: () => store.hasMaster(),
    copyLabelFor, setError,
  }), [unlocked, needsSetup, busy, error, accounts, settings, view, editing]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useVault() {
  return useContext(Ctx);
}
