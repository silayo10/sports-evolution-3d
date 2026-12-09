import { Game } from './core/Game';
import { SPORTS } from './config/sportsConfig';
import { upgradeCost } from './meta/Upgrades';
import { loadCharacterAssets } from './render/CharacterAssets';

const canvas = document.getElementById('game') as HTMLCanvasElement;
const frame = document.getElementById('frame') as HTMLElement;
const hud = document.getElementById('hud') as HTMLElement;

// Loading screen while the rigged athletes download (~1.1 MB). Falls back to procedural athletes on failure.
const loading = document.createElement('div');
loading.className = 'loading';
loading.innerHTML = '<div class="title">SPORTS<br/>EVOLUTION</div><div class="bar"><div></div></div><small>LOADING ATHLETES…</small>';
frame.appendChild(loading);
const bar = loading.querySelector<HTMLElement>('.bar > div')!;
const assets = await loadCharacterAssets((f) => { bar.style.width = `${Math.round(f * 100)}%`; });
const game = new Game(canvas, frame, hud, SPORTS, assets);
game.start();
loading.classList.add('done');
setTimeout(() => loading.remove(), 400);

// Debug handles for console playtesting / automated bots.
Object.assign(window as object, { __game: game, __upgradeCost: upgradeCost });
