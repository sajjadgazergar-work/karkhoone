import { real } from './api.js';
import { App } from './app.js';
const root = document.getElementById('app'), practice = location.hash.startsWith('#practice'), go = hash => { history.replaceState(null, '', hash || location.pathname); location.reload(); };
const api = practice ? new (await import('./practice.js')).Practice() : real;
const app = new App(root, api, { practice, onPractice: () => go('#practice'), onReal: () => go('') }); app.start(); window.karkhoone = app;
