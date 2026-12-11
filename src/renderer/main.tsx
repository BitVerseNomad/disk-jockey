import { render } from 'preact';
import { App } from './App.js';
import { initTheme } from './stores/view.js';
import './app.css';

initTheme();
render(<App />, document.getElementById('app')!);
