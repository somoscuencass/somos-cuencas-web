import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import '../index.css';
import EscuelaApp from './EscuelaApp';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <EscuelaApp />
  </StrictMode>,
);
