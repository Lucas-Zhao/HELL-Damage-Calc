#!/usr/bin/env node

import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const serverRoot = path.resolve(process.argv[2] || process.env.POKEMON_SHOWDOWN_PATH || path.join(projectRoot, '..', 'pokemon-showdown'));
const outputPath = path.join(projectRoot, 'public', 'data', 'server-data.json');

const formatSpecs = [
  { key: 'gen9NatdexDraft', name: '[Gen 9] NatDex Draft' },
  { key: 'gen8BdspDraft', name: '[Gen 8 BDSP] Draft' },
];
const modTables = [
  ['Pokedex', 'pokedex.ts'],
  ['Moves', 'moves.ts'],
  ['Abilities', 'abilities.ts'],
  ['Items', 'items.ts'],
  ['FormatsData', 'formats-data.ts'],
  ['TypeChart', 'typechart.ts'],
];

function deepMerge(target, source) {
  const output = { ...target };
  for (const [key, value] of Object.entries(source ?? {})) {
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      output[key] = deepMerge(
        output[key] && typeof output[key] === 'object' ? output[key] : {},
        value,
      );
    } else {
      output[key] = value;
    }
  }
  return output;
}

async function getGitCommit(root) {
  try {
    const head = (await readFile(path.join(root, '.git', 'HEAD'), 'utf8')).trim();
    const ref = head.match(/^ref:\s+(.+)$/)?.[1];
    if (!ref) return head;
    try {
      return (await readFile(path.join(root, '.git', ref), 'utf8')).trim();
    } catch {
      const packed = await readFile(path.join(root, '.git', 'packed-refs'), 'utf8');
      return packed.split(/\r?\n/).find((line) => line.endsWith(` ${ref}`))?.split(' ')[0] ?? null;
    }
  } catch {
    return null;
  }
}

async function importSourceFile(filePath) {
  return import(`${pathToFileURL(filePath).href}?hellcalc-sync=${Date.now()}`);
}

function jsonSafe(value) {
  if (value === null || typeof value === 'string' || typeof value === 'boolean') return value;
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value === 'function' || typeof value === 'undefined' || typeof value === 'symbol') return undefined;
  if (Array.isArray(value)) return value.map(jsonSafe).filter((entry) => entry !== undefined);
  if (value instanceof Map) return Object.fromEntries([...value.entries()].map(([key, entry]) => [key, jsonSafe(entry)]));
  if (typeof value === 'object') {
    const clean = {};
    for (const [key, entry] of Object.entries(value)) {
      if (key === '__proto__' || key === 'constructor' || key === 'prototype') continue;
      const safe = jsonSafe(entry);
      if (safe !== undefined) clean[key] = safe;
    }
    return clean;
  }
  return undefined;
}

async function loadTable(modDirectory, exportName, fileName) {
  const filePath = path.join(modDirectory, fileName);
  const source = await importSourceFile(filePath);
  const table = source[exportName];
  if (!table || typeof table !== 'object') throw new Error(`Missing ${exportName} in ${filePath}`);
  return jsonSafe(table);
}

async function loadModTables(modDirectory) {
  const tables = {};
  for (const [exportName, fileName] of modTables) {
    tables[exportName] = await loadTable(modDirectory, exportName, fileName);
  }
  return tables;
}

async function main() {
  const configModule = await importSourceFile(path.join(serverRoot, 'config', 'formats.ts'));
  const formats = configModule.Formats;
  if (!Array.isArray(formats)) throw new Error('Could not read the Showdown format list.');

  const foundFormats = {};
  for (const spec of formatSpecs) {
    const format = formats.find((entry) => entry.name === spec.name);
    if (!format) throw new Error(`Format not found in server config/formats.ts: ${spec.name}`);
    const id = spec.name.toLowerCase().replace(/[^a-z0-9]/g, '');
    foundFormats[spec.key] = {
      id,
      name: format.name,
      mod: format.mod,
      gameType: format.gameType ?? 'singles',
      ruleset: jsonSafe(format.ruleset ?? []),
      banlist: jsonSafe(format.banlist ?? []),
      unbanlist: jsonSafe(format.unbanlist ?? []),
    };
  }

  const dataRoot = path.join(serverRoot, 'data');
  const gen8Root = path.join(dataRoot, 'mods', 'gen8');
  const bdspRoot = path.join(dataRoot, 'mods', 'gen8bdsp');
  const natdexMod = await loadModTables(dataRoot);
  natdexMod.Natures = await loadTable(dataRoot, 'Natures', 'natures.ts');
  const gen8Overlay = await loadModTables(gen8Root);
  const bdspOverlay = await loadModTables(bdspRoot);
  // Reproduce Showdown's inheritance: root data, then Gen 8, then BDSP.
  const gen8Mod = deepMerge(natdexMod, gen8Overlay);
  const bdspMod = deepMerge(gen8Mod, bdspOverlay);

  const commit = await getGitCommit(serverRoot);
  const serverUrl = 'https://github.com/Heroica-Emolga-s-Legendary-League/pokemon-showdown';
  const clientUrl = 'https://github.com/Heroica-Emolga-s-Legendary-League/pokemon-showdown-client';
  const snapshot = {
    source: {
      server: serverUrl,
      client: clientUrl,
      serverCommit: commit,
      syncedAt: new Date().toISOString(),
    },
    formats: foundFormats,
    formatIds: Object.fromEntries(Object.entries(foundFormats).map(([key, value]) => [key, value.id])),
    mods: {
      gen9NatdexDraft: natdexMod,
      gen8BdspDraft: bdspMod,
    },
  };

  await mkdir(path.dirname(outputPath), { recursive: true });
  await writeFile(outputPath, `${JSON.stringify(snapshot, null, 2)}\n`, 'utf8');
  const customSpecies = new Set([
    ...Object.entries(natdexMod.Pokedex).filter(([, species]) => species.num < 0).map(([id]) => id),
    ...Object.entries(bdspMod.Pokedex).filter(([, species]) => species.num < 0).map(([id]) => id),
  ]);
  const natdexCustomMoves = Object.values(natdexMod.Moves).filter((move) => move.num < 0).length;
  const bdspCustomMoves = Object.values(bdspMod.Moves).filter((move) => move.num < 0).length;
  console.log(`Synced ${foundFormats.gen9NatdexDraft.id} and ${foundFormats.gen8BdspDraft.id}`);
  console.log(`Included ${customSpecies.size} custom species/forms across both formats.`);
  console.log(`Included ${natdexCustomMoves} NatDex and ${bdspCustomMoves} BDSP custom moves from server commit ${commit?.slice(0, 12) ?? 'unknown'}.`);
  console.log(`Wrote ${path.relative(projectRoot, outputPath)} (${(Buffer.byteLength(JSON.stringify(snapshot)) / 1024 / 1024).toFixed(2)} MiB).`);
}

try {
  await readFile(path.join(serverRoot, 'config', 'formats.ts'));
  await main();
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  console.error('Usage: node scripts/sync-server-data.mjs <path-to-pokemon-showdown-checkout>');
  process.exitCode = 1;
}
