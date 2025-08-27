import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';

type Phase = 'idle' | 'playing' | 'finished';

type LetterStatus = 'correct' | 'present' | 'absent';
type Guess = { text: string; status: LetterStatus[] };

const WORDS: Record<number, string[]> = {
  4: ['MINT', 'CODE', 'NODE', 'GAME', 'PLAY', 'WARP', 'HASH'],
  5: ['CHAIN', 'BLOCK', 'DOJOS', 'STARK', 'KATAN', 'TORII', 'WORLD', 'CODES'],
  6: ['CAIROX', 'WALLET', 'BUNDLE', 'REACTS', 'MINERS', 'GAMESY'],
  7: ['EXECUTE', 'CONTRACT', 'ACCOUNT', 'PROGRAM', 'NETWORK'],
  8: ['DEFIWARS', 'BACKBONE', 'SANDBOXE', 'ROLLUPSS'],
};

export function App() {
  const [phase, setPhase] = useState<Phase>('idle');
  const [wordLen, setWordLen] = useState<number>(5);
  const [maxAttempts, setMaxAttempts] = useState<number>(6);
  const [solution, setSolution] = useState<string>('');
  const [guesses, setGuesses] = useState<Guess[]>([]);
  const [current, setCurrent] = useState<string>('');

  const [best, setBest] = useState<number>(Number(localStorage.getItem('wgBest') || '0'));
  const [last, setLast] = useState<number>(Number(localStorage.getItem('wgLast') || '0'));
  const [lastWin, setLastWin] = useState<boolean>(localStorage.getItem('wgLastWin') === 'true');
  const [history, setHistory] = useState<number[]>(() => {
    try { return JSON.parse(localStorage.getItem('wgHistory') || '[]'); } catch { return []; }
  });
  const [isConnected, setIsConnected] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setIsConnected(false), 100);
    return () => clearTimeout(t);
  }, []);

  const persist = (lastVal: number, bestVal: number, historyVals: number[], win: boolean) => {
    localStorage.setItem('wgLast', String(lastVal));
    localStorage.setItem('wgBest', String(bestVal));
    localStorage.setItem('wgLastWin', String(win));
    localStorage.setItem('wgHistory', JSON.stringify(historyVals));
  };

  const pickSolution = (len: number) => {
    const list = WORDS[len] || WORDS[5];
    return list[Math.floor(Math.random() * list.length)];
  };

  const startOnChain = async (len: number) => {
    // TODO: call IActions.start_game(word_len=len)
  };
  const endOnChain = async (attempts: number, win: boolean) => {
    // TODO: call IActions.submit_result(attempts=attempts, win=win)
  };

  const start = useCallback(async () => {
    const len = Math.max(4, Math.min(8, wordLen));
    await startOnChain(len);
    setSolution(pickSolution(len));
    setGuesses([]);
    setCurrent('');
    setPhase('playing');
  }, [wordLen]);

  const scoreGuess = (guess: string, answer: string): LetterStatus[] => {
    const res: LetterStatus[] = Array(guess.length).fill('absent');
    const a = answer.split('');
    const used = Array(a.length).fill(false);
    // first pass: correct
    for (let i = 0; i < guess.length; i++) {
      if (guess[i] === a[i]) { res[i] = 'correct'; used[i] = true; }
    }
    // second: present
    for (let i = 0; i < guess.length; i++) {
      if (res[i] !== 'absent') continue;
      const idx = a.findIndex((ch, j) => !used[j] && ch === guess[i]);
      if (idx >= 0) { res[i] = 'present'; used[idx] = true; }
    }
    return res;
  };

  const gameOver = useCallback(async (win: boolean) => {
    const attempts = win ? guesses.length : Math.min(guesses.length, maxAttempts);
    await endOnChain(attempts, win);
    setPhase('finished');
    const newLast = attempts;
    const newBest = win && (best === 0 || attempts < best) ? attempts : best;
    const newHistory = [...history, newLast].slice(-10);
    setLast(newLast);
    setBest(newBest);
    setLastWin(win);
    setHistory(newHistory);
    persist(newLast, newBest, newHistory, win);
  }, [best, history, guesses, maxAttempts]);

  const onKey = useCallback((e: KeyboardEvent) => {
    if (phase !== 'playing') return;
    const key = e.key;
    if (key === 'Backspace') {
  setCurrent((s: string) => s.slice(0, -1));
    } else if (key === 'Enter') {
  setGuesses((gs: Guess[]) => {
        const g = current.toUpperCase();
        if (g.length !== solution.length) return gs;
        const status = scoreGuess(g, solution);
        const next = [...gs, { text: g, status }];
        const win = g === solution;
        if (win) setTimeout(() => gameOver(true), 0);
        else if (next.length >= maxAttempts) setTimeout(() => gameOver(false), 0);
        setCurrent('');
        return next;
      });
    } else if (/^[a-z]$/i.test(key)) {
  setCurrent((s: string) => {
        const next = (s + key.toUpperCase()).slice(0, solution.length);
        return next;
      });
    }
  }, [phase, current, solution, maxAttempts, gameOver]);

  useEffect(() => {
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onKey]);

  const reset = useCallback(() => {
    setPhase('idle');
    setSolution('');
    setGuesses([]);
    setCurrent('');
  }, []);

  const color = useMemo(() => {
    if (phase === 'playing') return '#16a34a';
    if (phase === 'finished') return '#0ea5e9';
    return '#334155';
  }, [phase]);

  const tileBg = (s: LetterStatus) => s === 'correct' ? '#16a34a' : s === 'present' ? '#f59e0b' : '#1f2937';

  const rows = useMemo(() => {
    const emptyRows = Array(Math.max(0, maxAttempts - guesses.length)).fill(null);
  return [...guesses.map((g: Guess) => g.text.padEnd(solution.length, ' ')), current.padEnd(solution.length, ' '), ...emptyRows.map(() => ''.padEnd(solution.length, ' '))].slice(0, maxAttempts);
  }, [guesses, current, solution, maxAttempts]);

  return (
    <div className="container">
      <h1>Word Guess (Dojo)</h1>
      <p className="sub">Guess the hidden word in {maxAttempts} tries. Best attempts (lower is better) are saved on-chain when connected.</p>

      {!isConnected && (
        <div className="status offline">
          <span>🔴 Offline Mode - Scores saved locally</span>
        </div>
      )}

      <div className="panel" style={{ background: color }}>
        {phase === 'idle' && (
          <div style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            <div className="msg" style={{ marginBottom: '.5rem' }}>Choose word length (4–8), then Start. Type letters and press Enter to submit.</div>
            <div style={{ display: 'flex', gap: '.6rem', alignItems: 'center', flexWrap: 'wrap', justifyContent: 'center' }}>
              <label>Len <input type="number" min={4} max={8} value={wordLen} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setWordLen(Number(e.target.value))} style={{ width: 90, padding: '.4rem', borderRadius: 6, border: '1px solid #475569', background: '#111827', color: '#e5e7eb' }} /></label>
              <label>Tries <input type="number" min={4} max={8} value={maxAttempts} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setMaxAttempts(Number(e.target.value))} style={{ width: 90, padding: '.4rem', borderRadius: 6, border: '1px solid #475569', background: '#111827', color: '#e5e7eb' }} /></label>
            </div>
          </div>
        )}

        {phase !== 'idle' && (
          <div className="result" style={{ textAlign: 'center' }}>
            <div className="msg" style={{ marginBottom: '.5rem' }}>Word length: <strong>{solution.length || wordLen}</strong></div>
            <div style={{ display: 'grid', gridTemplateRows: `repeat(${maxAttempts}, 44px)`, gap: 6, justifyContent: 'center' }}>
              {rows.map((row, rIdx) => (
                <div key={rIdx} style={{ display: 'grid', gridTemplateColumns: `repeat(${solution.length || wordLen}, 44px)`, gap: 6, justifyContent: 'center' }}>
                  {row.split('').map((ch, cIdx) => {
                    const g = guesses[rIdx];
                    const status: LetterStatus = g ? g.status[cIdx] : 'absent';
                    const bg = g ? tileBg(status) : '#0b1220';
                    return (
                      <div key={cIdx} style={{ width: 44, height: 44, background: bg, borderRadius: 6, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#e5e7eb', fontWeight: 800, border: '1px solid #334155' }}>{ch.trim()}</div>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        )}

        {phase === 'finished' && (
          <div className="result" style={{ marginTop: '.6rem' }}>
            <div>Last Attempts: <strong>{last}</strong> · Best Attempts: <strong>{best || '-'}</strong> · Result: <strong>{lastWin ? 'Win' : 'Lose'}</strong></div>
            <div style={{ marginTop: '.4rem' }}>Solution was: <strong>{solution}</strong></div>
          </div>
        )}
      </div>

      <div className="actions">
        <button onClick={start} disabled={phase === 'playing'}>Start</button>
        <button onClick={() => gameOver(false)} disabled={phase !== 'playing'}>Give Up</button>
        <button onClick={reset}>Reset</button>
      </div>

      {history.length > 0 && (
        <div className="history">
          <h3>Recent Attempts</h3>
          <div className="history-list">
            {history.slice().reverse().map((t: number, i: number) => (
              <span key={i} className="time-badge">{t}</span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
