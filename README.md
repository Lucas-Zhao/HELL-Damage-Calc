# HELLcalc

A static, GitHub Pages friendly damage calculator for the league's Gen 9 NatDex Draft and Gen 8 BDSP Draft formats. Damage rolls come from `@smogon/calc`; the data adapter uses `@pkmn/data` and `@pkmn/dex` with a snapshot of the league's Showdown server data.

## Run locally

```sh
npm install
npm run dev
```

Open the local URL Vite prints. To produce the static site locally, run `npm run build`; the deploy workflow publishes the generated `dist/` folder when changes reach `main`.

## League formats and data

The app is static and does not call the Showdown server at runtime. Its checked-in snapshot, `public/data/server-data.json`, is bundled into the Pages build.

The data sync reads the exact server formats from `config/formats.ts`:

- `[Gen 9] NatDex Draft` (`gen9natdexdraft`), which uses Gen 9 mechanics and NatDex availability.
- `[Gen 8 BDSP] Draft` (`gen8bdspdraft`), which uses the server's BDSP Dex with Gen 9 damage mechanics, including Terastallization.

The snapshot follows each format's Showdown data inheritance. Gen 9 NatDex loads the server's root `data/` tables. Gen 8 BDSP loads root data first, then overlays `data/mods/gen8/` and `data/mods/gen8bdsp/`, in that order. The layers include the Pokédex, moves, abilities, items, format data, and type chart; root nature data and format IDs/rules are included too. This keeps both Dexes aligned with the server instead of substituting the installed package's vanilla tables.

Server custom species/forms and negative-number custom moves, abilities, and items are loaded from the matching data tables. Custom entries shared by the formats are available in Gen 9; a Gen 9 entry keeps its Gen 9 definition when both mods define the same ID. Both formats use Gen 9 damage rules, while BDSP retains its server-specific species and move data. The Dex adapter translates Showdown's `Pokedex` and `TypeChart` tables into its `Species` and `Types` tables before loading them.

When the server data changes, update your server checkout and run:

```sh
npm run sync:data -- ../pokemon-showdown
```

Commit the updated `public/data/server-data.json` to publish it. The source repository URLs and server commit SHA are recorded in the snapshot. The client repository's index builder points at the adjacent server checkout; this calculator uses the same server Dex as its data source and has its own damage-calculator interface.

Each Pokémon set has level, form, gender, status, tera type, type overrides, nature, ability, item, current HP, editable base stats, IVs, EVs, and calculated final stats. New Pokémon start with 0 EVs and their first listed ability; nature choices show their stat boosts and drops, and ability selectors let players choose from the whole active Dex. Four move slots per side fill move power, type, and category from the Dex, with optional overrides, critical-hit, and Z-Move controls. Select a damage row to see its full calculation and possible damage amounts. Field controls include singles/doubles, level presets, weather, terrain, rooms, Gravity, hazards, screens, and other battle-side conditions.

The **Import / export Showdown sets** panel uses Poképaste-style text, including species, item, ability, tera type, EVs, IVs, nature, level, gender, and moves. Paste up to two sets to load both sides. Battle conditions and current HP are not part of standard Poképaste sets. **Advanced · import custom Showdown Dex data** remains available for loading a full snapshot or one `ModData` object; browser imports stay local until exported and committed. The page does not run arbitrary JavaScript from server battle scripts, so custom ability or move effects need matching support in the calculator engine. Move learnset legality is not checked.

## GitHub Pages

The workflow deploys `main` to GitHub Pages. In the repository's **Settings → Pages**, select **GitHub Actions** as the source once. The Vite build automatically uses the repository path for project Pages.

## License notes

The calculator engine and data packages retain their own licenses. This project currently imports package APIs rather than copying the upstream calculator UI. Check those package licenses and the Pokémon Showdown repository licenses before redistributing any server or client source data.
