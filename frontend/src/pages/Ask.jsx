import { useState } from 'react';
import { Sparkles, Copy } from 'lucide-react';
import api from '../api/axios';
import { useToast } from '../context/ToastContext.jsx';

const EXAMPLES = [
  'How much does DTE owe me?',
  'How much did DTE owe me in November?',
  'Who owes me the most?',
  'How much did I earn last month?',
  'How much did I spend on materials this month?',
  'How many visits did I do this week?',
  'How much do I owe casuals?',
];

// Type a question in plain English and get the answer from your own records.
export default function Ask() {
  const toast = useToast();
  const [question, setQuestion] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [answers, setAnswers] = useState([]);

  const ask = async (text) => {
    const q = String(text !== undefined ? text : question).trim();
    if (!q) return;
    setBusy(true);
    setError('');
    try {
      const { data } = await api.post('/ask', { question: q });
      setAnswers((prev) => [{ ...data, id: Date.now() }, ...prev].slice(0, 10));
      setQuestion('');
    } catch (err) {
      setError(err.response?.data?.message || 'Could not answer that. Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  };

  const copy = async (a) => {
    const text = [a.answer, ...(a.lines || []).filter((l) => l.value).map((l) => `${l.label}: ${l.value}`)].join('\n');
    try {
      await navigator.clipboard.writeText(text);
      toast.success('Copied');
    } catch (e) {
      toast.error('Could not copy');
    }
  };

  return (
    <div className="space-y-4 max-w-2xl" data-ask-page="1">
      <div className="text-sm text-slate-500">Ask in plain words, for example how much a client owes, what you earned or spent, or how many visits you made. Answers come from your own records.</div>

      <form onSubmit={(e) => { e.preventDefault(); ask(); }} className="flex gap-2">
        <input
          className="input flex-1"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="e.g. How much did DTE owe me in November?"
          maxLength={300}
          data-ask-input="1"
        />
        <button disabled={busy || !question.trim()} className="btn-primary flex items-center gap-1.5" data-ask-go="1">
          <Sparkles size={15} /> {busy ? 'Looking...' : 'Ask'}
        </button>
      </form>

      <div className="flex flex-wrap gap-2">
        {EXAMPLES.map((e) => (
          <button key={e} type="button" onClick={() => ask(e)} disabled={busy} className="px-3 py-1 rounded-full text-xs border border-slate-200 bg-white text-slate-600 hover:bg-slate-50" data-ask-example="1">
            {e}
          </button>
        ))}
      </div>

      {error && <div className="text-sm bg-red-50 text-red-600 rounded-lg px-3 py-2">{error}</div>}

      {answers.map((a) => (
        <div key={a.id} className="card space-y-2" data-ask-answer="1">
          <div className="text-xs text-slate-400">{a.question}</div>
          <div className="text-base font-semibold text-ink-900" data-ask-text="1">{a.answer}</div>
          {a.lines && a.lines.length > 0 && (
            <div className="space-y-1 pt-1">
              {a.lines.map((l, i) => (
                <div key={`${l.label}-${i}`} className="flex justify-between gap-3 text-sm">
                  {a.help ? (
                    <button type="button" onClick={() => ask(l.label)} className="text-brand-600 text-left hover:underline">{l.label}</button>
                  ) : (
                    <>
                      <span className="text-slate-600">{l.label}</span>
                      <span className="font-medium text-ink-900 whitespace-nowrap">{l.value}</span>
                    </>
                  )}
                </div>
              ))}
            </div>
          )}
          {!a.help && (
            <button type="button" onClick={() => copy(a)} className="text-xs text-slate-400 hover:text-slate-600 flex items-center gap-1"><Copy size={12} /> Copy answer</button>
          )}
        </div>
      ))}
    </div>
  );
}