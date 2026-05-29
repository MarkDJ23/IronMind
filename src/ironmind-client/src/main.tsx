import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { ShowcasePage } from './components/ShowcasePage'
import { ChroniclePage } from './components/ChroniclePage'

function Root() {
  const path = window.location.pathname;

  if (path === '/showcase') return <ShowcasePage />;

  const chronicleMatch = path.match(/^\/chronicle\/(.+)$/);
  if (chronicleMatch) return <ChroniclePage slug={decodeURIComponent(chronicleMatch[1])} />;

  return <App />;
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Root />
  </StrictMode>,
)
