# Confluence — Capital Region Strategy

A turn-based grand strategy web game blending **Risk** (territory control, region bonuses, dice combat, troop redeployment) with **Civilization** (historical eras, 3-resource economy, territory improvements, Regional Wonders, technology tree, asymmetric factions, and multiple victory paths), set across the **11-county Capital District of New York**.

---

## Features

- **11-County Capital District Map (35 Territories / 7 Regions)**
  - Covers Albany, Rensselaer, Schenectady, Saratoga, Warren, Washington, Fulton, Montgomery, Schoharie, Greene, and Columbia counties.
  - Custom Hudson-River-split clipped Voronoi SVG cartography with organic interior borders, Lake George, Great Sacandaga Lake, Saratoga Lake, Mohawk River / Erie Canal, I-87 Northway / I-90 Thruway overlays, and historic Hudson & Mohawk bridge crossings.
  - Procedural parchment texture, custom miniature terrain/skyline art, beveled enamel troop medallions, miniature building icons, and interactive pan & zoom.
- **6 Playable Capital Region Factions**
  - **Patroons of Albany** *(Albany)* — Gold treasury & trade income bonuses.
  - **Collar City Foundry** *(Troy)* — Industry output & discounted construction.
  - **Electric Valley Guild** *(Schenectady)* — Science output & early research head start.
  - **Saratoga Thoroughbreds** *(Saratoga Springs)* — Major Hub reinforcements & corridor attack bonus.
  - **Adirondack Rangers** *(Glens Falls)* — Highland defense specialist & fortified capital.
  - **Hudson River Artisans** *(Hudson)* — River Port commerce & amplified Civic/Event card yields.
- **3 Historical Eras & 12-Node Tech Tree**
  - Progress from **Era I: Fort Orange & Colonial Crossroads** through **Era II: Erie Canal & Collar City Industry** to **Era III: Empire State Plaza & Tech Valley**.
- **Buildings, Regional Wonders & Civic Cards**
  - Construct Palisade Forts, Bastion Arsenals, Trading Posts, Erie Canal Warehouses, Tech Valley Campuses, Militia Barracks, Armory Foundries, Civic Landmarks, and 4 unique Regional Wonders (*Fort Orange Exchange*, *Erie Canal Grand Locks*, *Empire State Plaza*, *Fab 8 Nanotech Center*).
  - Draw and play 10 Capital Region Civic/Event cards (e.g., *Stewart's Coffee Run*, *Nor'easter Squall*, *Erie Canal Toll Rebate*, *Saratoga Track Jackpot*).
- **Risk Dice Combat + Transparent Civ Modifiers**
  - 3D-styled pipped SVG dice with itemized terrain, fortification, river-crossing, technology, and faction modifiers, supporting single-roll, **Blitz** auto-resolve, and post-capture troop advances.
- **Game Modes & Victory Paths**
  - **Starting Modes**: *Frontier Expansion* (historic hubs + neutral militias) or *Classic Risk Draft* (full 35-territory deal).
  - **Player Modes**: Single-player vs. personality-driven AI (3 difficulty levels, 3 speed settings) and Local Pass-and-Play (Hotseat).
  - **3 Victory Conditions**: *Domination / Elimination*, *Innovation Victory* (Era III capstone + 1-round Capital hold), and *Civic Hegemony* (12 Civic Stars).
  - **Persistence**: Automatic `localStorage` save/resume plus JSON save export & import.

---

## Getting Started

### Prerequisites

- Node.js 20+ and npm

### Installation & Running Locally

```bash
npm install
npm run dev
```

Open the local URL printed by Vite in your browser.

### Scripts

- `npm run dev` — Start the Vite development server
- `npm test` — Run the Vitest automated test suite (`26` tests across map integrity, combat, economy/tech, persistence, and full AI simulations)
- `npm run build` — Run TypeScript type-checking (`tsc -b`) and build the production bundle into `dist/`

---

## Architecture

- `src/types/game.ts` — Serializable TypeScript models and `GameAction` discriminated union
- `src/data/` — Static Capital Region data (`regions.ts`, `territories.ts`, `mapGeometry.ts`, `factions.ts`, `techs.ts`, `buildings.ts`, `cards.ts`)
- `src/engine/` — Pure deterministic game engine (`rng.ts`, `setup.ts`, `economy.ts`, `combat.ts`, `fortify.ts`, `victory.ts`, `reducer.ts`, `ai.ts`)
- `src/storage/persistence.ts` — `localStorage` auto-save and JSON import/export
- `src/components/` — Interactive SVG atlas (`MapCanvas.tsx`), War Room setup (`SetupScreen.tsx`), HUD & panels (`TopHud.tsx`, `BottomBar.tsx`, `TerritoryInspector.tsx`, `CombatPanel.tsx`), and modals/drawers (`TechTreeModal.tsx`, `CardHandDrawer.tsx`, `TurnLogDrawer.tsx`, `HotseatOverlay.tsx`, `VictoryModal.tsx`)
- `src/__tests__/` — Vitest suites verifying cartographic invariants, combat math, economy/tech/victory rules, persistence, and multi-AI full-game simulations

---

## License

This project is licensed under the **GNU General Public License v3.0** — see [LICENSE](./LICENSE) for the full license text.
