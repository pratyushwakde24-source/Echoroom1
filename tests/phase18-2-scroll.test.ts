import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const rootDir = resolve(import.meta.dirname, '..');

describe('Phase 18.2 — Global Scrolling Architecture Regression Guards', () => {
  it('uses overflow-x: clip (not hidden) on body so body never becomes a nested scroll container', () => {
    const css = readFileSync(resolve(rootDir, 'src/index.css'), 'utf8');
    const bodyMatch = css.match(/body\s*\{[^}]*\}/);
    expect(bodyMatch).not.toBeNull();
    const bodyBlock = bodyMatch![0];
    expect(bodyBlock).toContain('overflow-x: clip');
    expect(bodyBlock).not.toContain('overflow-x: hidden');
    expect(bodyBlock).toContain('overflow-y: visible');
  });

  it('keeps AppShell sidebar sticky with self-start and restores body overflow when drawer closes', () => {
    const shell = readFileSync(resolve(rootDir, 'src/components/AppShell.tsx'), 'utf8');
    expect(shell).toContain('sticky top-0 self-start');
    expect(shell).toContain("document.body.style.overflow = 'hidden'");
    expect(shell).toContain("document.body.style.overflow = ''");
    expect(shell).toContain('pb-8');
  });

  it('resets window scroll to top immediately on route navigation', () => {
    const router = readFileSync(resolve(rootDir, 'src/lib/router.tsx'), 'utf8');
    expect(router).toContain('window.scrollTo({ top: 0');
    expect(router).toContain("behavior: 'instant'");
  });

  it('never clips AppShell outer layout wrappers with h-screen overflow-hidden', () => {
    const shell = readFileSync(resolve(rootDir, 'src/components/AppShell.tsx'), 'utf8');
    expect(shell).not.toMatch(/min-h-screen[^\n]*overflow-hidden/);
    expect(shell).not.toMatch(/h-screen[^\n]*overflow-hidden/);
    expect(shell).not.toContain('max-h-screen');
  });
});
