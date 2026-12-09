import { Game } from './core/Game';
import { SPORTS } from './config/sportsConfig';
import { upgradeCost } from './meta/Upgrades';

const canvas = document.getElementById('game') as HTMLCanvasElement;
const frame = document.getElementById('frame') as HTMLElement;
const hud = document.getElementById('hud') as HTMLElement;

const game = new Game(canvas, frame, hud, SPORTS);
game.start();

// Debug handles for console playtesting / automated bots.
Object.assign(window as object, { __game: game, __upgradeCost: upgradeCost });
