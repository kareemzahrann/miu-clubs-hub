/**
 * A very small unit-test helper for the TypeScript code (no extra packages needed).
 * Each case records: ID, function, SRS requirements, scenario, input, expected and actual result.
 */
export type UnitResult = { id: string; target: string; srs: string; scenario: string; input: string; expected: string; actual: string; status: 'Pass' | 'Fail'; lang: 'TypeScript' };
export const results: UnitResult[] = [];

export function unit(id: string, target: string, srs: string, scenario: string, input: string, expected: string, fn: () => string) {
  let actual: string;
  let status: UnitResult['status'] = 'Pass';
  try {
    actual = fn();
  } catch (e) {
    actual = e instanceof Error ? e.message : String(e);
    status = 'Fail';
  }
  results.push({ id, target, srs, scenario, input, expected, actual, status, lang: 'TypeScript' });
  console.log(`${status === 'Pass' ? '  ✓' : '  ✗'} ${id} ${target}: ${scenario}${status === 'Pass' ? '' : `\n      ${actual}`}`);
}

/** Fails unless actual deep-equals expected; returns the actual value as text. */
export function equals<T>(expected: T, actual: T): string {
  const a = JSON.stringify(actual);
  if (a !== JSON.stringify(expected)) throw new Error(`Expected ${JSON.stringify(expected)}, got ${a}`);
  return a;
}
