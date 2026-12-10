import { useEffect, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { getCurrency } from '../utils/format.js';

const KEY = 'wt_hide_amounts';
const CLASS = 'hide-amounts';
const STYLE_ID = 'wt-hide-amounts-style';
const SKIP = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'INPUT', 'SELECT', 'OPTION', 'NOSCRIPT']);

// The blurring is only a style rule. It applies to anything marked data-money while the page has the hide-amounts class.
function addStyle() {
  if (document.getElementById(STYLE_ID)) return;
  const s = document.createElement('style');
  s.id = STYLE_ID;
  s.textContent =
    `html.${CLASS} [data-money], html.${CLASS} .recharts-wrapper { filter: blur(7px); user-select: none; transition: filter .15s; }` +
    ` @media print { html.${CLASS} [data-money], html.${CLASS} .recharts-wrapper { filter: none; } }`;
  document.head.appendChild(s);
}

const moneyPattern = () => new RegExp(`${getCurrency().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s?-?\\d`);

// Finds every piece of text that shows an amount (like "KES 1,500") and marks the element holding it.
// Nothing in the page is moved or rewritten, so the screens keep working exactly as before.
function mark(node, pattern) {
  if (!node) return;
  if (node.nodeType === 3) {
    const el = node.parentElement;
    if (el && !SKIP.has(el.tagName) && !el.hasAttribute('data-money') && pattern.test(node.nodeValue)) el.setAttribute('data-money', '1');
    return;
  }
  if (node.nodeType !== 1 || SKIP.has(node.tagName)) return;
  const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
  let t = walker.nextNode();
  while (t) {
    mark(t, pattern);
    t = walker.nextNode();
  }
}

let observer = null;
function watch() {
  mark(document.body, moneyPattern());
  observer = new MutationObserver((records) => {
    const pattern = moneyPattern();
    records.forEach((r) => {
      if (r.type === 'characterData') mark(r.target, pattern);
      else r.addedNodes.forEach((n) => mark(n, pattern));
    });
  });
  observer.observe(document.body, { childList: true, characterData: true, subtree: true });
}
function unwatch() {
  if (observer) observer.disconnect();
  observer = null;
}

const read = () => {
  try { return localStorage.getItem(KEY) === '1'; } catch (e) { return false; }
};

// remembered from last time, so amounts stay hidden after a reload
addStyle();
if (read()) document.documentElement.classList.add(CLASS);

// One tap on the eye blurs every amount on screen; tap again to show them.
export default function HideAmountsButton() {
  const [hidden, setHidden] = useState(read);

  useEffect(() => {
    addStyle();
    document.documentElement.classList.toggle(CLASS, hidden);
    try { localStorage.setItem(KEY, hidden ? '1' : '0'); } catch (e) { /* the choice still applies for this visit */ }
    if (hidden) watch();
    return () => unwatch();
  }, [hidden]);

  const label = hidden ? 'Show amounts' : 'Hide amounts';
  return (
    <button
      type="button"
      onClick={() => setHidden((h) => !h)}
      className="text-slate-400 hover:text-brand-600 transition-colors p-1"
      title={label}
      aria-label={label}
      aria-pressed={hidden}
      data-hide-amounts="1"
    >
      {hidden ? <EyeOff size={19} /> : <Eye size={19} />}
    </button>
  );
}