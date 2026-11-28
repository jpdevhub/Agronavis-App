/**
 * Every screen's main scroll view has to carry the content clamp.
 *
 * This is a guard, not a test of behaviour: the clamp is one entry in a style
 * array, and the way it goes missing is somebody adding a screen, or rewriting
 * a scroll view, without knowing the rule exists. Nothing at runtime complains
 * — the screen just quietly stretches to 900dp in landscape again. So the rule
 * is asserted here, where adding a screen that breaks it fails the suite.
 */

import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const APP = join(__dirname, '..');

function screens(dir: string, found: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    if (entry === '__tests__' || entry === 'node_modules') continue;
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) screens(path, found);
    else if (entry.endsWith('.tsx')) found.push(path);
  }
  return found;
}

/**
 * The opening tag a `contentContainerStyle` belongs to, so its other
 * attributes can be read — `horizontal` above all.
 */
function openingTag(src: string, at: number): string {
  const start = src.lastIndexOf('<', at);
  return src.slice(start, at);
}

/**
 * The attribute's value, by matching its braces rather than stopping at the
 * end of the line — several of these span four lines.
 */
function attributeValue(src: string, at: number): string {
  const open = src.indexOf('{', at);
  let depth = 0;
  for (let i = open; i < src.length; i += 1) {
    if (src[i] === '{') depth += 1;
    else if (src[i] === '}') {
      depth -= 1;
      if (depth === 0) return src.slice(open, i + 1);
    }
  }
  return src.slice(open);
}

/**
 * Scrolls that are deliberately unclamped, each with the reason.
 *
 * A clamp on a horizontal scroll would do nothing — the content container's
 * cross axis is vertical there, so `maxWidth` is not the axis in question. A
 * clamp on a scroll nested inside an already-clamped one would do nothing
 * either, and would read as though it were load-bearing.
 */
const EXEMPT: [string, RegExp, string][] = [
  ['(tabs)/community/index.tsx', /maxHeight: 340/, 'nested picker inside a clamped screen'],
  ['(tabs)/scan/index.tsx', /gap: 10,\n/, 'tips panel nested inside a clamped body'],
  ['(auth)/login.tsx', /styles\.scroll/, 'card inside already clamps to 480'],
  ['(auth)/register.tsx', /styles\.scroll/, 'card inside already clamps to 480'],
];

describe('the content clamp', () => {
  const offenders: string[] = [];

  for (const file of screens(APP)) {
    const src = readFileSync(file, 'utf8');
    const rel = file.slice(APP.length + 1);

    let i = src.indexOf('contentContainerStyle');
    while (i !== -1) {
      const tag = openingTag(src, i);
      const value = attributeValue(src, i);
      const isHorizontal = /\bhorizontal\b/.test(tag);
      const clamped = /Layout\.content/.test(value);
      const exempt = EXEMPT.some(
        ([name, pattern]) => rel.endsWith(name) && pattern.test(src),
      );

      if (!isHorizontal && !clamped && !exempt) {
        const line = src.slice(0, i).split('\n').length;
        offenders.push(`${rel}:${line}`);
      }
      i = src.indexOf('contentContainerStyle', i + 1);
    }
  }

  it('is on every vertical scroll view that is not exempt', () => {
    expect(offenders).toEqual([]);
  });

  it('is actually applied somewhere, so the check above cannot pass vacuously', () => {
    const applied = screens(APP).filter((f) =>
      readFileSync(f, 'utf8').includes('Layout.content'),
    );
    expect(applied.length).toBeGreaterThanOrEqual(18);
  });
});
