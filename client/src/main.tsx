import React from 'react';
import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';
import App from './App.js';
import { store } from './app/store.js';
import './styles.css';

// Remove the pre-cookie token from browsers that used an earlier application build.
// The theme preference is intentionally preserved.
localStorage.removeItem('st_token');

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <Provider store={store}>
      <App />
    </Provider>
  </React.StrictMode>,
);
