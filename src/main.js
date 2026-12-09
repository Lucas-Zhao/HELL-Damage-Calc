import './style.css';
import { calculate, Field, Move, Pokemon } from '@smogon/calc/dist/adaptable.js';
import { Generations } from '@pkmn/data';
import { Dex } from '@pkmn/dex';
import { ModdedDex } from '@pkmn/mods';

const FORMAT_DEFS = {
  gen9NatdexDraft: {
    label: 'Gen 9 Natdex Draft',
    generation: 9,
    mechanicsGeneration: 9,
    dataKey: 'gen9NatdexDraft',
    modId: 'hellcalcgen9natdexdraft',
    parent: 'gen9',
    defaultAttacker: 'Dragapult',
    defaultDefender: 'Heatran',
  },
  gen8BdspDraft: {
    label: 'Gen 8 BDSP Draft',
    generation: 8,
    mechanicsGeneration: 9,
    dataKey: 'gen8BdspDraft',
    modId: 'hellcalcgen8bdspdraft',
    parent: 'gen9',
    defaultAttacker: 'Infernape',
    defaultDefender: 'Togekiss',
  },
};

const STORAGE_KEY = 'hellcalc.custom-data.v1';
const STATS = [
  ['hp', 'HP'], ['atk', 'Atk'], ['def', 'Def'],
  ['spa', 'SpA'], ['spd', 'SpD'], ['spe', 'Spe'],
];
const CONDITIONS = [
  ['isSR', 'Stealth Rock'], ['steelsurge', 'Stealth Rock (Steel)'], ['isReflect', 'Reflect'],
  ['isLightScreen', 'Light Screen'], ['isAuroraVeil', 'Aurora Veil'], ['isProtected', 'Protect'],
  ['isSeeded', 'Leech Seed'], ['isNightmared', 'Nightmare'], ['isSaltCured', 'Salt Cure'],
  ['isForesight', 'Foresight'], ['isCharge', 'Charge'], ['isTailwind', 'Tailwind'],
  ['isHelpingHand', 'Helping Hand'], ['isFlowerGift', 'Flower Gift'], ['isPowerTrick', 'Power Trick'],
  ['isFriendGuard', 'Friend Guard'], ['isBattery', 'Battery'], ['isPowerSpot', 'Power Spot'],
  ['isSteelySpirit', 'Steely Spirit'], ['isSwitching', 'Switching Out'],
];
const MOVE_SLOTS = 4;
const NATURE_STAT_LABELS = { hp: 'HP', atk: 'Atk', def: 'Def', spa: 'SpA', spd: 'SpD', spe: 'Spe', spc: 'SpA' };
const CUSTOM_TYPE_CONVERTERS = {
  entomize: 'Bug', umbralforce: 'Dark', combatboost: 'Fighting',
  infernalize: 'Fire', hauntify: 'Ghost', verdantforce: 'Grass', terranize: 'Ground',
  toxify: 'Poison', petrify: 'Rock', ferronize: 'Steel', aquify: 'Water', psionize: 'Psychic',
};
const CUSTOM_TYPE_STAT_BOOSTS = {
  hiveinstinct: 'Bug', shadowborn: 'Dark', draconicessence: 'Dragon', chargedcore: 'Electric',
  enchantedforce: 'Fairy', warriorswill: 'Fighting', firemane: 'Fire', skyborn: 'Flying',
  etherealpresence: 'Ghost', verdantblessing: 'Grass', earthspower: 'Ground',
  glacialheritage: 'Ice', fundamentalforce: 'Normal', toxicveins: 'Poison', mindforce: 'Psychic',
  stoneborn: 'Rock', metallicsoul: 'Steel', aquaflow: 'Water',
};
const CUSTOM_ENVIRONMENT_ABILITIES = {
  monsoonsurge: { weather: 'Rain' }, blizzardveil: { weather: 'Snow' },
  sandstormrage: { weather: 'Sand' }, solarflare: { weather: 'Sun' },
  eerieresonance: { terrain: 'Electric' }, mindscapedomain: { terrain: 'Psychic' },
  verdantbloom: { terrain: 'Grassy' }, mystichaze: { terrain: 'Misty' },
  stormbloom: { weather: 'Rain', terrain: 'Grassy' },
  solarmist: { weather: 'Sun', terrain: 'Misty' },
  desertmind: { weather: 'Sand', terrain: 'Psychic' },
  frostvolt: { weather: 'Snow', terrain: 'Electric' },
};
const CUSTOM_BEST_STAT_ABILITIES = {
  tundracore: { weather: ['Snow', 'Hail'] }, lithogrit: { weather: ['Sand'] },
  atlantisblessing: { weather: ['Rain'] }, psychoritual: { terrain: ['Psychic'] },
  mysticzone: { terrain: ['Misty'] }, pureharvest: { terrain: ['Grassy'] },
};

let bundledSnapshot = { mods: {} };
let customSnapshot = { mods: {} };
let currentFormat = FORMAT_DEFS.gen9NatdexDraft;
let currentGeneration;
let currentSpecies = [];
let currentMoves = [];
let currentAbilities = [];
let currentTypes = [];
let dexModCounter = 0;
const generationCache = new Map();
const catalogCache = new WeakMap();
let selectedDamageKey = null;
let damageResultsByKey = new Map();

const app = document.querySelector('#app');

app.innerHTML = `
  <div class="page-shell">
    <header class="topbar">
      <a class="brand" href="#" aria-label="HELLcalc home">
        <span class="brand-mark">H</span>
        <span class="brand-word">HELL<span>calc</span></span>
      </a>
      <div class="topbar-right">
        <span class="status-dot"></span>
        <span id="dex-status" class="status-label">Loading league data</span>
        <button id="data-toggle" class="quiet-button" type="button">Poképaste</button>
      </div>
    </header>

    <main>
      <section class="intro-row">
        <div>
          <p class="eyebrow"><span class="eyebrow-line"></span> DRAFT DAMAGE CALCULATOR</p>
          <h1>HELLcalc <em>Damage Calc</em></h1>
        </div>
        <label class="format-picker">
          <span class="picker-label">BATTLE FORMAT</span>
          <span class="select-wrap">
            <select id="format-select" aria-label="Battle format">
              <option value="gen9NatdexDraft">Gen 9 Natdex Draft</option>
              <option value="gen8BdspDraft">Gen 8 BDSP Draft</option>
            </select>
            <span class="chevron">⌄</span>
          </span>
          <span id="format-id-note" class="format-note">National Dex · Gen 9 mechanics</span>
          <span id="format-rules-note" class="format-rules-note"></span>
        </label>
      </section>

      <section id="result-card" class="result-card" aria-live="polite">
        <div class="result-label"><span class="result-spark">✦</span> DAMAGE RESULTS <span id="result-format" class="result-format">GEN 9 NATDEX DRAFT</span></div>
        <div class="result-body">
          <div class="result-columns">
            <section class="result-direction"><h2 id="attacker-results-title">Pokémon 1</h2><div class="damage-list" data-results-side="attacker"></div></section>
            <section class="result-direction"><h2 id="defender-results-title">Pokémon 2</h2><div class="damage-list" data-results-side="defender"></div></section>
          </div>
        </div>
        <div id="result-description" class="result-description">Choose moves to see damage ranges.</div>
      </section>
      <section id="selected-damage-panel" class="selected-damage-panel" aria-live="polite" hidden>
        <div class="selected-damage-heading"><strong id="selected-damage-title"></strong><button id="close-selected-damage" type="button" aria-label="Close damage details">×</button></div>
        <pre id="selected-damage-description"></pre>
        <p id="selected-damage-rolls"></p>
      </section>

      <form id="calc-form" class="battle-grid">
        <section class="team-card attacker-card" aria-labelledby="attacker-heading">
          <div class="card-heading">
            <div class="role-label"><span class="role-icon attacker-icon">↗</span><span>POKÉMON 1</span></div>
            <span class="turn-chip">P1</span>
          </div>
          <label class="field-label" for="attacker-pokemon">Pokémon</label>
          <div class="species-picker">
            <input id="attacker-pokemon" class="pokemon-select species-search-input" type="text" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="attacker-pokemon-options" autocomplete="off" spellcheck="false" required />
            <div id="attacker-pokemon-options" class="species-options" role="listbox" aria-label="Pokémon matches" hidden></div>
          </div>
          <div class="species-summary">
            <div id="attacker-types" class="type-list"></div>
            <span id="attacker-base-stats" class="base-total"></span>
          </div>
          <div class="compact-set-grid">
            <label class="field-label half-compact-field">Type 1<select id="attacker-type-1"></select></label>
            <label class="field-label half-compact-field">Type 2<select id="attacker-type-2"></select></label>
            <div class="compact-field tera-type-field"><label for="attacker-tera-type">Tera Type</label><div class="tera-row"><select id="attacker-tera-type"></select><label class="tera-toggle"><input id="attacker-terastallized" type="checkbox" /> Tera</label></div></div>
            <label class="field-label form-field">Form<select id="attacker-form"></select></label>
            <label class="field-label half-compact-field set-grid-row-start">Gender<select id="attacker-gender"><option value="">Auto</option><option value="M">Male</option><option value="F">Female</option><option value="N">Genderless</option></select></label>
            <label class="field-label half-compact-field">Level<input id="attacker-level" type="number" min="1" max="100" value="100" /></label>
            <div class="compact-field current-hp-field"><label for="attacker-curhp">Current HP</label><div class="current-hp-control"><input id="attacker-curhp" type="number" min="0" value="1" /><span>/</span><output id="attacker-maxhp">—</output><span class="hp-percent-wrap"><input id="attacker-hp-percent" class="hp-percent-input" type="number" min="0" max="100" step="1" value="100" aria-label="Current HP percentage" /><span>%</span></span></div></div>
          </div>
          <div class="two-fields nature-status-fields">
            <label class="field-label">Nature<select id="attacker-nature"></select></label>
            <label class="field-label">Status<select id="attacker-status"><option value="">Healthy</option><option value="brn">Burned</option><option value="par">Paralyzed</option><option value="psn">Poisoned</option><option value="tox">Badly poisoned</option><option value="slp">Asleep</option><option value="frz">Frozen</option></select></label>
          </div>
          <div class="two-fields ability-item-fields">
            <label class="field-label">Ability<select id="attacker-ability"></select></label>
            <label class="field-label">Item<select id="attacker-item" class="item-select"></select></label>
          </div>
          <p id="attacker-ability-note" class="mechanics-note"></p>
          <div class="ev-heading"><span>STATS</span></div>
          <div class="stats-table-wrap"><table class="stats-table"><thead><tr><th></th><th>Base</th><th>IVs</th><th>EVs</th><th>Stat</th><th>Stage</th><th>Modified</th></tr></thead><tbody data-stats-side="attacker"></tbody></table></div>
          <div class="move-slots-heading">MOVES</div>
          <div class="move-slots" data-moves-side="attacker"></div>
        </section>

        <section class="move-card" aria-labelledby="move-heading">
          <div class="card-heading">
            <div class="role-label"><span class="role-icon move-icon">✦</span><span>FIELD</span></div>
          </div>
          <div class="game-type-toggle" role="group" aria-label="Battle format">
            <button type="button" class="segmented-button is-active" data-game-type="Singles">Singles</button>
            <button type="button" class="segmented-button" data-game-type="Doubles">Doubles</button>
          </div>
          <div class="level-presets" role="group" aria-label="Set both Pokémon levels">
            <button type="button" class="segmented-button is-active" data-level="100">Level 100</button>
            <button type="button" class="segmented-button" data-level="50">Level 50</button>
            <button type="button" class="segmented-button" data-level="5">Level 5</button>
          </div>
          <label class="field-label" for="weather-select">Weather</label>
          <select id="weather-select">
            <option value="">None</option>
            <option value="Sun">Sun</option>
            <option value="Rain">Rain</option>
            <option value="Sand">Sand</option>
            <option value="Hail">Hail</option>
            <option value="Snow">Snow</option>
            <option value="Harsh Sunshine">Harsh Sunshine</option>
            <option value="Heavy Rain">Heavy Rain</option>
            <option value="Strong Winds">Strong Winds</option>
          </select>
          <label class="field-label" for="terrain-select">Terrain</label>
          <select id="terrain-select">
            <option value="">None</option>
            <option value="Electric">Electric</option>
            <option value="Grassy">Grassy</option>
            <option value="Psychic">Psychic</option>
            <option value="Misty">Misty</option>
          </select>
          <div class="two-fields room-fields">
            <label class="switch-row"><input id="magic-room-check" type="checkbox" /><span class="switch-track"></span><span>Magic Room</span></label>
            <label class="switch-row"><input id="wonder-room-check" type="checkbox" /><span class="switch-track"></span><span>Wonder Room</span></label>
          </div>
          <label class="switch-row"><input id="gravity-check" type="checkbox" /><span class="switch-track"></span><span>Gravity</span></label>
          <div class="section-divider"></div>
          <p class="switches-heading conditions-title">SIDE CONDITIONS <span>P1 · P2</span></p>
          <div class="condition-matrix" data-condition-matrix></div>
        </section>

        <section class="team-card defender-card" aria-labelledby="defender-heading">
          <div class="card-heading">
            <div class="role-label"><span class="role-icon defender-icon">↙</span><span>POKÉMON 2</span></div>
            <span class="turn-chip">P2</span>
          </div>
          <label class="field-label" for="defender-pokemon">Pokémon</label>
          <div class="species-picker">
            <input id="defender-pokemon" class="pokemon-select species-search-input" type="text" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="defender-pokemon-options" autocomplete="off" spellcheck="false" required />
            <div id="defender-pokemon-options" class="species-options" role="listbox" aria-label="Pokémon matches" hidden></div>
          </div>
          <div class="species-summary">
            <div id="defender-types" class="type-list"></div>
            <span id="defender-base-stats" class="base-total"></span>
          </div>
          <div class="compact-set-grid">
            <label class="field-label half-compact-field">Type 1<select id="defender-type-1"></select></label>
            <label class="field-label half-compact-field">Type 2<select id="defender-type-2"></select></label>
            <div class="compact-field tera-type-field"><label for="defender-tera-type">Tera Type</label><div class="tera-row"><select id="defender-tera-type"></select><label class="tera-toggle"><input id="defender-terastallized" type="checkbox" /> Tera</label></div></div>
            <label class="field-label form-field">Form<select id="defender-form"></select></label>
            <label class="field-label half-compact-field set-grid-row-start">Gender<select id="defender-gender"><option value="">Auto</option><option value="M">Male</option><option value="F">Female</option><option value="N">Genderless</option></select></label>
            <label class="field-label half-compact-field">Level<input id="defender-level" type="number" min="1" max="100" value="100" /></label>
            <div class="compact-field current-hp-field"><label for="defender-curhp">Current HP</label><div class="current-hp-control"><input id="defender-curhp" type="number" min="0" value="1" /><span>/</span><output id="defender-maxhp">—</output><span class="hp-percent-wrap"><input id="defender-hp-percent" class="hp-percent-input" type="number" min="0" max="100" step="1" value="100" aria-label="Current HP percentage" /><span>%</span></span></div></div>
          </div>
          <div class="two-fields nature-status-fields">
            <label class="field-label">Nature<select id="defender-nature"></select></label>
            <label class="field-label">Status<select id="defender-status"><option value="">Healthy</option><option value="brn">Burned</option><option value="par">Paralyzed</option><option value="psn">Poisoned</option><option value="tox">Badly poisoned</option><option value="slp">Asleep</option><option value="frz">Frozen</option></select></label>
          </div>
          <div class="two-fields ability-item-fields">
            <label class="field-label">Ability<select id="defender-ability"></select></label>
            <label class="field-label">Item<select id="defender-item" class="item-select"></select></label>
          </div>
          <p id="defender-ability-note" class="mechanics-note"></p>
          <div class="ev-heading"><span>STATS</span></div>
          <div class="stats-table-wrap"><table class="stats-table"><thead><tr><th></th><th>Base</th><th>IVs</th><th>EVs</th><th>Stat</th><th>Stage</th><th>Modified</th></tr></thead><tbody data-stats-side="defender"></tbody></table></div>
          <div class="move-slots-heading">MOVES</div>
          <div class="move-slots" data-moves-side="defender"></div>
        </section>
      </form>

      <details id="set-panel" class="custom-data-panel">
        <summary><span class="summary-icon">＋</span> Import / export Showdown sets</summary>
        <div class="data-panel-content">
          <p>Paste standard Showdown or Poképaste set text. Import up to two sets at once: the first fills your Pokémon and the second fills the opponent. Export writes both sets in the same format.</p>
          <div class="data-actions">
            <button id="import-sets" class="outline-button" type="button">Import sets</button>
            <button id="export-sets" class="outline-button" type="button">Export both sets</button>
            <button id="export-attacker" class="outline-button" type="button">Export your set</button>
            <button id="export-defender" class="outline-button" type="button">Export opponent set</button>
          </div>
          <textarea id="set-paste" spellcheck="false" aria-label="Showdown set paste" placeholder="Kangaskhan-Doll-Plush @ Leftovers&#10;Ability: Fluffy&#10;Tera Type: Ghost&#10;EVs: 252 HP / 4 Atk / 252 Def&#10;Impish Nature&#10;- Wish&#10;- Poltergeist&#10;- Circle Throw&#10;- Body Slam"></textarea>
          <div class="data-panel-footer"><span id="set-message">Set exports include abilities, items, EVs, IVs, nature, level, tera type, and moves.</span></div>
        </div>
      </details>

      <footer class="page-footer"><span>HELLcalc <span class="footer-dot">·</span> Draft matchup tools</span><span>Calculations run locally in your browser</span></footer>
    </main>
  </div>
`;

function parseJson(text) {
  try {
    return JSON.parse(text);
  } catch {
    throw new Error('That file is not valid JSON.');
  }
}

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

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[char]);
}

function natdexExists(entry, generation) {
  if (generation < 8) return Generations.DEFAULT_EXISTS(entry, generation);
  if (entry.kind === 'Ability' && entry.id === 'noability') return false;
  // Treat negative-numbered server entries as custom Dex content even when
  // the upstream package marks a CAP/custom record nonstandard for NatDex.
  if (Number(entry.num) < 0) return true;
  if (!entry.exists) return false;
  // This draft format explicitly adds Past, Unobtainable, and LGPE data.
  return !entry.isNonstandard || ['Past', 'Unobtainable', 'LGPE'].includes(entry.isNonstandard);
}

function bdspDraftExists(entry) {
  if (!entry.exists) return false;
  if (entry.kind === 'Ability' && entry.id === 'noability') return false;
  // This server's BDSP mod intentionally carries its own custom and cross-generation draft Dex.
  return true;
}

function getModSnapshot(key) {
  const bundled = bundledSnapshot.mods?.[key] ?? {};
  const local = customSnapshot.mods?.[key] ?? {};
  return deepMerge(bundled, local);
}

function includeLeagueCustomDex(format, modData) {
  if (format.generation !== 9) return modData;
  const leagueData = getModSnapshot('gen8BdspDraft');
  const merged = deepMerge({}, modData);
  const nativeSpeciesIds = new Set(Object.keys(modData.Pokedex ?? {}));
  const customSpeciesIds = new Set(Object.entries(leagueData.Pokedex ?? {})
    .filter(([, entry]) => Number(entry.num) < 0)
    .map(([id]) => id));
  for (const table of ['Pokedex', 'Moves', 'Abilities', 'Items']) {
    const additions = Object.fromEntries(Object.entries(leagueData[table] ?? {})
      .filter(([, entry]) => Number(entry.num) < 0)
      .filter(([id]) => !merged[table]?.[id]));
    merged[table] = { ...(merged[table] ?? {}), ...additions };
  }
  const formatData = Object.fromEntries(Object.entries(leagueData.FormatsData ?? {})
    .filter(([id]) => customSpeciesIds.has(id) && !nativeSpeciesIds.has(id)));
  merged.FormatsData = { ...(merged.FormatsData ?? {}), ...formatData };
  return merged;
}

function makeGeneration(format) {
  const cached = generationCache.get(format.dataKey);
  if (cached) return cached;
  Dex.mod(format.parent);
  const modData = includeLeagueCustomDex(format, getModSnapshot(format.dataKey));
  const additions = deepMerge({}, modData);
  // Showdown stores these tables as Pokedex / TypeChart; @pkmn/dex calls
  // the same tables Species / Types. Without this mapping it silently falls
  // back to empty placeholders for every custom species.
  additions.Species = deepMerge(additions.Species ?? {}, additions.Pokedex ?? {});
  additions.Types = deepMerge(additions.Types ?? {}, additions.TypeChart ?? {});
  delete additions.Pokedex;
  delete additions.TypeChart;
  for (const [id, formatData] of Object.entries(additions.FormatsData ?? {})) {
    if (additions.Species[id]) additions.Species[id] = { ...additions.Species[id], ...formatData };
  }
  delete additions.FormatsData;
  additions.Scripts = { ...(additions.Scripts ?? {}), inherit: format.parent };
  const moddedDex = Dex.mod(`${format.modId}${++dexModCounter}`, additions);
  const generations = new Generations(
    new ModdedDex(moddedDex),
    format.generation === 9 ? natdexExists : bdspDraftExists,
  );
  const generation = generations.get(format.mechanicsGeneration ?? format.generation);
  generationCache.set(format.dataKey, generation);
  return generation;
}

function optionList(select, records, getValue, getLabel, selected, emptyLabel = null) {
  const options = [];
  if (emptyLabel !== null) {
    options.push(`<option value="">${escapeHtml(emptyLabel)}</option>`);
  }
  for (const record of records) {
    const value = getValue(record);
    options.push(`<option value="${escapeHtml(value)}">${escapeHtml(getLabel(record))}</option>`);
  }
  select.innerHTML = options.join('');
  if ([...select.options].some((option) => option.value === selected)) select.value = selected;
  else if (select.options.length) select.selectedIndex = 0;
}

function listFrom(api) {
  return Array.from(api ?? []);
}

function catalogFor(generation = currentGeneration) {
  let catalog = catalogCache.get(generation);
  if (catalog) return catalog;
  const natures = listFrom(generation.natures)
    .map((nature) => typeof nature === 'string' ? { name: nature } : nature)
    .filter((nature) => nature.name)
    .sort((a, b) => a.name.localeCompare(b.name));
  const abilities = listFrom(generation.abilities)
    .filter((ability) => ability.exists && ability.name && ability.id !== 'noability')
    .sort((a, b) => a.name.localeCompare(b.name));
  const types = listFrom(generation.types)
    .map((type) => typeof type === 'string' ? type : type.name)
    .filter(Boolean);
  const items = listFrom(generation.items)
    .filter((item) => item.exists && item.name)
    .sort((a, b) => a.name.localeCompare(b.name));
  const moves = listFrom(generation.moves)
    .filter((move) => move.exists && move.name)
    .sort((a, b) => a.name.localeCompare(b.name));
  const species = listFrom(generation.species)
    .filter((entry) => entry.exists && entry.name && entry.baseStats)
    .sort((a, b) => (a.num || 99999) - (b.num || 99999) || a.name.localeCompare(b.name));
  catalog = { natures, abilities, types, items, moves, species };
  catalogCache.set(generation, catalog);
  return catalog;
}

function speciesRecord(nameOrId) {
  return currentGeneration?.species.get(nameOrId);
}

function selectedSpeciesName(side) {
  const input = document.querySelector(`#${side}-pokemon`);
  return input.dataset.selectedSpecies || input.value;
}

function closeSpeciesPicker(side, { restore = false } = {}) {
  const input = document.querySelector(`#${side}-pokemon`);
  const options = document.querySelector(`#${side}-pokemon-options`);
  options.hidden = true;
  input.setAttribute('aria-expanded', 'false');
  input.removeAttribute('aria-activedescendant');
  if (restore) input.value = input.dataset.selectedSpecies ?? '';
}

function setSpeciesSelection(side, speciesName, { notify = false } = {}) {
  const input = document.querySelector(`#${side}-pokemon`);
  input.value = speciesName ?? '';
  input.dataset.selectedSpecies = speciesName ?? '';
  closeSpeciesPicker(side);
  if (notify) input.dispatchEvent(new Event('change', { bubbles: true }));
}

function renderSpeciesOptions(side, query = '') {
  const options = document.querySelector(`#${side}-pokemon-options`);
  const input = document.querySelector(`#${side}-pokemon`);
  const queryId = normalizeId(query);
  const matches = currentSpecies.filter((species) => !queryId || normalizeId(species.name).includes(queryId)).slice(0, 100);
  options.innerHTML = matches.length
    ? matches.map((species, index) => `<button id="${side}-species-option-${index}" class="species-option${index === 0 ? ' is-active' : ''}" type="button" tabindex="-1" role="option" aria-selected="${index === 0}" data-species="${escapeHtml(species.name)}">${escapeHtml(species.name)}</button>`).join('')
    : '<div class="species-no-results">No matching Pokémon</div>';
  options.scrollTop = 0;
  options.hidden = false;
  input.setAttribute('aria-expanded', 'true');
  if (matches.length) input.setAttribute('aria-activedescendant', `${side}-species-option-0`);
  else input.removeAttribute('aria-activedescendant');
}

function activateSpeciesOption(side, index) {
  const input = document.querySelector(`#${side}-pokemon`);
  const options = document.querySelector(`#${side}-pokemon-options`);
  const buttons = [...options.querySelectorAll('[data-species]')];
  if (!buttons.length) return -1;
  const activeIndex = Math.max(0, Math.min(buttons.length - 1, index));
  buttons.forEach((button, buttonIndex) => {
    const active = buttonIndex === activeIndex;
    button.classList.toggle('is-active', active);
    button.setAttribute('aria-selected', String(active));
  });
  input.setAttribute('aria-activedescendant', buttons[activeIndex].id);
  buttons[activeIndex].scrollIntoView({ block: 'nearest' });
  return activeIndex;
}

function commitSpeciesSelection(side, speciesName) {
  const species = currentSpecies.find((entry) => entry.name === speciesName);
  if (!species) return;
  setSpeciesSelection(side, species.name);
  document.querySelector(`#${side}-pokemon`).dispatchEvent(new Event('change', { bubbles: true }));
}

function setupSpeciesPicker(side) {
  const input = document.querySelector(`#${side}-pokemon`);
  const options = document.querySelector(`#${side}-pokemon-options`);
  let activeIndex = 0;
  input.addEventListener('focus', () => {
    input.select();
    activeIndex = 0;
    renderSpeciesOptions(side, '');
  });
  input.addEventListener('click', () => {
    if (options.hidden) {
      input.select();
      activeIndex = 0;
      renderSpeciesOptions(side, '');
    }
  });
  input.addEventListener('input', () => {
    activeIndex = 0;
    renderSpeciesOptions(side, input.value);
  });
  input.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (options.hidden) renderSpeciesOptions(side, input.value);
      activeIndex = activateSpeciesOption(side, activeIndex + (event.key === 'ArrowDown' ? 1 : -1));
    } else if (event.key === 'Enter') {
      const active = options.querySelector('[aria-selected="true"][data-species]');
      const exact = currentSpecies.find((species) => normalizeId(species.name) === normalizeId(input.value));
      if (active || exact) {
        event.preventDefault();
        commitSpeciesSelection(side, active?.dataset.species ?? exact.name);
      }
    } else if (event.key === 'Escape') {
      closeSpeciesPicker(side, { restore: true });
    }
  });
  input.addEventListener('blur', () => {
    setTimeout(() => {
      if (options.contains(document.activeElement)) return;
      const exact = currentSpecies.find((species) => normalizeId(species.name) === normalizeId(input.value));
      if (exact) commitSpeciesSelection(side, exact.name);
      else closeSpeciesPicker(side, { restore: true });
    }, 0);
  });
  options.addEventListener('pointerdown', (event) => {
    if (event.target.closest('[data-species]')) event.preventDefault();
  });
  options.addEventListener('click', (event) => {
    const option = event.target.closest('[data-species]');
    if (option) commitSpeciesSelection(side, option.dataset.species);
  });
}

function refreshSpeciesSummary(side) {
  const value = selectedSpeciesName(side);
  const species = speciesRecord(value);
  const types = document.querySelector(`#${side}-types`);
  const total = document.querySelector(`#${side}-base-stats`);
  if (!species) {
    types.replaceChildren();
    total.textContent = '';
    return;
  }
  const statTotal = Object.values(species.baseStats ?? {}).reduce((sum, stat) => sum + (Number(stat) || 0), 0);
  total.textContent = `BST ${statTotal}`;
  for (const [stat] of STATS) document.querySelector(`#${side}-ev-${stat}`).value = '0';
  const speciesTypes = species.types ?? [];
  const typeOptions = [...new Set([...currentTypes, ...speciesTypes])];
  optionList(document.querySelector(`#${side}-type-1`), typeOptions, (type) => type, (type) => type, speciesTypes[0] ?? '', '(Choose type)');
  optionList(document.querySelector(`#${side}-type-2`), typeOptions, (type) => type, (type) => type, speciesTypes[1] ?? '', '(No second type)');
  refreshTypeSummary(side, species);
  refreshFormSelect(side, species);
  const primaryAbility = species.abilities?.['0'] ?? species.abilities?.[0] ?? Object.values(species.abilities ?? {}).find(Boolean) ?? '';
  const abilitySelect = document.querySelector(`#${side}-ability`);
  const abilityOptions = primaryAbility && !currentAbilities.some((ability) => ability.name === primaryAbility)
    ? [...currentAbilities, { name: primaryAbility }]
    : currentAbilities;
  optionList(abilitySelect, abilityOptions, (ability) => ability.name, (ability) => ability.name, primaryAbility, '(No ability)');
  refreshStatRows(side, { resetCurrentHp: true, resetBaseStats: true });
  refreshAbilityNote(side);
}

function refreshFormSelect(side, species) {
  const baseSpecies = species.baseSpecies || species.name;
  const forms = currentSpecies.filter((entry) => (entry.baseSpecies || entry.name) === baseSpecies);
  const select = document.querySelector(`#${side}-form`);
  optionList(select, forms, (entry) => entry.name, (entry) => entry.forme || 'Standard', species.name);
  select.disabled = forms.length < 2;
}

function refreshTypeSummary(side, species = speciesRecord(selectedSpeciesName(side))) {
  const types = document.querySelector(`#${side}-types`);
  if (!species) return;
  const selected = [
    document.querySelector(`#${side}-type-1`).value || species.types[0],
    document.querySelector(`#${side}-type-2`).value,
  ].filter((type, index, values) => type && values.indexOf(type) === index);
  types.innerHTML = selected.map((type) => `<span class="type-chip type-${escapeHtml(type.toLowerCase())}">${escapeHtml(type)}</span>`).join('');
}

function refreshAbilityNote(side) {
  const abilityName = document.querySelector(`#${side}-ability`).value;
  const ability = abilityName ? currentGeneration?.abilities.get(abilityName) : undefined;
  const note = document.querySelector(`#${side}-ability-note`);
  const abilityId = normalizeId(abilityName);
  note.textContent = abilityId === 'arcanemight'
    ? 'Arcane Might doubles SpA for special moves.'
    : Number(ability?.num) < 0
      ? 'Custom ability data is loaded; supported damage effects are applied.'
      : '';
}

function fillNatureSelects() {
  const { natures } = catalogFor();
  for (const side of ['attacker', 'defender']) {
    const select = document.querySelector(`#${side}-nature`);
    const previous = select.value || 'Serious';
    optionList(select, natures, (nature) => nature.name, (nature) => natureLabel(nature), previous);
  }
}

function natureLabel(nature) {
  const { plus, minus } = nature;
  if (!plus || !minus || plus === minus) return `${nature.name} (Neutral)`;
  return `${nature.name} (+${NATURE_STAT_LABELS[plus] ?? plus}, -${NATURE_STAT_LABELS[minus] ?? minus})`;
}

function fillAbilitySelects() {
  currentAbilities = catalogFor().abilities;
  for (const side of ['attacker', 'defender']) {
    const select = document.querySelector(`#${side}-ability`);
    optionList(select, currentAbilities, (ability) => ability.name, (ability) => ability.name, select.value, '(No ability)');
  }
}

function fillTypeControls() {
  currentTypes = catalogFor().types;
  for (const side of ['attacker', 'defender']) {
    optionList(document.querySelector(`#${side}-tera-type`), currentTypes, (type) => type, (type) => type, '', '(No tera type)');
    optionList(document.querySelector(`#${side}-type-1`), currentTypes, (type) => type, (type) => type, '', '(Choose type)');
    optionList(document.querySelector(`#${side}-type-2`), currentTypes, (type) => type, (type) => type, '', '(No second type)');
    const teraField = document.querySelector(`#${side}-terastallized`);
    const teraSelect = document.querySelector(`#${side}-tera-type`);
    teraField.disabled = currentFormat.mechanicsGeneration < 9;
    teraSelect.disabled = currentFormat.mechanicsGeneration < 9;
    if (currentFormat.mechanicsGeneration < 9) {
      teraField.checked = false;
      teraSelect.value = '';
    }
  }
}

function fillItemSelects() {
  const { items } = catalogFor();
  for (const side of ['attacker', 'defender']) {
    const select = document.querySelector(`#${side}-item`);
    const previous = select.value;
    optionList(select, items, (item) => item.name, (item) => item.name, previous, '(No item)');
  }
}

function fillMoveSelects(previousMoveSets = {}) {
  currentMoves = catalogFor().moves;
  for (const side of ['attacker', 'defender']) {
    const container = document.querySelector(`[data-moves-side="${side}"]`);
    container.innerHTML = Array.from({ length: MOVE_SLOTS }, (_, index) => {
      const slot = index + 1;
      return `<div class="move-slot" data-move-slot="${slot}">
        <label class="sr-only" for="${side}-move-${slot}">Move ${slot}</label>
        <select id="${side}-move-${slot}" class="slot-move-select"><option value="">(No move)</option></select>
        <input id="${side}-power-${slot}" class="move-power-override" type="number" min="0" max="1000" placeholder="Var" title="Base power from the selected move. Edit only to override." aria-label="Move ${slot} base power" />
        <select id="${side}-move-type-${slot}" class="move-type-override" aria-label="Move ${slot} type override"><option value="">Type</option></select>
        <select id="${side}-category-${slot}" class="move-category-override" aria-label="Move ${slot} category override"><option value="">Category</option><option>Physical</option><option>Special</option><option>Status</option></select>
        <label class="move-flag" title="Critical hit"><input id="${side}-crit-${slot}" type="checkbox" />Crit</label>
        <label class="move-flag" title="Use a Z-Move"><input id="${side}-z-${slot}" type="checkbox" />Z</label>
      </div>`;
    }).join('');
    for (let index = 1; index <= MOVE_SLOTS; index++) {
      const select = document.querySelector(`#${side}-move-${index}`);
      optionList(select, currentMoves, (move) => move.name, (move) => move.name, previousMoveSets[side]?.[index - 1] ?? '', '(No move)');
      const typeSelect = document.querySelector(`#${side}-move-type-${index}`);
      for (const type of currentTypes) typeSelect.add(new Option(type, type));
      refreshMoveSlot(side, index);
    }
  }
  fillConditionMatrix();
}

function refreshMoveSlot(side, slot) {
  const name = document.querySelector(`#${side}-move-${slot}`).value;
  const move = name ? currentGeneration.moves.get(name) : undefined;
  const power = document.querySelector(`#${side}-power-${slot}`);
  const type = document.querySelector(`#${side}-move-type-${slot}`);
  const category = document.querySelector(`#${side}-category-${slot}`);
  if (!move?.exists) {
    power.value = '';
    power.placeholder = 'BP';
    type.value = '';
    category.value = '';
    return;
  }
  power.value = move.basePowerCallback && !move.basePower ? '' : String(Number(move.basePower) || 0);
  power.placeholder = move.basePowerCallback && !move.basePower ? 'Var' : 'BP';
  if (move.type && ![...type.options].some((option) => option.value === move.type)) {
    type.add(new Option(move.type, move.type));
  }
  type.value = move.type || '';
  category.value = [...category.options].some((option) => option.value === move.category) ? move.category : '';
}

function fillConditionMatrix() {
  const container = document.querySelector('[data-condition-matrix]');
  const header = '<div class="condition-header"><span>Condition</span><span>P1</span><span>P2</span></div>';
  const spikes = `<div class="condition-line"><span>Spikes</span>${['attacker', 'defender'].map((side) => `<select id="${side}-condition-spikes" aria-label="${side} Spikes"><option value="0">0</option><option value="1">1</option><option value="2">2</option><option value="3">3</option></select>`).join('')}</div>`;
  const rows = CONDITIONS.map(([key, label]) => `<div class="condition-line"><span>${label}</span>${['attacker', 'defender'].map((side, index) => `<label class="condition-switch"><input id="${side}-condition-${key}" type="checkbox" aria-label="${label} for P${index + 1}" /><span></span></label>`).join('')}</div>`).join('');
  container.innerHTML = `${header}${spikes}${rows}`;
}

function moveData(name) {
  return name ? currentGeneration.moves.get(name) : undefined;
}

function fillSpeciesSelects({ reset = false } = {}) {
  currentSpecies = catalogFor().species;
  for (const side of ['attacker', 'defender']) {
    const previous = reset ? currentFormat[`default${side === 'attacker' ? 'Attacker' : 'Defender'}`] : selectedSpeciesName(side);
    const selected = currentSpecies.some((species) => species.name === previous) ? previous : currentFormat[`default${side === 'attacker' ? 'Attacker' : 'Defender'}`];
    setSpeciesSelection(side, selected);
    refreshSpeciesSummary(side);
  }
}

function fillStatsTables() {
  for (const side of ['attacker', 'defender']) {
    const body = document.querySelector(`[data-stats-side="${side}"]`);
    body.innerHTML = STATS.map(([stat, label]) => `
      <tr><th scope="row">${label}</th><td><input id="${side}-base-${stat}" class="stat-base-input" type="number" min="1" max="255" value="1" aria-label="${label} base stat override" title="Edit this Pokémon's base ${label} stat" /></td>
      <td><input id="${side}-iv-${stat}" class="stat-iv-input" type="number" min="0" max="31" value="31" aria-label="${label} IV" /></td>
      <td><input id="${side}-ev-${stat}" class="stat-ev-input" type="number" min="0" max="252" step="4" value="0" aria-label="${label} EV" /></td>
      <td id="${side}-stat-${stat}" class="final-stat">—</td>
      <td>${stat === 'hp' ? '' : `<select id="${side}-stage-${stat}" class="stat-stage-select" aria-label="${label} stat stage" title="${label} stage"><option value="6">+6</option><option value="5">+5</option><option value="4">+4</option><option value="3">+3</option><option value="2">+2</option><option value="1">+1</option><option value="0" selected>0</option><option value="-1">-1</option><option value="-2">-2</option><option value="-3">-3</option><option value="-4">-4</option><option value="-5">-5</option><option value="-6">-6</option></select>`}</td>
      <td id="${side}-modified-${stat}" class="modified-stat">—</td></tr>
    `).join('');
  }
}

function itemStatMultiplier(item, species, stat) {
  const itemId = normalizeId(item);
  const speciesName = normalizeId(species?.name);
  const baseSpecies = normalizeId(species?.baseSpecies || species?.name);
  if (itemId === 'choiceband' && stat === 'atk') return 1.5;
  if (itemId === 'choicespecs' && stat === 'spa') return 1.5;
  if (itemId === 'choicescarf' && stat === 'spe') return 1.5;
  if (itemId === 'assaultvest' && stat === 'spd') return 1.5;
  if (itemId === 'eviolite' && (stat === 'def' || stat === 'spd') && (species?.nfe || species?.evos?.length)) return 1.5;
  if (itemId === 'lightball' && baseSpecies === 'pikachu' && (stat === 'atk' || stat === 'spa')) return 2;
  if (itemId === 'thickclub' && ['cubone', 'marowak'].includes(baseSpecies) && stat === 'atk') return 2;
  if (itemId === 'deepseatooth' && baseSpecies === 'clamperl' && stat === 'spa') return 2;
  if (itemId === 'deepseascale' && baseSpecies === 'clamperl' && stat === 'spd') return 2;
  if (itemId === 'metalpowder' && speciesName === 'ditto' && stat === 'def') return 2;
  if (itemId === 'quickpowder' && speciesName === 'ditto' && stat === 'spe') return 2;
  if (['ironball', 'machobrace', 'powerweight', 'powerbracer', 'powerbelt', 'powerlens', 'powerband', 'poweranklet'].includes(itemId) && stat === 'spe') return 0.5;
  return 1;
}

function syncHpPercentage(side, source = 'hp') {
  const currentHp = document.querySelector(`#${side}-curhp`);
  const percent = document.querySelector(`#${side}-hp-percent`);
  const maxHp = Math.max(1, Number(document.querySelector(`#${side}-maxhp`).textContent) || 1);
  if (source === 'percent') {
    if (percent.value === '') return;
    const value = Math.max(0, Math.min(100, Math.round(Number(percent.value) || 0)));
    percent.value = String(value);
    currentHp.value = String(Math.round(maxHp * value / 100));
    return;
  }
  if (currentHp.value === '') return;
  const value = Math.max(0, Math.min(maxHp, Number(currentHp.value) || 0));
  currentHp.value = String(value);
  percent.value = String(Math.round(value / maxHp * 100));
}

function refreshStatRows(side, { resetCurrentHp = false, resetBaseStats = false } = {}) {
  const species = speciesRecord(selectedSpeciesName(side));
  if (!species) return;
  const level = Math.max(1, Math.min(100, numericValue(`${side}-level`, 100)));
  const nature = currentGeneration.natures.get(document.querySelector(`#${side}-nature`).value || 'Serious');
  for (const [stat] of STATS) {
    const baseInput = document.querySelector(`#${side}-base-${stat}`);
    const originalBase = Number(species.baseStats?.[stat]) || 1;
    const base = Math.max(1, Math.min(255, resetBaseStats || !baseInput.value ? originalBase : numericValue(`${side}-base-${stat}`, originalBase)));
    baseInput.value = String(base);
    const ivInput = document.querySelector(`#${side}-iv-${stat}`);
    const evInput = document.querySelector(`#${side}-ev-${stat}`);
    const iv = Math.max(0, Math.min(31, numericValue(`${side}-iv-${stat}`, 31)));
    const ev = Math.max(0, Math.min(252, numericValue(`${side}-ev-${stat}`, 0)));
    ivInput.value = String(iv);
    evInput.value = String(ev);
    const statValue = currentGeneration.stats.calc(stat, base, iv, ev, level, nature);
    document.querySelector(`#${side}-stat-${stat}`).textContent = String(statValue);
    const modifiedCell = document.querySelector(`#${side}-modified-${stat}`);
    if (stat === 'hp') {
      modifiedCell.textContent = '—';
    } else {
      const stage = Math.max(-6, Math.min(6, numericValue(`${side}-stage-${stat}`, 0)));
        const item = document.querySelector(`#${side}-item`).value;
        const itemMultiplier = itemStatMultiplier(item, species, stat);
        const ability = normalizeId(document.querySelector(`#${side}-ability`).value);
        const abilityMultiplier = stat === 'spa' && ability === 'arcanemight' ? 2 : 1;
        const abilityAdjustedStat = Math.floor(statValue * abilityMultiplier);
        const stagedStat = Math.floor(abilityAdjustedStat * (stage >= 0 ? (2 + stage) / 2 : 2 / (2 - stage)));
        const modifiedStat = Math.floor(stagedStat * itemMultiplier);
        modifiedCell.textContent = stage === 0 && itemMultiplier === 1 && abilityMultiplier === 1 ? '—' : String(modifiedStat);
        modifiedCell.title = [
          stage ? `${stage > 0 ? '+' : ''}${stage} stage` : '',
          itemMultiplier !== 1 ? `${item} ×${itemMultiplier}` : '',
          abilityMultiplier !== 1 ? 'Arcane Might ×2' : '',
        ].filter(Boolean).join(' · ');
    }
  }
  const baseTotal = STATS.reduce((sum, [stat]) => sum + numericValue(`${side}-base-${stat}`, 1), 0);
  document.querySelector(`#${side}-base-stats`).textContent = `BST ${baseTotal}`;
  const hp = Number(document.querySelector(`#${side}-stat-hp`).textContent) || 1;
  const currentHp = document.querySelector(`#${side}-curhp`);
  currentHp.max = String(hp);
  if (resetCurrentHp || (!currentHp.value && document.activeElement !== currentHp) || Number(currentHp.value) > hp) currentHp.value = String(hp);
  document.querySelector(`#${side}-maxhp`).textContent = String(hp);
  const percent = document.querySelector(`#${side}-hp-percent`);
  if (document.activeElement !== percent || percent.value !== '') syncHpPercentage(side);
}

function updateFormatNote() {
  const formatData = bundledSnapshot.formats?.[currentFormat.dataKey];
  const formatId = formatData?.id ?? bundledSnapshot.formatIds?.[currentFormat.dataKey];
  const detail = currentFormat.generation === 9
    ? 'National Dex · Gen 9 mechanics'
    : 'BDSP data · Gen 9 mechanics';
  document.querySelector('#format-id-note').textContent = formatId ? `${detail} · ${formatId}` : detail;
  const rules = [
    ...(formatData?.ruleset ?? []),
    ...(formatData?.banlist ?? []).map((rule) => `− ${rule}`),
    ...(formatData?.unbanlist ?? []).map((rule) => `+ ${rule}`),
  ];
  document.querySelector('#format-rules-note').textContent = rules.length ? `RULES · ${rules.join(' · ')}` : '';
  document.querySelector('#result-format').textContent = currentFormat.label.toUpperCase();
}

function updateDexBadge() {
  const mod = getModSnapshot(currentFormat.dataKey);
  const customIds = new Set(Object.entries(mod.Pokedex ?? {}).filter(([, species]) => Number(species.num) < 0).map(([id]) => id));
  if (currentFormat.generation === 9) {
    for (const [id, species] of Object.entries(getModSnapshot('gen8BdspDraft').Pokedex ?? {})) {
      if (Number(species.num) < 0) customIds.add(id);
    }
  }
  const customSpecies = customIds.size;
  const badge = document.querySelector('#dex-status');
  badge.textContent = customSpecies ? `League Dex · ${customSpecies} custom Pokémon` : 'League Dex · server format data';
  badge.title = customSpecies ? `${customSpecies} custom Pokémon/forms included in this format's Showdown data` : 'Using the selected format data from the bundled Showdown snapshot';
}

function reinitializeFormat({ resetSpecies = false } = {}) {
  const previousAttacker = selectedSpeciesName('attacker');
  const previousDefender = selectedSpeciesName('defender');
  const previousMoveSets = Object.fromEntries(['attacker', 'defender'].map((side) => [
    side,
    Array.from({ length: MOVE_SLOTS }, (_, index) => document.querySelector(`#${side}-move-${index + 1}`)?.value ?? ''),
  ]));
  currentGeneration = makeGeneration(currentFormat);
  fillAbilitySelects();
  fillTypeControls();
  fillSpeciesSelects({ reset: resetSpecies || !previousAttacker || !previousDefender });
  if (!resetSpecies) {
    setSpeciesSelection('attacker', currentSpecies.some((s) => s.name === previousAttacker) ? previousAttacker : currentFormat.defaultAttacker);
    setSpeciesSelection('defender', currentSpecies.some((s) => s.name === previousDefender) ? previousDefender : currentFormat.defaultDefender);
    refreshSpeciesSummary('attacker');
    refreshSpeciesSummary('defender');
  }
  fillNatureSelects();
  fillItemSelects();
  fillMoveSelects(previousMoveSets);
  refreshStatRows('attacker');
  refreshStatRows('defender');
  updateFormatNote();
  updateDexBadge();
  recalculate();
}

function numericValue(id, fallback = 0) {
  const value = Number(document.querySelector(`#${id}`).value);
  return Number.isFinite(value) ? value : fallback;
}

function pokemonOptions(side) {
  const ivs = Object.fromEntries(STATS.map(([stat]) => [stat, numericValue(`${side}-iv-${stat}`, 31)]));
  const evs = Object.fromEntries(STATS.map(([stat]) => [stat, numericValue(`${side}-ev-${stat}`)]));
  for (const stat of Object.keys(ivs)) ivs[stat] = Math.max(0, Math.min(31, ivs[stat]));
  for (const stat of Object.keys(evs)) evs[stat] = Math.max(0, Math.min(252, evs[stat]));
  const ability = document.querySelector(`#${side}-ability`).value;
  const item = document.querySelector(`#${side}-item`).value;
  const teraType = document.querySelector(`#${side}-terastallized`).checked
    ? document.querySelector(`#${side}-tera-type`).value || undefined
    : undefined;
  const boosts = Object.fromEntries(STATS.map(([stat]) => [
    stat,
    stat === 'hp' ? 0 : Math.max(-6, Math.min(6, numericValue(`${side}-stage-${stat}`, 0))),
  ]));
  return {
    level: Math.max(1, Math.min(100, numericValue(`${side}-level`, 100))),
    nature: document.querySelector(`#${side}-nature`).value || 'Serious',
    gender: document.querySelector(`#${side}-gender`).value || undefined,
    status: document.querySelector(`#${side}-status`).value || '',
    curHP: Math.max(1, numericValue(`${side}-curhp`, 1)),
    ivs,
    evs,
    boosts,
    ability: ability || undefined,
    item: item || undefined,
    teraType,
    overrides: {
      baseStats: Object.fromEntries(STATS.map(([stat]) => [stat, Math.max(1, Math.min(255, numericValue(`${side}-base-${stat}`, 1)))])),
      types: [
        document.querySelector(`#${side}-type-1`).value,
        document.querySelector(`#${side}-type-2`).value,
      ].filter((type, index, types) => type && types.indexOf(type) === index),
    },
  };
}

function sideOptions(side) {
  const options = { spikes: Number(document.querySelector(`#${side}-condition-spikes`)?.value ?? 0) };
  for (const [key] of CONDITIONS) {
    const enabled = !!document.querySelector(`#${side}-condition-${key}`)?.checked;
    options[key] = key === 'isSwitching' ? (enabled ? 'out' : undefined) : enabled;
  }
  return options;
}

function moveOptions(side, slot, pokemon) {
  const name = document.querySelector(`#${side}-move-${slot}`).value;
  if (!name) return undefined;
  const powerText = document.querySelector(`#${side}-power-${slot}`).value;
  const type = document.querySelector(`#${side}-move-type-${slot}`).value;
  const category = document.querySelector(`#${side}-category-${slot}`).value;
  const overrides = {};
  const data = moveData(name);
  if (powerText !== '' && Number(powerText) !== (Number(data?.basePower) || 0)) overrides.basePower = Math.max(0, Number(powerText));
  if (type && type !== data?.type) overrides.type = type;
  if (category && category !== data?.category) overrides.category = category;
  return {
    name,
    options: {
      ability: pokemon.ability,
      item: pokemon.item,
      isCrit: document.querySelector(`#${side}-crit-${slot}`).checked,
      useZ: document.querySelector(`#${side}-z-${slot}`).checked,
      ...(Object.keys(overrides).length ? { overrides } : {}),
    },
  };
}

function makeField(attackerSide, defenderSide) {
  return new Field({
    gameType: document.querySelector('.segmented-button[data-game-type].is-active')?.dataset.gameType || 'Singles',
    weather: document.querySelector('#weather-select').value || undefined,
    terrain: document.querySelector('#terrain-select').value || undefined,
    isMagicRoom: document.querySelector('#magic-room-check').checked,
    isWonderRoom: document.querySelector('#wonder-room-check').checked,
    isGravity: document.querySelector('#gravity-check').checked,
    attackerSide,
    defenderSide,
  });
}

function possibleDamageAmounts(damage) {
  if (typeof damage === 'number') return [damage];
  if (!Array.isArray(damage) || !damage.length) return [];
  if (typeof damage[0] === 'number') return [...new Set(damage)].sort((a, b) => a - b);

  let totals = [0];
  for (const hit of damage) {
    const rolls = possibleDamageAmounts(hit);
    const next = new Set();
    for (const total of totals) {
      for (const roll of rolls) next.add(total + roll);
    }
    totals = [...next];
  }
  return totals.sort((a, b) => a - b);
}

function applyAbilityEnvironment(field, firstPokemon, secondPokemon) {
  for (const pokemon of [firstPokemon, secondPokemon]) {
    const effect = CUSTOM_ENVIRONMENT_ABILITIES[normalizeId(pokemon.ability)];
    if (!effect) continue;
    if (!field.weather && effect.weather) field.weather = effect.weather;
    if (!field.terrain && effect.terrain) field.terrain = effect.terrain;
  }
  return field;
}

function scaleRawStat(pokemon, stat, multiplier, addition = 0) {
  if (!stat || !Number.isFinite(pokemon.rawStats[stat])) return;
  const next = Math.max(1, Math.floor((pokemon.rawStats[stat] + addition) * multiplier));
  pokemon.rawStats[stat] = next;
  pokemon.stats[stat] = next;
}

function changeBoostStage(pokemon, stat, change) {
  pokemon.boosts[stat] = Math.max(-6, Math.min(6, (pokemon.boosts[stat] ?? 0) + change));
}

function statAfterStages(pokemon, stat) {
  const raw = pokemon.rawStats[stat];
  const stage = Math.max(-6, Math.min(6, pokemon.boosts[stat] ?? 0));
  return Math.floor(raw * (stage >= 0 ? (2 + stage) / 2 : 2 / (2 - stage)));
}

function boostedStatForAbility(pokemon) {
  return ['atk', 'def', 'spa', 'spd', 'spe'].reduce((best, stat) =>
    pokemon.rawStats[stat] > pokemon.rawStats[best] ? stat : best, 'atk');
}

function targetTypesForDamage(pokemon) {
  return pokemon.teraType ? [pokemon.teraType] : pokemon.types;
}

function isSuperEffective(generation, moveType, defender) {
  const type = generation.types.get(moveType);
  if (!type) return false;
  const multiplier = targetTypesForDamage(defender).reduce((total, targetType) =>
    total * (type.effectiveness?.[targetType] ?? 1), 1);
  return multiplier > 1;
}

function scaleDamageRolls(damage, multiplier) {
  if (typeof damage === 'number') return Math.max(0, Math.floor(damage * multiplier));
  if (!Array.isArray(damage)) return damage;
  return damage.map((entry) => scaleDamageRolls(entry, multiplier));
}

function calculateWithCustomAbilities(attackerInput, defenderInput, moveInput, fieldInput) {
  const attacker = attackerInput.clone();
  const defender = defenderInput.clone();
  const move = moveInput.clone();
  const field = fieldInput.clone();
  const attackerAbility = normalizeId(attacker.ability);
  const defenderAbility = normalizeId(defender.ability);
  const originalDefenderTeraType = defender.teraType;
  const originalDefenderTypes = [...defender.types];
  let temporaryDefenderTypeChange = false;
  let attackerEffectApplied = false;
  let defenderEffectApplied = false;
  let basePowerMultiplier = 1;
  let attackMultiplier = 1;
  let attackAddition = 0;
  let incomingMultiplier = 1;
  const moveId = normalizeId(move.name);
  const damagingMove = move.category !== 'Status';
  const excludedTypeChangeMoves = new Set([
    'judgment', 'multiattack', 'naturalgift', 'revelationdance', 'technoblast', 'terrainpulse', 'weatherball',
  ]);

  // These abilities set weather or terrain when the Pokémon enters. The explicit
  // field controls win when the user has chosen a condition manually.
  if (damagingMove && move.type === 'Normal' && !excludedTypeChangeMoves.has(moveId)) {
    const convertedType = CUSTOM_TYPE_CONVERTERS[attackerAbility];
    if (convertedType) {
      move.type = convertedType;
      basePowerMultiplier *= 1.2;
      attackerEffectApplied = true;
    }
  }

  // DNA Tracing copies the target's typing before its move. Synchronoise also
  // receives the ability's neutral-effectiveness override in the server data.
  if (damagingMove && attackerAbility === 'dnatracing') {
    attacker.types = [...defender.types];
    attackerEffectApplied = true;
    if (moveId === 'synchronoise') {
      defender.types = ['Normal'];
      defender.teraType = undefined;
      temporaryDefenderTypeChange = true;
    }
  }

  if (damagingMove) {
    // Entry abilities that alter stat stages or typing change the base state
    // used for every selected move, so reproduce them on each isolated calc.
    if (attackerAbility === 'cursedhusk') {
      for (const [stat, change] of Object.entries({ def: 1, spd: 1, atk: -1, spa: -1, spe: -1 })) changeBoostStage(attacker, stat, change);
      attackerEffectApplied = true;
    }
    if (defenderAbility === 'cursedhusk') {
      for (const [stat, change] of Object.entries({ def: 1, spd: 1, atk: -1, spa: -1, spe: -1 })) changeBoostStage(defender, stat, change);
      defenderEffectApplied = true;
    }
    if (attackerAbility === 'terrify') {
      changeBoostStage(defender, 'spa', -1);
      attackerEffectApplied = true;
    }
    if (defenderAbility === 'terrify') {
      changeBoostStage(attacker, 'spa', -1);
      defenderEffectApplied = true;
    }
    if (attackerAbility === 'petrifyinggaze') {
      changeBoostStage(defender, 'spe', -1);
      attackerEffectApplied = true;
    }
    if (defenderAbility === 'petrifyinggaze') {
      changeBoostStage(attacker, 'spe', -1);
      defenderEffectApplied = true;
    }

    for (const [holder, opposing, abilityId] of [
      [attacker, defender, attackerAbility], [defender, attacker, defenderAbility],
    ]) {
      if (abilityId === 'fishsenses' && !holder.types.includes('Water') && holder.types.length < 2) {
        holder.types = [...holder.types, 'Water'];
        if (holder === attacker) attackerEffectApplied = true;
        else defenderEffectApplied = true;
      }
      if (abilityId === 'fairytale' && !holder.types.includes('Fairy') && holder.types.length < 2) {
        holder.types = [...holder.types, 'Fairy'];
        if (holder === attacker) attackerEffectApplied = true;
        else defenderEffectApplied = true;
      }
      if (abilityId === 'maliciousprank' && !opposing.types.includes('Ghost') && opposing.types.length < 2) {
        opposing.types = [...opposing.types, 'Ghost'];
        if (holder === attacker) attackerEffectApplied = true;
        else defenderEffectApplied = true;
      }
    }

    // Weather Absorber clears the active weather on entry and gets its
    // corresponding +2 stat stage. This happens before weather-based effects.
    for (const [pokemon, abilityId] of [[attacker, attackerAbility], [defender, defenderAbility]]) {
      if (abilityId !== 'weatherabsorber' || !field.weather) continue;
      const absorbedWeather = field.weather;
      const stat = ['Rain', 'Heavy Rain'].includes(absorbedWeather) ? 'spa'
        : ['Sun', 'Harsh Sunshine'].includes(absorbedWeather) ? 'atk'
          : absorbedWeather === 'Sand' ? 'def'
            : ['Hail', 'Snow'].includes(absorbedWeather) ? 'spd' : undefined;
      if (stat) changeBoostStage(pokemon, stat, 2);
      field.weather = undefined;
      if (pokemon === attacker) attackerEffectApplied = true;
      else defenderEffectApplied = true;
    }

    const typeBoost = CUSTOM_TYPE_STAT_BOOSTS[attackerAbility];
    const attackStat = move.named('Body Press') ? 'def' : move.category === 'Special' ? 'spa' : 'atk';

    if (typeBoost === move.type && attackerAbility !== 'firemane') attackMultiplier *= 1.5;
    // Arcane Might modifies SpA as a stat, so apply it before the engine's stage and damage math.
    if (attackerAbility === 'arcanemight' && attackStat === 'spa') attackMultiplier *= 2;
    if (attackerAbility === 'gigacannon' && move.category === 'Special') attackMultiplier *= 1.5;
    if (attackerAbility === 'ancienttrungnology' && move.category === 'Special') attackMultiplier *= 3;
    if (attackerAbility === 'adaptivemastery' && !attacker.hasType(move.type)) attackMultiplier *= 1.5;
    if (attackerAbility === 'sleepingdisaster' && attacker.status === 'slp') attackMultiplier *= 2;
    if (attackerAbility === 'vulcanarmor' && attacker.status === 'brn' && move.category === 'Physical') attackMultiplier *= 2;
    if (attackerAbility === 'elementalking' && ['Ground', 'Water', 'Fire'].includes(move.type)) attackMultiplier *= 1.5;
    if (attackerAbility === 'superconductor' && move.type === 'Electric' && defender.status === 'par') attackMultiplier *= 1.3;
    if (attackerAbility === 'fallingflowers' && move.type === 'Grass') attackMultiplier *= 1.5;
    if (attackerAbility === 'bloodlust') attackMultiplier *= defender.curHP() >= defender.maxHP() ? 2 : 0.75;
    if (attackerAbility === 'primevalflames' && move.type === 'Fire') {
      attackMultiplier *= defender.hasType('Dragon') ? 2.6 : 1.3;
    }
    if (attackerAbility === 'moltenlava' && move.type === 'Fire' && defender.hasType('Rock')) attackMultiplier *= 4;
    if (attackerAbility === 'moonblessing' && move.type === 'Fairy') attackMultiplier *= 1.5;
    if (attackerAbility === 'teraslayer' && defender.teraType) attackMultiplier *= 2;
    if (attackerAbility === 'megahunter' && (
      defender.isDynamaxed || /-(mega|primal)/i.test(defender.name)
    )) attackMultiplier *= 2;
    if (attackerAbility === 'tinkatonsworkshop' && defender.hasType('Steel') && defender.hasType('Flying')) attackMultiplier *= 10;
    if (attackerAbility === 'unyielding') {
      const hpRatio = attacker.curHP() / Math.max(1, attacker.maxHP());
      if (hpRatio <= 0.25) attackMultiplier *= 2;
      else if (hpRatio <= 0.5) attackMultiplier *= 1.5;
      else if (hpRatio <= 0.75) attackMultiplier *= 1.2;
    }
    if (attackerAbility === 'thebestdefense') attackAddition += Math.floor(attacker.rawStats.def / 2);
    if (attackerAbility === 'precision' && move.flags.punch) basePowerMultiplier *= 1.1;
    if (attackerAbility === 'thelobber' && move.flags.bullet) basePowerMultiplier *= 1.5;
    if (attackerAbility === 'laststand' && attacker.curHP() <= attacker.maxHP() / 4 && move.hits <= 2) {
      basePowerMultiplier *= 0.75;
      if (move.hits <= 1) move.hits = 2;
    }
    if (attackerAbility === 'caprice') {
      move.isCrit = true;
      attackerEffectApplied = true;
    }
    if (attackerAbility === 'stancechangetwo' && attacker.species.baseSpecies === 'Runerigus-Hisui') {
      const attackForm = currentGeneration.species.get('Runerigus-Hisui-Attack');
      if (attackForm?.exists) {
        attacker.name = attackForm.name;
        attacker.species = { ...attacker.species, ...attackForm };
        attacker.types = attackForm.types;
        for (const [stat] of STATS) {
          const value = currentGeneration.stats.calc(
            stat, attackForm.baseStats[stat], attacker.ivs[stat], attacker.evs[stat], attacker.level, attacker.nature,
          );
          attacker.rawStats[stat] = value;
          attacker.stats[stat] = value;
        }
        attacker.originalCurHP = Math.min(attacker.originalCurHP, attacker.maxHP());
        attackerEffectApplied = true;
      }
    }

    // These six abilities activate their 30% best-stat boost only in their
    // matching weather or terrain; apply it to either side before the move.
    for (const pokemon of [attacker, defender]) {
      const abilityId = normalizeId(pokemon.ability);
      const condition = CUSTOM_BEST_STAT_ABILITIES[abilityId];
      if (!condition) continue;
      const active = pokemon.item === 'Booster Energy' || (condition.weather
        ? condition.weather.includes(field.weather)
        : condition.terrain.includes(field.terrain));
      if (!active) continue;
      const bestStat = boostedStatForAbility(pokemon);
      scaleRawStat(pokemon, bestStat, bestStat === 'spe' ? 1.5 : 1.3);
      if (pokemon === attacker) attackerEffectApplied = true;
      else defenderEffectApplied = true;
    }

    if (attackerAbility === 'flashattack' && field.gameType === 'Singles' && move.priority === 0) {
      let attackerSpeed = statAfterStages(attacker, 'spe');
      let defenderSpeed = statAfterStages(defender, 'spe');
      if (attackerAbility !== 'bootsofruin' && defenderAbility === 'bootsofruin') attackerSpeed *= 0.5;
      if (defenderAbility !== 'bootsofruin' && attackerAbility === 'bootsofruin') defenderSpeed *= 0.5;
      if (attackerSpeed > defenderSpeed) {
        basePowerMultiplier *= 1.3;
        attackerEffectApplied = true;
      }
    }

    if (defenderAbility === 'fallingflowers' && move.type === 'Grass') incomingMultiplier *= 0.5;
    if (defenderAbility === 'aerodynamic' && move.type === 'Flying') incomingMultiplier = 0;
    if (defenderAbility === 'crabshield' && move.target === 'normal') incomingMultiplier *= 0.5;
    if (defenderAbility === 'poseidon' && field.weather === 'Rain') incomingMultiplier *= 0.8;
    if (defenderAbility === 'tamerofdemons') incomingMultiplier *= 1.25;
    if (defenderAbility === 'faeslayer' && move.type === 'Fairy') incomingMultiplier *= 0.5;
    if (defenderAbility === 'pristinelight' && isSuperEffective(currentGeneration, move.type, defender)) incomingMultiplier *= 0.75;

    // Fae Slayer makes Dragon attacks hit a Fairy type for resisted damage
    // instead of being blocked by the Fairy immunity.
    if (attackerAbility === 'faeslayer' && move.type === 'Dragon' && defender.hasType('Fairy')) {
      if (defender.teraType) defender.teraType = 'Steel';
      else defender.types = defender.types.map((type) => type === 'Fairy' ? 'Steel' : type);
      temporaryDefenderTypeChange = true;
      attackerEffectApplied = true;
    }

    if (attackMultiplier !== 1 || attackAddition) {
      scaleRawStat(attacker, attackStat, attackMultiplier, attackAddition);
      attackerEffectApplied = true;
    }
    if (basePowerMultiplier !== 1 && move.bp > 0) {
      move.bp = Math.max(1, Math.floor(move.bp * basePowerMultiplier));
      attackerEffectApplied = true;
    }
  }

  let result;
  let rouletteProcessed = false;
  if (damagingMove && attackerAbility === 'rouletteroll' && move.bp > 0) {
    const outcomes = [];
    let normalResult;
    for (const multiplier of [0.25, 1, 3, 0]) {
      const scenarioMove = move.clone();
      scenarioMove.type = move.type;
      scenarioMove.category = move.category;
      scenarioMove.bp = multiplier === 0 ? 0 : Math.max(1, Math.floor(move.bp * multiplier));
      scenarioMove.hits = move.hits;
      scenarioMove.flags = { ...move.flags };
      scenarioMove.breaksProtect = move.breaksProtect;
      const scenario = calculate(currentGeneration, attacker.clone(), defender.clone(), scenarioMove, field.clone());
      const scenarioDamage = incomingMultiplier === 1
        ? scenario.damage
        : scaleDamageRolls(scenario.damage, incomingMultiplier);
      outcomes.push(...possibleDamageAmounts(scenarioDamage));
      if (multiplier === 1) normalResult = scenario;
    }
    result = normalResult;
    result.damage = [...new Set(outcomes)].sort((a, b) => a - b);
    result.rouletteRoll = true;
    attackerEffectApplied = true;
    defenderEffectApplied ||= incomingMultiplier !== 1;
    rouletteProcessed = true;
  } else {
    result = calculate(currentGeneration, attacker, defender, move, field);
  }
  if (attackerAbility === 'faeslayer' && originalDefenderTeraType && defender.teraType !== originalDefenderTeraType) {
    temporaryDefenderTypeChange = true;
  }
  if (temporaryDefenderTypeChange) {
    defender.types = originalDefenderTypes;
    defender.teraType = originalDefenderTeraType;
    if (originalDefenderTeraType) result.rawDesc.defenderTera = originalDefenderTeraType;
  }
  if (incomingMultiplier !== 1 && !rouletteProcessed) {
    result.damage = scaleDamageRolls(result.damage, incomingMultiplier);
    defenderEffectApplied = true;
  }
  if (defenderAbility === 'springlock' && normalizeId(defender.species.id) === 'bunnelbyspringtrap') {
    const currentHp = defender.curHP();
    result.damage = [...new Set(possibleDamageAmounts(result.damage).map((amount) => amount >= currentHp ? 0 : amount))]
      .sort((a, b) => a - b);
    defenderEffectApplied = true;
  }
  if (attackerEffectApplied) result.rawDesc.attackerAbility = attacker.ability;
  if (defenderEffectApplied) result.rawDesc.defenderAbility = defender.ability;
  return result;
}

function renderSelectedDamageDetails() {
  const panel = document.querySelector('#selected-damage-panel');
  const record = selectedDamageKey ? damageResultsByKey.get(selectedDamageKey) : undefined;
  if (!record) {
    panel.hidden = true;
    return;
  }

  panel.hidden = false;
  document.querySelector('#selected-damage-title').textContent = `${record.attacker.name} ${record.move.name} vs. ${record.defender.name}`;
  document.querySelector('#selected-damage-description').textContent = record.result.fullDesc();
  const amounts = possibleDamageAmounts(record.result.damage);
  const rouletteNote = record.result.rouletteRoll
    ? ' Roulette Roll outcomes: 0.25×, 1×, 3×, or heal the target (25% each).'
    : '';
  document.querySelector('#selected-damage-rolls').textContent = amounts.length
    ? `Possible damage amounts: (${amounts.join(', ')}).${rouletteNote}`
    : `No damage roll is available for this move.${rouletteNote}`;
  document.querySelectorAll('[data-damage-key]').forEach((button) => {
    const selected = button.dataset.damageKey === selectedDamageKey;
    button.classList.toggle('is-selected', selected);
    button.setAttribute('aria-pressed', String(selected));
  });
}

function renderDamageResults(side, attacker, defender, field) {
  const destination = document.querySelector(`[data-results-side="${side}"]`);
  const output = [];
  for (let slot = 1; slot <= MOVE_SLOTS; slot++) {
    const selected = moveOptions(side, slot, attacker);
    if (!selected) {
      output.push('<div class="damage-row damage-row-empty"><span class="damage-move-name">—</span><span class="damage-range-inline">—</span></div>');
      continue;
    }
    try {
      const move = new Move(currentGeneration, selected.name, selected.options);
      const result = calculateWithCustomAbilities(attacker, defender, move, field);
      const key = `${side}:${slot}`;
      damageResultsByKey.set(key, { attacker, defender, move, result });
      const [minDamage, maxDamage] = result.range();
      const maxHp = Math.max(1, defender.maxHP());
      const minPercent = minDamage / maxHp * 100;
      const maxPercent = maxDamage / maxHp * 100;
      output.push(`<button type="button" class="damage-row damage-result-button${selectedDamageKey === key ? ' is-selected' : ''}" data-damage-key="${key}" aria-pressed="${selectedDamageKey === key}">
        <span class="damage-move-name">${escapeHtml(move.name)}</span>
        <span class="damage-range-inline">${minDamage}–${maxDamage} (${minPercent.toFixed(1)}–${maxPercent.toFixed(1)}%)</span>
      </button>`);
    } catch (error) {
      output.push(`<div class="damage-row damage-error"><span class="damage-move-name">${escapeHtml(selected.name)}</span><span>${escapeHtml(error instanceof Error ? error.message : 'Calculation failed.')}</span></div>`);
    }
  }
  destination.innerHTML = output.join('');
}

function recalculate() {
  if (!currentGeneration) return;
  const attackerName = selectedSpeciesName('attacker');
  const defenderName = selectedSpeciesName('defender');
  if (!attackerName || !defenderName) return;
  refreshStatRows('attacker');
  refreshStatRows('defender');
  try {
    damageResultsByKey = new Map();
    const attacker = new Pokemon(currentGeneration, attackerName, pokemonOptions('attacker'));
    const defender = new Pokemon(currentGeneration, defenderName, pokemonOptions('defender'));
    const attackerConditions = sideOptions('attacker');
    const defenderConditions = sideOptions('defender');
    const attackerField = applyAbilityEnvironment(
      makeField(attackerConditions, defenderConditions), attacker, defender,
    );
    const defenderField = makeField(defenderConditions, attackerConditions);
    defenderField.weather = attackerField.weather;
    defenderField.terrain = attackerField.terrain;
    document.querySelector('#attacker-results-title').textContent = attackerName;
    document.querySelector('#defender-results-title').textContent = defenderName;
    renderDamageResults('attacker', attacker, defender, attackerField);
    renderDamageResults('defender', defender, attacker, defenderField);
    if (selectedDamageKey && !damageResultsByKey.has(selectedDamageKey)) selectedDamageKey = null;
    renderSelectedDamageDetails();
    document.querySelector('#result-description').textContent = `Damage ranges show possible damage and percent of the target's maximum HP. ${currentFormat.label} data · Gen ${currentFormat.mechanicsGeneration} mechanics.`;
  } catch (error) {
    renderSelectedDamageDetails();
    document.querySelector('#result-description').textContent = error instanceof Error ? error.message : 'Could not calculate this matchup.';
  }
}

function normalizeId(value) {
  return String(value ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

function parseStatLine(text) {
  const values = {};
  const aliases = { hp: 'hp', atk: 'atk', attack: 'atk', def: 'def', defense: 'def', spa: 'spa', spatk: 'spa', 'sp. atk': 'spa', spd: 'spd', spdef: 'spd', 'sp. def': 'spd', spe: 'spe', speed: 'spe' };
  for (const entry of text.split('/')) {
    const match = entry.trim().match(/^(\d+)\s+(.+)$/);
    if (!match) continue;
    const stat = aliases[match[2].trim().toLowerCase()];
    if (stat) values[stat] = Number(match[1]);
  }
  return values;
}

function parsePasteSet(block) {
  const lines = block.split(/\r?\n/).map((line) => line.replace(/\\\s*$/, '').trim()).filter((line) => line && !line.startsWith('#'));
  if (!lines.length) throw new Error('The paste does not contain a Pokémon set.');
  const header = lines.shift();
  const headerParts = header.split(/\s+@\s+/);
  let speciesText = headerParts[0].trim();
  const item = headerParts.slice(1).join(' @ ').trim();
  let gender = '';
  const genderMatch = speciesText.match(/\s+\(([MFN])\)$/i);
  if (genderMatch) {
    gender = genderMatch[1].toUpperCase();
    speciesText = speciesText.slice(0, genderMatch.index).trim();
  }
  const nicknameMatch = speciesText.match(/\(([^()]+)\)$/);
  const species = nicknameMatch ? nicknameMatch[1].trim() : speciesText;
  const set = { species, item, gender, ability: '', nature: '', teraType: '', level: 100, evs: {}, ivs: {}, moves: [], status: '', curHP: undefined };
  for (const line of lines) {
    let match;
    if ((match = line.match(/^Ability:\s*(.+)$/i))) set.ability = match[1].trim();
    else if ((match = line.match(/^Tera Type:\s*(.+)$/i))) set.teraType = match[1].trim();
    else if ((match = line.match(/^EVs:\s*(.+)$/i))) set.evs = parseStatLine(match[1]);
    else if ((match = line.match(/^IVs:\s*(.+)$/i))) set.ivs = parseStatLine(match[1]);
    else if ((match = line.match(/^Level:\s*(\d+)/i))) set.level = Number(match[1]);
    else if ((match = line.match(/^Nature$/i))) set.nature = 'Serious';
    else if ((match = line.match(/^Nature:\s*(.+)$/i))) set.nature = match[1].trim();
    else if ((match = line.match(/^(.+?)\s+Nature$/i))) set.nature = match[1].trim();
    else if ((match = line.match(/^Status:\s*(.+)$/i))) set.status = match[1].trim().toLowerCase();
    else if ((match = line.match(/^Current HP:\s*(\d+)/i))) set.curHP = Number(match[1]);
    else if ((match = line.match(/^\\?-\s*(.+)$/))) set.moves.push(match[1].trim());
  }
  return set;
}

function setPasteMessage(text, isError = false) {
  const message = document.querySelector('#set-message');
  message.textContent = text;
  message.classList.toggle('error-text', isError);
}

function selectOrAdd(select, value, label = value) {
  if (!value) {
    select.value = '';
    return;
  }
  const existing = [...select.options].find((option) => normalizeId(option.value) === normalizeId(value));
  if (existing) select.value = existing.value;
  else {
    select.add(new Option(label, value));
    select.value = value;
  }
}

function applyPasteSet(side, set) {
  const species = currentSpecies.find((entry) => normalizeId(entry.name) === normalizeId(set.species));
  if (!species) throw new Error(`Pokémon not found in ${currentFormat.label}: ${set.species}`);
  setSpeciesSelection(side, species.name);
  refreshSpeciesSummary(side);
  document.querySelector(`#${side}-level`).value = String(Math.max(1, Math.min(100, set.level || 100)));
  document.querySelector(`#${side}-gender`).value = set.gender;
  document.querySelector(`#${side}-nature`).value = [...document.querySelector(`#${side}-nature`).options].some((o) => normalizeId(o.value) === normalizeId(set.nature)) ? set.nature : 'Serious';
  document.querySelector(`#${side}-status`).value = ({ burn: 'brn', burned: 'brn', paralysis: 'par', paralyzed: 'par', poison: 'psn', poisoned: 'psn', toxic: 'tox', asleep: 'slp', frozen: 'frz', healthy: '' })[set.status] ?? set.status;
  selectOrAdd(document.querySelector(`#${side}-ability`), set.ability);
  selectOrAdd(document.querySelector(`#${side}-item`), set.item);
  selectOrAdd(document.querySelector(`#${side}-tera-type`), set.teraType);
  document.querySelector(`#${side}-terastallized`).checked = !!set.teraType && currentFormat.mechanicsGeneration >= 9;
  for (const [stat] of STATS) {
    document.querySelector(`#${side}-iv-${stat}`).value = String(set.ivs[stat] ?? 31);
    document.querySelector(`#${side}-ev-${stat}`).value = String(set.evs[stat] ?? 0);
  }
  for (let slot = 1; slot <= MOVE_SLOTS; slot++) {
    const move = set.moves[slot - 1] ?? '';
    selectOrAdd(document.querySelector(`#${side}-move-${slot}`), move);
    document.querySelector(`#${side}-power-${slot}`).value = '';
    document.querySelector(`#${side}-move-type-${slot}`).value = '';
    document.querySelector(`#${side}-category-${slot}`).value = '';
    document.querySelector(`#${side}-crit-${slot}`).checked = false;
    document.querySelector(`#${side}-z-${slot}`).checked = false;
    refreshMoveSlot(side, slot);
  }
  refreshStatRows(side, { resetCurrentHp: true });
  if (set.curHP) document.querySelector(`#${side}-curhp`).value = String(set.curHP);
  refreshAbilityNote(side);
}

function pasteSetFor(side) {
  const species = speciesRecord(selectedSpeciesName(side));
  if (!species) return '';
  const gender = document.querySelector(`#${side}-gender`).value;
  const item = document.querySelector(`#${side}-item`).value;
  const headerName = `${species.name}${gender && gender !== 'N' ? ` (${gender})` : ''}${item ? ` @ ${item}` : ''}`;
  const lines = [headerName];
  const ability = document.querySelector(`#${side}-ability`).value;
  if (ability) lines.push(`Ability: ${ability}`);
  const teraType = document.querySelector(`#${side}-tera-type`).value;
  if (teraType) lines.push(`Tera Type: ${teraType}`);
  const level = numericValue(`${side}-level`, 100);
  if (level !== 100) lines.push(`Level: ${level}`);
  const evs = STATS.map(([stat, label]) => {
    const value = numericValue(`${side}-ev-${stat}`);
    return value ? `${value} ${label}` : '';
  }).filter(Boolean);
  if (evs.length) lines.push(`EVs: ${evs.join(' / ')}`);
  const ivs = STATS.map(([stat, label]) => {
    const value = numericValue(`${side}-iv-${stat}`, 31);
    return value !== 31 ? `${value} ${label}` : '';
  }).filter(Boolean);
  if (ivs.length) lines.push(`IVs: ${ivs.join(' / ')}`);
  lines.push(`${document.querySelector(`#${side}-nature`).value || 'Serious'} Nature`);
  for (let slot = 1; slot <= MOVE_SLOTS; slot++) {
    const move = document.querySelector(`#${side}-move-${slot}`).value;
    if (move) lines.push(`- ${move}`);
  }
  return lines.join('\n');
}

function importPasteSets() {
  try {
    const blocks = document.querySelector('#set-paste').value.trim().split(/\r?\n\s*\r?\n/).filter(Boolean);
    if (!blocks.length) throw new Error('Paste one or two Pokémon sets first.');
    applyPasteSet('attacker', parsePasteSet(blocks[0]));
    if (blocks[1]) applyPasteSet('defender', parsePasteSet(blocks[1]));
    recalculate();
    setPasteMessage(blocks[1] ? 'Imported both sets from the paste.' : 'Imported your set. The opponent set was left as-is.');
  } catch (error) {
    setPasteMessage(error instanceof Error ? error.message : 'Could not import that paste.', true);
  }
}

function exportPasteSets(which = 'both') {
  const paste = which === 'attacker' ? pasteSetFor('attacker') : which === 'defender' ? pasteSetFor('defender') : [pasteSetFor('attacker'), pasteSetFor('defender')].filter(Boolean).join('\n\n');
  document.querySelector('#set-paste').value = paste;
  setPasteMessage('Set exported as Showdown / Poképaste text. Battle conditions and current HP are not part of the set format.');
}

async function start() {
  fillStatsTables();
  const formatSelect = document.querySelector('#format-select');
  formatSelect.addEventListener('change', () => {
    currentFormat = FORMAT_DEFS[formatSelect.value] ?? FORMAT_DEFS.gen9NatdexDraft;
    reinitializeFormat({ resetSpecies: true });
  });

  for (const side of ['attacker', 'defender']) {
    setupSpeciesPicker(side);
    document.querySelector(`#${side}-pokemon`).addEventListener('change', () => {
      refreshSpeciesSummary(side);
      recalculate();
    });
    document.querySelector(`#${side}-form`).addEventListener('change', (event) => {
      setSpeciesSelection(side, event.target.value);
      refreshSpeciesSummary(side);
      recalculate();
    });
  }
  for (const side of ['attacker', 'defender']) {
    document.querySelector(`#${side}-ability`).addEventListener('change', () => {
      refreshAbilityNote(side);
      recalculate();
    });
  }
  const updateFromForm = (event) => {
    if (event.target.classList.contains('species-search-input')) return;
    const statMatch = event.target.id.match(/^(attacker|defender)-(?:level|nature|iv-|ev-|base-|stage-|item)/);
    if (statMatch) refreshStatRows(statMatch[1]);
    const hpMatch = event.target.id.match(/^(attacker|defender)-(curhp|hp-percent)$/);
    if (hpMatch && event.target.value !== '') {
      syncHpPercentage(hpMatch[1], hpMatch[2] === 'hp-percent' ? 'percent' : 'hp');
    }
    const typeMatch = event.target.id.match(/^(attacker|defender)-type-[12]$/);
    if (typeMatch) refreshTypeSummary(typeMatch[1]);
    const moveMatch = event.target.id.match(/^(attacker|defender)-move-(\d+)$/);
    if (moveMatch) refreshMoveSlot(moveMatch[1], Number(moveMatch[2]));
    recalculate();
  };
  document.querySelector('#calc-form').addEventListener('input', updateFromForm);
  document.querySelector('#calc-form').addEventListener('change', updateFromForm);
  document.querySelector('#calc-form').addEventListener('submit', (event) => {
    event.preventDefault();
    recalculate();
  });

  document.querySelector('#result-card').addEventListener('click', (event) => {
    const button = event.target.closest('[data-damage-key]');
    if (!button) return;
    selectedDamageKey = button.dataset.damageKey;
    renderSelectedDamageDetails();
  });
  document.querySelector('#close-selected-damage').addEventListener('click', () => {
    selectedDamageKey = null;
    renderSelectedDamageDetails();
  });

  document.querySelector('#data-toggle').addEventListener('click', () => {
    const panel = document.querySelector('#set-panel');
    panel.open = !panel.open;
    if (panel.open) panel.scrollIntoView({ behavior: 'smooth', block: 'center' });
  });
  document.querySelector('#import-sets').addEventListener('click', importPasteSets);
  document.querySelector('#export-sets').addEventListener('click', () => exportPasteSets('both'));
  document.querySelector('#export-attacker').addEventListener('click', () => exportPasteSets('attacker'));
  document.querySelector('#export-defender').addEventListener('click', () => exportPasteSets('defender'));
  document.querySelectorAll('[data-game-type]').forEach((button) => button.addEventListener('click', () => {
    document.querySelectorAll('[data-game-type]').forEach((entry) => entry.classList.toggle('is-active', entry === button));
    recalculate();
  }));
  document.querySelectorAll('[data-level]').forEach((button) => button.addEventListener('click', () => {
    const level = button.dataset.level;
    for (const side of ['attacker', 'defender']) {
      document.querySelector(`#${side}-level`).value = level;
      refreshStatRows(side);
    }
    document.querySelectorAll('[data-level]').forEach((entry) => entry.classList.toggle('is-active', entry === button));
    recalculate();
  }));
  try {
    const response = await fetch(`${import.meta.env.BASE_URL}data/server-data.json`);
    if (response.ok) bundledSnapshot = await response.json();
  } catch {
    // The empty snapshot is a safe fallback for the local development server.
  }
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) customSnapshot = parseJson(saved);
  } catch {
    customSnapshot = { mods: {} };
  }
  currentFormat = FORMAT_DEFS[formatSelect.value] ?? FORMAT_DEFS.gen9NatdexDraft;
  document.querySelector('#format-id-note').textContent = 'Loading format data…';
  try {
    reinitializeFormat({ resetSpecies: true });
  } catch (error) {
    document.querySelector('#format-id-note').textContent = 'Could not load the selected Showdown data';
    document.querySelector('#result-description').textContent = error instanceof Error ? error.message : 'Data loading failed.';
  }
}

start();
