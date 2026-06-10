#!/usr/bin/env tsx
/**
 * Interactive baseline review.
 *
 * Walks every PNG under `snapshots/` that is currently new, modified or deleted
 * according to `git status --porcelain`. For each one, asks for an explicit
 * keystroke: keep (k), revert (r), or open the diff (d).
 *
 * Refusing to default to "keep" is the entire point. If you wanted to keep
 * every diff blindly, you would run `git add snapshots/` instead.
 *
 * Usage: npm run baseline:review
 */

import { execSync, spawnSync } from 'node:child_process';
import path from 'node:path';
import readline from 'node:readline';
import process from 'node:process';

interface Entry {
  status: string;
  file: string;
}

function gitStatus(): Entry[] {
  let out: string;
  try {
    out = execSync('git status --porcelain -- snapshots', {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    });
  } catch {
    console.error(
      'baseline-review requires a git working tree. Initialize one with `git init` first.',
    );
    process.exit(2);
  }
  return out
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .filter((l) => l.endsWith('.png'))
    .map((l) => ({ status: l.slice(0, 2).trim(), file: l.slice(3).trim() }));
}

function openDiff(file: string): void {
  const tool =
    process.platform === 'darwin' ? 'open' : process.platform === 'win32' ? 'start' : 'xdg-open';
  try {
    spawnSync(tool, [file], { stdio: 'ignore' });
  } catch {
    console.warn(`Could not open ${file} with ${tool}`);
  }
}

function revert(file: string): void {
  const isNew = !execSync(`git ls-files --error-unmatch -- "${file}" 2>/dev/null || echo missing`, {
    encoding: 'utf8',
  })
    .toString()
    .includes('missing');
  if (isNew) {
    execSync(`git restore --source=HEAD -- "${file}"`, { stdio: 'inherit' });
  } else {
    execSync(`rm -f -- "${file}"`, { stdio: 'inherit' });
  }
}

async function ask(rl: readline.Interface, question: string): Promise<string> {
  return new Promise((resolve) => rl.question(question, resolve));
}

async function main(): Promise<void> {
  const entries = gitStatus();
  if (entries.length === 0) {
    console.info('No baseline changes to review.');
    return;
  }

  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  let kept = 0;
  let reverted = 0;

  for (const entry of entries) {
    let decision = '';
    while (!['k', 'r', 'q'].includes(decision)) {
      decision = (
        await ask(rl, `\n[${entry.status}] ${entry.file}\n  (k)eep, (r)evert, (d)iff, (q)uit > `)
      )
        .trim()
        .toLowerCase();
      if (decision === 'd') {
        openDiff(path.resolve(entry.file));
        decision = '';
      }
    }
    if (decision === 'q') break;
    if (decision === 'k') kept += 1;
    if (decision === 'r') {
      revert(entry.file);
      reverted += 1;
    }
  }

  rl.close();
  console.info(`\nDone. Kept ${kept}. Reverted ${reverted}.`);
  console.info('Run "git status" to confirm the working tree matches what you intended.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
