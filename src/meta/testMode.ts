/**
 * Playtest switch (no Three.js). Open the game with `?test` to turn it on for this device (remembered),
 * `?test=0` to turn it off. While on: every world can be selected without changing saved progress, and the
 * menu shows a TEST bar (coins, gems, clear world, reset).
 */
export const TEST_KEY = 'sports-evolution-3d:test';

type KV = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export function readTestMode(search: string, storage: KV | null): boolean {
  const param = new URLSearchParams(search).get('test');
  try {
    if (param !== null) {
      const on = !['0', 'off', 'false'].includes(param.toLowerCase());
      if (on) storage?.setItem(TEST_KEY, '1');
      else storage?.removeItem(TEST_KEY);
      return on;
    }
    return storage?.getItem(TEST_KEY) === '1';
  } catch {
    return param !== null && param !== '0';
  }
}
