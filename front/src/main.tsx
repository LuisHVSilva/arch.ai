import React, { useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { X } from 'lucide-react';
import { StudioPage } from './pages/StudioPage';
import { WorkspacePage } from './pages/WorkspacePage';
import { useStudioStore } from './stores/useStudioStore';
import './styles/main.scss';

function ToastHost(): React.JSX.Element {
  const { toasts, dismissToast } = useStudioStore();
  return (
    <div className="toast-stack" aria-live="polite">
      {toasts.map((toast) => (
        <div key={toast.id} className={`toast-item ${toast.kind}`}>
          <span>{toast.message}</span>
          <button className="btn ghost sm" onClick={() => dismissToast(toast.id)}>
            <X size={12} />
          </button>
        </div>
      ))}
    </div>
  );
}

function App(): React.JSX.Element {
  const theme = useStudioStore((s) => s.theme);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<WorkspacePage />} />
        <Route path="/projects/:projectId" element={<StudioPage />} />
      </Routes>
      <ToastHost />
    </BrowserRouter>
  );
}

const rootEl = document.getElementById('root');
if (rootEl) {
  createRoot(rootEl).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>,
  );
}
