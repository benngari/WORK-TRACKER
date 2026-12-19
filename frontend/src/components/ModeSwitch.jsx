import { useNavigate } from 'react-router-dom';
import { setMode, useAppMode } from '../utils/appMode.js';

// A two-part switch: Normal (clients and money in) or Casuals (people you pay).
export default function ModeSwitch({ onDone }) {
  const mode = useAppMode();
  const navigate = useNavigate();

  const go = (next) => {
    if (next === mode) return;
    setMode(next);
    navigate(next === 'casual' ? '/casuals' : '/');
    if (onDone) onDone();
  };

  const seg = (active, amber) =>
    `flex-1 py-1.5 rounded-md text-xs font-semibold transition-colors ${
      active ? (amber ? 'bg-amber-500 text-white' : 'bg-brand-600 text-white') : 'text-slate-300 hover:text-white'
    }`;

  return (
    <div className="flex gap-1 bg-white/5 rounded-lg p-1" role="group" aria-label="Switch mode" data-mode-switch="1">
      <button type="button" onClick={() => go('normal')} className={seg(mode === 'normal', false)} data-mode="normal" aria-pressed={mode === 'normal'}>
        Normal
      </button>
      <button type="button" onClick={() => go('casual')} className={seg(mode === 'casual', true)} data-mode="casual" aria-pressed={mode === 'casual'}>
        Casuals
      </button>
    </div>
  );
}