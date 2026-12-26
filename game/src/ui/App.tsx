import { useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import '../font.css';
import './css/base.css'; import './css/kit.css'; import './css/screens.css'; import './css/hud.css';
import { Presence } from './kit.tsx';
import { useUi } from './store.ts';
import { Huds } from './hud/Hud.tsx';
import { Home } from './screens/Home.tsx';
import { Join } from './screens/Join.tsx';
import { Pick } from './screens/Pick.tsx';
import { Setup } from './screens/Setup.tsx';
import { Intro, Loading, Pause } from './screens/Race.tsx';
import { Results } from './screens/Results.tsx';
import { Settings } from './screens/Settings.tsx';
import { Guide } from './screens/Guide.tsx';
import { Family } from './screens/Family.tsx';

function Lobby() {
  const at = useUi((s) => s.at), players = useUi((s) => s.players);
  if (at === 'home') return <Home />; if (at === 'tracks') return <Setup browse />;
  return !players.length ? <Join /> : players.every((p) => p.step === 2) ? <Setup /> : <Pick />;
}
function App() {
  const phase = useUi((s) => s.phase), loading = useUi((s) => s.loading), intro = useUi((s) => s.intro), result = useUi((s) => s.result), dialog = useUi((s) => s.dialog), curtain = useUi((s) => s.curtain), s = useUi((u) => u.settings);
  useEffect(() => { const h = document.documentElement; h.dataset.text = s.text; h.classList.toggle('calm', s.calm); h.classList.toggle('contrast', s.contrast); }, [s]);
  return <>
    {(phase === 'race' || phase === 'pause') && !loading && <Huds hidden={!!intro} />}
    {intro && phase === 'race' && <Intro info={intro} />}
    {phase === 'lobby' && <Lobby />}
    {phase === 'results' && result && <Results key={result.key} r={result} />}
    <Presence show={phase === 'pause'}><Pause /></Presence>
    {loading && <Loading info={loading} />}
    <Presence show={dialog === 'settings'}><Settings /></Presence>
    <Presence show={dialog === 'guide'}><Guide /></Presence>
    <Presence show={dialog === 'family'}><Family /></Presence>
    {curtain > 0 && <div className="curtain" key={curtain} aria-hidden="true" />}
  </>;
}
export const mount = (el: HTMLElement) => createRoot(el).render(<App />);
