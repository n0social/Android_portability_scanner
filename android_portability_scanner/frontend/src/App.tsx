import React, { useState } from 'react';
import ThreeBackground from './components/ThreeBackground';
import CenterScene from './components/CenterScene';
import GameCarousel from './components/GameCarousel';
import './styles.css';

type Result = {
  overall_score: number;
  label: string;
  detectors: any[];
  suggestions: string[];
};

export default function App() {
  const [gameDesc, setGameDesc] = useState('');
  const [result, setResult] = useState<{ jobId: string; status: string; result: Result } | null>(null);
  const [loading, setLoading] = useState(false);

  async function analyze(desc?: string) {
    const payloadDesc = desc || gameDesc;
    setLoading(true);
    try {
      const resp = await fetch('http://localhost:4000/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ game_desc: payloadDesc }),
      });
      if (!resp.ok) {
        let body = null;
        try { body = await resp.json(); } catch (e) { body = await resp.text().catch(() => null); }
        console.error('Analyze failed', { status: resp.status, body });
        const errMsg = body && body.error ? `${body.error}${body.errorId ? ' (id: '+body.errorId+')' : ''}` : `Analyze failed (${resp.status})`;
        alert(errMsg);
        return;
      }
      const data = await resp.json();
      setResult(data);
    } catch (err) {
      console.error('Failed to call analyze API', err);
      alert('Failed to call API — check console for details');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="app">
      <ThreeBackground />

      <div className="center-card">
        <CenterScene />

        <div className="center-ui">
          <h1>How portable is it?</h1>
          <p>Enter the PC game name or a short description (engine, rendering, native plugins). We'll estimate portability to Android.</p>

          <div className="controls">
            <input value={gameDesc} onChange={(e) => setGameDesc(e.target.value)} placeholder='e.g., "PC FPS with DirectX 11, HDRP, native plugins"' />
            <button onClick={() => analyze()} disabled={loading}>
              {loading ? 'Analyzing…' : 'Analyze'}
            </button>
          </div>

          <GameCarousel query={gameDesc} onSelect={async (g) => {
            setGameDesc(g.title);
            // record selection for analytics
            try {
              await fetch('http://localhost:4000/api/search-record', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ term: g.title, selected_appid: g.id })
              });
            } catch (e) {
              // ignore
            }
            analyze(g.title);
          }} />

          {result && (
            <div className="result">
              <h2 className="result-title">
                {result.result.label} — {result.result.overall_score}
              </h2>
              <div className="meter">
                <div className="meter-fill" style={{ width: `${result.result.overall_score}%` }} />
              </div>
              <div className="suggestion">{result.result.suggestions?.[0]}</div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
