#!/usr/bin/env tsx
/**
 * Prune orphan baselines.
 *
 * Policy: a baseline is an orphan when its spec file no longer exists. Trying
 * to also match the `toHaveScreenshot` argument by static text search is
 * unreliable because most specs interpolate the argument (template literals,
 * variables, loops), so we do not attempt it.
 *
 * Runs dry by default. Pass --apply to actually delete files.
 *
 * Usage:
 *   npm run baseline:purge            # dry run
 *   npm run baseline:purge -- --apply # delete
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';

const SNAPSHOT_DIR = path.resolve('snapshots');
const TEST_DIR = path.resolve('tests');
const APPLY = process.argv.includes('--apply');

async function walk(dir: string): Promise<string[]> {
  const out: string[] = [];
  let entries: import('node:fs').Dirent[];
  try {
    entries = await fs.readdir(dir, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await walk(full)));
    else out.push(full);
  }
  return out;
}

function specPathFromBaseline(baseline: string): string | null {
  // snapshots/<dir-under-tests>/<spec>.spec.ts/<arg>-<project>.png
  // -> tests/<dir-under-tests>/<spec>.spec.ts
  const rel = path.relative(SNAPSHOT_DIR, baseline);
  const parts = rel.split(path.sep);
  for (let i = parts.length - 1; i >= 0; i--) {
    if (parts[i]?.endsWith('.spec.ts')) {
      return path.join(TEST_DIR, ...parts.slice(0, i + 1));
    }
  }
  return null;
}

async function main(): Promise<void> {
  const baselines = (await walk(SNAPSHOT_DIR)).filter((f) => f.endsWith('.png'));
  const orphans: string[] = [];

  for (const file of baselines) {
    const specFile = specPathFromBaseline(file);
    if (!specFile) {
      // Baseline not under a recognizable spec directory: leave it alone.
      // Manual baselines (snapshots/manual/*) live here.
      continue;
    }
    try {
      await fs.access(specFile);
    } catch {
      orphans.push(file);
    }
  }

  if (orphans.length === 0) {
    console.info(`Checked ${baselines.length} baseline(s). No orphans found.`);
    return;
  }

  console.info(`Found ${orphans.length} orphan baseline(s) out of ${baselines.length}:`);
  for (const o of orphans) console.info(`  ${path.relative(process.cwd(), o)}`);

  if (!APPLY) {
    console.info('\nDry run. Re-run with --apply to delete.');
    return;
  }

  for (const o of orphans) await fs.unlink(o);
  console.info(`\nDeleted ${orphans.length} file(s).`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
