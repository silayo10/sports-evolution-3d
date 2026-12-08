import { Game } from './core/Game';
import { DEFAULT_SPORT_ID, getSport } from './config/sportsConfig';

const canvas = document.getElementById('game') as HTMLCanvasElement;
const frame = document.getElementById('frame') as HTMLElement;
const hud = document.getElementById('hud') as HTMLElement;

const game = new Game(canvas, frame, hud, getSport(DEFAULT_SPORT_ID));
game.start();

// Debug handle for console playtesting / automated smoke tests.
(window as unknown as { __game: Game }).__game = game;
