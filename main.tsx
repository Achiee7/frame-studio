import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import Studio from './app/studio';
import './app/globals.css';
import './app/cad.css';
import './app/sections.css';
import './app/cad-layout.css';
import './app/studio-shell.css';
createRoot(document.getElementById('root')!).render(<StrictMode><Studio/></StrictMode>);
