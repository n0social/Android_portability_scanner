import React, { useEffect, useState } from 'react';
import { Game } from '../data/games';

type Props = {
  query: string;
  onSelect: (game: Game) => void;
  maxResults?: number;
};

export default function GameCarousel({ query, onSelect, maxResults = 8 }: Props) {
  const [flipped, setFlipped] = useState<Record<string, boolean>>({});
  const [results, setResults] = useState<Game[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!query || query.trim().length < 2) {
      setResults([]);
      return;
    }

    let cancelled = false;
    const controller = new AbortController();
    setLoading(true);
    const timer = setTimeout(async () => {
      try {
        // Try local DB search first
        const localResp = await fetch(`http://localhost:4000/api/local/search?q=${encodeURIComponent(query)}`, { signal: controller.signal });
        if (localResp.ok) {
          const localData = await localResp.json();
          const items = localData.results || [];
          if (items.length > 0) {
            const mappedLocal = items.slice(0, maxResults).map((it: any) => ({
              id: String(it.id),
              title: it.title,
              subtitle: '',
              platform: 'PC',
              year: undefined,
              image: it.image || `https://via.placeholder.com/480x270.png?text=${encodeURIComponent(it.title)}`,
              description: it.title
            }));
            if (!cancelled) {
              setResults(mappedLocal);
              setLoading(false);
              return;
            }
          }
        }

        // Fallback to Steam search
        const resp = await fetch(`http://localhost:4000/api/steam/search?q=${encodeURIComponent(query)}`, { signal: controller.signal });
        if (!resp.ok) {
          if (!cancelled) setResults([]);
          setLoading(false);
          return;
        }
        const data = await resp.json();
        const items = data.results || data.items || [];
        const mapped = (Array.isArray(items) ? items : []).slice(0, maxResults).map((it: any, idx: number) => ({
          id: String(it.id ?? it.appid ?? `steam-${idx}`),
          title: it.title ?? it.name ?? 'Unknown',
          subtitle: '',
          platform: 'PC',
          year: undefined,
          image: it.image ?? it.tiny_image ?? it.header_image ?? it.capsule ?? `https://via.placeholder.com/480x270.png?text=${encodeURIComponent(it.name ?? it.title ?? 'Game')}`,
          description: it.url ?? ''
        }));
        if (!cancelled) setResults(mapped);
      } catch (err) {
        console.error('GameCarousel search error', err);
        if (!cancelled) setResults([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 300);

    return () => {
      cancelled = true;
      controller.abort();
      clearTimeout(timer as any);
    };
  }, [query, maxResults]);

  if (!query || results.length === 0) return null;

  return (
    <div className="carousel">
      {results.map((g) => (
        <div key={g.id} className="game-card" aria-label={g.title}>
          <div className={`card-inner ${flipped[g.id] ? 'flipped' : ''}`} onClick={() => setFlipped({ ...flipped, [g.id]: !flipped[g.id] })}>
            <div className="card-face card-front">
              <img src={g.image} alt={g.title} />
              <div className="card-meta">
                <div className="card-title">{g.title}</div>
                <div className="card-sub">{g.subtitle} · {g.platform}</div>
              </div>
            </div>
            <div className="card-face card-back">
              <div className="card-back-inner">
                <div className="card-desc">{g.description}</div>
                <button className="select-btn" onClick={(e) => { e.stopPropagation(); onSelect(g); }}>
                  Select
                </button>
              </div>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
