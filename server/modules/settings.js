import fs from 'node:fs';
import { writeJson } from '../lib/fsx.js';
import path from 'node:path';

export const DEFAULT_SETTINGS = {
  themeId: 'base', // voir web/src/lib/theme.js
  nightThemeId: '', // thème pendant les heures de veille nocturne ('' = le même que le jour)
  screensaver: false, // écran de veille : horloge au lieu d'un écran noir
  screensaverThemeId: '', // thème de l'écran de veille ('' = le thème affiché)
  theme: 'dark', // mode : dark | light | auto
  primary: 'vert',
  secondary: 'ambre',
  modernPrimary: 'menthe',
  modernSecondary: 'peche',
  verreWallpaper: 'pastel',
  brightness: 80, // %
  sleepEnabled: true,
  sleepFrom: '23:00',
  sleepTo: '07:00',
  rangeKm: 60,
  sweep: true,
  rain: false,
  lightning: false,
  wxRangeKm: 120,
  filamentPriceKg: 10, // € le kilo
  kwhPrice: 0.1871, // € TTC le kWh
  printerWatts: 100 // consommation moyenne de l'A1 en impression
};

const PASTELS = ['menthe', 'lavande', 'peche', 'ciel', 'rose'];
const ENUMS = {
  theme: ['dark', 'light', 'auto'],
  modernPrimary: PASTELS,
  modernSecondary: PASTELS,
  verreWallpaper: ['pastel', 'ocean', 'coucher', 'foret', 'aurore', 'lavande', 'graphite'],
  primary: ['vert', 'cyan', 'ambre', 'rose'],
  secondary: ['ambre', 'rouge', 'cyan', 'violet'],
  rangeKm: [15, 30, 60, 100],
  wxRangeKm: [30, 60, 120, 200]
};

function sanitize(key, value) {
  if (!(key in DEFAULT_SETTINGS)) return undefined;
  if (typeof value !== typeof DEFAULT_SETTINGS[key]) return undefined;
  if (ENUMS[key] && !ENUMS[key].includes(value)) return undefined;
  if (typeof value === 'number' && !Number.isFinite(value)) return undefined;
  // Identifiant de thème : la liste fait foi côté écran (web/src/lib/theme.js) ; ici on vérifie juste sa forme.
  if (key === 'themeId' && !/^[a-z0-9-]{2,24}$/.test(value)) return undefined;
  if ((key === 'nightThemeId' || key === 'screensaverThemeId') && value !== '' && !/^[a-z0-9-]{2,24}$/.test(value)) return undefined;
  if (key === 'brightness') return Math.min(100, Math.max(10, Math.round(value)));
  // Coûts d'impression, réglables depuis l'écran : bornes larges mais réalistes.
  if (key === 'filamentPriceKg') return value >= 0 && value <= 500 ? Math.round(value * 100) / 100 : undefined;
  if (key === 'kwhPrice') return value >= 0 && value <= 5 ? Math.round(value * 10000) / 10000 : undefined;
  if (key === 'printerWatts') return value >= 1 && value <= 3000 ? Math.round(value) : undefined;
  if ((key === 'sleepFrom' || key === 'sleepTo') && !/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) return undefined;
  return value;
}

export function startSettings(store, { dataDir }) {
  const file = path.join(dataDir, 'settings.json');
  let saved = {};
  try {
    saved = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    /* premier démarrage */
  }

  const settings = { ...DEFAULT_SETTINGS };
  for (const [k, v] of Object.entries(saved)) {
    const clean = sanitize(k, v);
    if (clean !== undefined) settings[k] = clean;
  }
  store.set('settings', settings);

  let timer;
  const save = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      try {
        writeJson(file, store.get('settings'), true);
      } catch (err) {
        console.error('[settings] écriture impossible', err.message);
      }
    }, 500);
  };

  store.register('settings:update', (patch) => {
    const next = { ...store.get('settings') };
    let changed = false;
    for (const [k, v] of Object.entries(patch)) {
      const clean = sanitize(k, v);
      if (clean !== undefined && next[k] !== clean) {
        next[k] = clean;
        changed = true;
      }
    }
    if (changed) {
      store.set('settings', next);
      save();
    }
  });
}
