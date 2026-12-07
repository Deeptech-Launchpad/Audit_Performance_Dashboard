import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import '@fontsource-variable/inter'; // self-hosted Inter font (works offline)
import './styles.css';
import './refresh.css';
import './overview.css';
import './sources.css';
import './login.css';
import './brand.css';
import './compact.css';
import './header.css';
import './hero-card.css';
import './overview-cards.css';
import './layout.css';
import './pages.css';
import './champion.css';

createRoot(document.getElementById('root')).render(<StrictMode><App /></StrictMode>);
