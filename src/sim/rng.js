import { xoroshiro128plus } from 'pure-rand/generator/xoroshiro128plus';

// Sorteio com semente. Devolve uma função igual a Math.random().
export function makeRng(seed) {
  const gen = xoroshiro128plus(seed | 0);
  return () => (gen.next() >>> 0) / 4294967296;
}
