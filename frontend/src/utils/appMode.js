import { useSyncExternalStore } from 'react';

// "normal" = the usual Work Tracker (money you receive); "casual" = the Casual Workers side (money you pay out).
const KEY = 'wt_mode';
const listeners = new Set();

export const getMode = () => {
  try {
    return localStorage.getItem(KEY) === 'casual' ? 'casual' : 'normal';
  } catch (e) {
    return 'normal';
  }
};

export const setMode = (mode) => {
  try {
    localStorage.setItem(KEY, mode === 'casual' ? 'casual' : 'normal');
  } catch (e) {
    /* ignore */
  }
  listeners.forEach((l) => l());
};

const subscribe = (callback) => {
  listeners.add(callback);
  const onStorage = (e) => { if (e.key === KEY) callback(); };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(callback);
    window.removeEventListener('storage', onStorage);
  };
};

export const useAppMode = () => useSyncExternalStore(subscribe, getMode, () => 'normal');