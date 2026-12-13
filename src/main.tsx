import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { CssBaseline, ThemeProvider, createTheme } from '@mui/material';
import { CacheProvider } from '@emotion/react';
import createCache from '@emotion/cache';
import rtlPlugin from 'stylis-plugin-rtl';
import { prefixer } from 'stylis';
import App from './App';
import './index.css';

// Emotion cache with RTL stylis plugin — auto-flips border-left↔right, margin, padding etc.
const cacheRtl = createCache({
  key: 'muirtl',
  stylisPlugins: [prefixer, rtlPlugin],
});

const theme = createTheme({
  direction: 'rtl',
  typography: {
    fontFamily: '"Heebo", sans-serif',
  },
  palette: {
    primary: { main: '#245B49', dark: '#173F35', light: '#E8F0E9', contrastText: '#FFFFFF' },
    success: { main: '#37735B' },
    error: { main: '#B5473B' },
    background: { default: '#F5F6F2', paper: '#FFFFFF' },
    text: { primary: '#1C2C25', secondary: '#65736B' },
  },
  shape: { borderRadius: 8 },
  components: {
    MuiButton: {
      styleOverrides: { root: { textTransform: 'none', fontWeight: 700, borderRadius: 8, minHeight: 44 } },
    },
    MuiCard: {
      styleOverrides: { root: { borderRadius: 8 } },
    },
    MuiChip: {
      styleOverrides: { root: { fontFamily: '"Heebo", sans-serif' } },
    },
    MuiDialog: {
      defaultProps: { dir: 'rtl' },
      styleOverrides: { paper: { borderRadius: 24 } },
    },
    MuiTextField: {
      defaultProps: { dir: 'rtl' },
    },
  },
});

document.documentElement.setAttribute('lang', 'he');
document.documentElement.setAttribute('dir', 'rtl');

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <CacheProvider value={cacheRtl}>
      <ThemeProvider theme={theme}>
        <CssBaseline />
        <App />
      </ThemeProvider>
    </CacheProvider>
  </StrictMode>,
);
