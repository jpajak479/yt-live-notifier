import { describe, expect, it } from 'vitest';
import { ago, delaySeconds, duration, everyLabel, plural, secondsSince, shortAgo } from '../lib/format';

const NOW = Date.parse('2026-12-08T12:00:00Z');
const before = (sec: number) => new Date(NOW - sec * 1000).toISOString();

describe('odmiana liczebników', () => {
  it.each([[1, 'kanał'], [2, 'kanały'], [4, 'kanały'], [5, 'kanałów'], [12, 'kanałów'], [22, 'kanały'], [0, 'kanałów']])('%i -> %s', (n, form) => {
    expect(plural(n, 'kanał', 'kanały', 'kanałów')).toBe(form);
  });
});

describe('czasy', () => {
  it('opisuje, jak dawno coś było', () => {
    expect(ago(null, NOW)).toBe('nigdy');
    expect(ago(before(10), NOW)).toBe('przed chwilą');
    expect(ago(before(5 * 60), NOW)).toBe('5 min temu');
    expect(ago(before(3 * 3600), NOW)).toBe('3 godz. temu');
    expect(ago(before(26 * 3600), NOW)).toBe('wczoraj');
  });

  it('liczy sekundy do pulsu monitoringu', () => {
    expect(secondsSince(before(42), NOW)).toBe(42);
    expect(shortAgo(42)).toBe('42 s');
    expect(shortAgo(180)).toBe('3 min');
    expect(shortAgo(null)).toBe('—');
  });

  it('liczy długość transmisji i opóźnienie alertu', () => {
    expect(duration(before(4800), before(0))).toBe('1 godz. 20 min');
    expect(duration(before(60), null)).toBeNull();
    expect(delaySeconds(before(35), before(0))).toBe(35);
    expect(everyLabel(120)).toBe('co 2 min');
    expect(everyLabel(90)).toBe('co 90 s');
  });
});
