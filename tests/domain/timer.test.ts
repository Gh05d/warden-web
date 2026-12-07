import { expect, test } from 'bun:test';
import { ALARM_GRACE_MS, TIMER_KEY, createTimerStore, parseTimer } from '../../src/domain/timer';

function setup(stored: string | null = null, startAt = 1_000_000) {
  const data = new Map<string, string>();
  if (stored !== null) data.set(TIMER_KEY, stored);
  const state = { now: startAt, alarms: 0, running: [] as boolean[] };
  const store = createTimerStore({
    storage: { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => { data.set(k, v); }, removeItem: (k) => { data.delete(k); } },
    now: () => state.now,
    onExpire: () => { state.alarms++; },
    onRunning: (r) => { state.running.push(r); },
  });
  return { store, state, data };
}

test('counts down by wall clock and rings once at expiry', () => {
  const { store, state } = setup();
  let published = 0;
  store.subscribe(() => { published++; });
  store.start(90, 'Rest');
  expect(store.get()).toMatchObject({ remaining: 90, expired: false });
  state.now += 30_400;
  store.tick();
  expect(store.get().remaining).toBe(60);
  const before = published;
  store.tick();                                   // same second: nothing to publish
  expect(published).toBe(before);
  state.now += 59_700;
  store.tick();
  expect(store.get()).toMatchObject({ remaining: 0, expired: true });
  expect(state.alarms).toBe(1);
  state.now += 1000;
  store.tick();
  expect(state.alarms).toBe(1);
});

test('an expiry noticed late (page was asleep) shows expired without the alarm', () => {
  const { store, state } = setup();
  store.start(10, 'Rest');
  state.now += 10_000 + ALARM_GRACE_MS;
  store.tick();
  expect(store.get().expired).toBe(true);
  expect(state.alarms).toBe(0);
});

test('add extends a running countdown and restarts an expired one from now', () => {
  const { store, state } = setup();
  store.start(10, 'Rest');
  store.add(30);
  expect(store.get().remaining).toBe(40);
  state.now += 60_000;
  store.tick();
  expect(state.alarms).toBe(0);                   // noticed late
  store.add(30);
  expect(store.get()).toMatchObject({ remaining: 30, expired: false });
  state.now += 30_000;
  store.tick();
  expect(state.alarms).toBe(1);
});

test('the countdown survives a reload; stop clears it', () => {
  const first = setup();
  first.store.start(120, 'Sled');
  const second = setup(first.data.get(TIMER_KEY)!, 1_000_000 + 20_000);
  expect(second.store.get()).toMatchObject({ remaining: 100, expired: false });
  expect(second.store.get().timer?.label).toBe('Sled');
  second.store.stop();
  expect(second.store.get().timer).toBeNull();
  expect(second.data.has(TIMER_KEY)).toBe(false);
  expect(second.state.running).toEqual([false]);
});

test('a countdown found expired at startup does not ring', () => {
  const first = setup();
  first.store.start(5, 'Rest');
  const second = setup(first.data.get(TIMER_KEY)!, 1_000_000 + 6000);
  second.store.tick();
  expect(second.store.get().expired).toBe(true);
  expect(second.state.alarms).toBe(0);
});

test('parseTimer ignores anything that is not a timer', () => {
  expect(parseTimer(null)).toBeNull();
  expect(parseTimer('{')).toBeNull();
  expect(parseTimer('{"endsAt":"x"}')).toBeNull();
  expect(parseTimer('{"endsAt":5,"total":3,"label":"a"}')).toEqual({ endsAt: 5, total: 3, label: 'a' });
});
