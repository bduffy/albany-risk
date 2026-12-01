import React, { useEffect, useMemo, useState } from 'react';
import {
  MapPin,
  Shield,
  Crown,
  Coins,
  FlaskConical,
  Hammer,
  Users,
  Plus,
  Building2,
  Swords,
  ArrowRightLeft,
  Waves,
  Star,
  Sparkles,
  Lock,
  Landmark,
  Castle,
  Compass,
} from 'lucide-react';
import { BUILDING_LIST, BUILDINGS } from '../data/buildings';
import { FACTIONS } from '../data/factions';
import { REGIONS } from '../data/regions';
import { TERRITORIES } from '../data/territories';
import {
  canBuildInTerritory,
  getLevyTroopCost,
  getMaxBuildingSlots,
} from '../engine/economy';
import { getReachableFortifyTargets } from '../engine/fortify';
import {
  BuildingId,
  GameState,
  TerrainType,
  TerritoryId,
} from '../types/game';
import CombatPanel from './CombatPanel';
import { FactionCrest } from './FactionCrest';
import { TerrainBanner } from './TerrainBanner';

export interface TerritoryInspectorProps {
  state: GameState;
  selectedTerritoryId: TerritoryId | null;
  targetTerritoryId: TerritoryId | null;
  isInteractive: boolean;
  onSelectTerritory: (id: TerritoryId) => void;
  onSelectTarget: (id: TerritoryId | null) => void;
  onDeploy: (territoryId: TerritoryId, count: number) => void;
  onLevy: (territoryId: TerritoryId) => void;
  onBuild: (territoryId: TerritoryId, buildingId: BuildingId) => void;
  onAttackOnce: (fromId: TerritoryId, toId: TerritoryId) => void;
  onBlitz: (fromId: TerritoryId, toId: TerritoryId, minRemaining?: number) => void;
  onAdvanceTroops: (count: number) => void;
  onClearCombat: () => void;
  onFortify: (fromId: TerritoryId, toId: TerritoryId, count: number) => void;
}

const TERRAIN_META: Record<
  TerrainType,
  { label: string; bonus: string; badgeClass: string }
> = {
  urban_hub: {
    label: 'Urban Hub',
    bonus: 'Major Hub (+1 building slot, rail/logistics network)',
    badgeClass: 'border-amber-500/40 bg-amber-500/15 text-amber-200',
  },
  river_port: {
    label: 'River Port',
    bonus: 'Hudson Artisans gain +2 Gold/turn here',
    badgeClass: 'border-sky-500/40 bg-sky-500/15 text-sky-200',
  },
  canal_corridor: {
    label: 'Canal Corridor',
    bonus: 'Non-highland corridor (+1 Atk for Saratoga Thoroughbreds)',
    badgeClass: 'border-teal-500/40 bg-teal-500/15 text-teal-200',
  },
  farmland: {
    label: 'Valley Farmland',
    bonus: 'Open valley approach',
    badgeClass: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200',
  },
  highland: {
    label: 'Highland',
    bonus: '+1 Defender top-die bonus (+2 for Adirondack Rangers)',
    badgeClass: 'border-indigo-500/40 bg-indigo-500/15 text-indigo-200',
  },
};

function getBuildingIcon(bId: BuildingId, isWonder: boolean): React.ReactNode {
  if (isWonder) {
    return <Sparkles className="h-4 w-4 text-amber-300" />;
  }
  switch (bId) {
    case 'palisade':
    case 'bastion':
      return <Castle className="h-4 w-4 text-sky-300" />;
    case 'trading_post':
      return <Coins className="h-4 w-4 text-amber-300" />;
    case 'canal_warehouse':
      return <Waves className="h-4 w-4 text-teal-300" />;
    case 'tech_campus':
      return <FlaskConical className="h-4 w-4 text-cyan-300" />;
    case 'barracks':
    case 'armory_foundry':
      return <Swords className="h-4 w-4 text-rose-300" />;
    case 'civic_landmark':
      return <Landmark className="h-4 w-4 text-emerald-300" />;
    default:
      return <Building2 className="h-4 w-4 text-slate-300" />;
  }
}

export const TerritoryInspector: React.FC<TerritoryInspectorProps> = ({
  state,
  selectedTerritoryId,
  targetTerritoryId,
  isInteractive,
  onSelectTarget,
  onDeploy,
  onLevy,
  onBuild,
  onAttackOnce,
  onBlitz,
  onAdvanceTroops,
  onClearCombat,
  onFortify,
}) => {
  const activePlayer = state.players[state.currentPlayerIndex];
  const effectiveTerritoryId =
    state.pendingAdvance?.fromId ?? selectedTerritoryId;

  const [fortifyCount, setFortifyCount] = useState<number>(1);
  const [showBuildMenu, setShowBuildMenu] = useState<boolean>(true);

  const tDef = effectiveTerritoryId ? TERRITORIES[effectiveTerritoryId] : null;
  const tState = effectiveTerritoryId ? state.territories[effectiveTerritoryId] : null;

  useEffect(() => {
    if (tState) {
      setFortifyCount(Math.max(1, tState.troops - 1));
    }
  }, [effectiveTerritoryId, targetTerritoryId, tState?.troops]);

  const reachableFortifyTargets = useMemo(() => {
    if (
      !effectiveTerritoryId ||
      !activePlayer ||
      state.phase !== 'fortify' ||
      state.territories[effectiveTerritoryId].ownerId !== activePlayer.id
    ) {
      return [];
    }
    return getReachableFortifyTargets(state, activePlayer.id, effectiveTerritoryId);
  }, [state, activePlayer, effectiveTerritoryId]);

  if (!tDef || !tState || !activePlayer) {
    const phaseHint =
      state.phase === 'deploy'
        ? 'Select any territory you control to deploy reinforcements, levy troops, or construct buildings.'
        : state.phase === 'campaign'
        ? 'Select an owned territory with 2+ troops, then pick an enemy or neutral neighbor to attack.'
        : 'Select an owned territory with 2+ troops to fortify troops along connected supply lines.';

    return (
      <aside className="panel-brass flex h-full flex-col justify-between rounded-2xl p-5 shadow-xl">
        <div>
          <div className="flex items-center gap-2.5 text-amber-400">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-amber-500/35 bg-amber-500/10">
              <MapPin className="h-4 w-4 text-amber-300" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-slate-100">
                Territory Inspector
              </h2>
              <p className="text-[11px] uppercase tracking-widest text-amber-300/75">
                Cartographic Survey
              </p>
            </div>
          </div>
          <p className="mt-4 text-sm leading-relaxed text-slate-300">{phaseHint}</p>
        </div>

        <div className="rounded-xl border border-amber-500/20 bg-slate-950/75 p-4 text-xs text-slate-400 space-y-2">
          <div className="font-display text-xs font-bold uppercase tracking-wider text-amber-200">
            Commander Shortcuts
          </div>
          <div>
            <kbd className="rounded border border-slate-700 bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-200">
              Space
            </kbd>{' '}
            /{' '}
            <kbd className="rounded border border-slate-700 bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-200">
              Enter
            </kbd>{' '}
            Advance phase
          </div>
          <div>
            <kbd className="rounded border border-slate-700 bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-200">
              Esc
            </kbd>{' '}
            Clear selection / close modal
          </div>
        </div>
      </aside>
    );
  }

  const owner = tState.ownerId
    ? state.players.find((p) => p.id === tState.ownerId) ?? null
    : null;
  const ownerFaction = owner ? FACTIONS[owner.factionId] : null;
  const isOwnedByActive = tState.ownerId === activePlayer.id;
  const isCapital = owner?.capitalId === tDef.id;
  const region = REGIONS[tDef.regionId];
  const terrainMeta = TERRAIN_META[tDef.terrain];
  const maxSlots = getMaxBuildingSlots(tDef.id);

  // Region progress relative to owner (or active player if neutral)
  const progressPlayerId = owner ? owner.id : activePlayer.id;
  const regionOwnedCount = region.territoryIds.filter(
    (id) => state.territories[id].ownerId === progressPlayerId
  ).length;
  const regionTotalCount = region.territoryIds.length;
  const regionControlled = regionOwnedCount === regionTotalCount;

  // Total yields from base + local buildings
  const localYields = tState.buildings.reduce(
    (acc, bId) => {
      const b = BUILDINGS[bId];
      return {
        gold: acc.gold + b.yields.gold,
        science: acc.science + b.yields.science,
        industry: acc.industry + b.yields.industry,
        troops: acc.troops + b.troopBonus,
        stars: acc.stars + b.civicStars,
      };
    },
    {
      gold: tDef.baseYields.gold,
      science: tDef.baseYields.science,
      industry: tDef.baseYields.industry,
      troops: 0,
      stars: 0,
    }
  );

  const levyCost = getLevyTroopCost(activePlayer);
  const canDeployNow =
    isInteractive &&
    !activePlayer.isAI &&
    state.phase === 'deploy' &&
    isOwnedByActive &&
    state.pendingAdvance === null;

  const attackNeighbors = tDef.neighbors.filter(
    (nid) => state.territories[nid].ownerId !== activePlayer.id
  );

  const isFortifyTargetValid =
    targetTerritoryId !== null && reachableFortifyTargets.includes(targetTerritoryId);

  const emptySlotCount = Math.max(0, maxSlots - tState.buildings.length);

  return (
    <aside className="panel-brass flex h-full flex-col overflow-y-auto rounded-2xl shadow-xl">
      {/* Top Illustrated Terrain Banner with Overlaid Territory Header */}
      <div className="relative shrink-0 overflow-hidden border-b border-amber-500/25">
        <div className="pointer-events-none absolute inset-0">
          <TerrainBanner
            terrain={tDef.terrain}
            isMajorHub={tDef.isMajorHub}
            accentColor={ownerFaction?.color ?? region.color}
            className="h-full w-full opacity-95"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/60 to-slate-950/25" />
        </div>

        {/* Overlay content */}
        <div className="relative z-10 px-4 pt-5 pb-3.5">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-start gap-2.5 min-w-0">
              {ownerFaction ? (
                <FactionCrest
                  factionId={ownerFaction.id}
                  size={40}
                  showFrame
                  className="shrink-0 mt-0.5"
                />
              ) : (
                <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-slate-500/60 bg-slate-900/90 text-slate-300 shadow-md">
                  <Compass className="h-5 w-5" />
                </div>
              )}

              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <h2 className="font-display text-lg font-bold text-slate-50 leading-tight drop-shadow">
                    {tDef.name}
                  </h2>
                  {isCapital && (
                    <span
                      title="Faction Capital"
                      className="inline-flex items-center gap-1 rounded-full border border-amber-400/50 bg-amber-500/25 px-2 py-0.5 text-[10px] font-bold text-amber-200 backdrop-blur-sm"
                    >
                      <Crown className="h-3 w-3" />
                      Capital
                    </span>
                  )}
                </div>
                <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-300">
                  <span className="capitalize font-medium">{tDef.county} County</span>
                  <span>•</span>
                  <span>{tDef.hudsonSide === 'west' ? 'West Bank' : 'East Bank'}</span>
                  {tDef.isMajorHub && (
                    <>
                      <span>•</span>
                      <span className="font-semibold text-amber-300">Major Hub</span>
                    </>
                  )}
                </div>
              </div>
            </div>

            <div className="flex flex-col items-end shrink-0">
              <span className="inline-flex items-center gap-1 rounded-lg border border-amber-500/40 bg-slate-950/90 px-2.5 py-1 text-sm font-bold text-slate-100 tabular-nums shadow-md">
                <Users className="h-3.5 w-3.5 text-amber-400" />
                {tState.troops}
              </span>
              {tState.shieldBonus > 0 && (
                <span className="mt-1 inline-flex items-center gap-1 rounded border border-sky-400/40 bg-sky-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-sky-200 backdrop-blur-sm">
                  <Shield className="h-2.5 w-2.5" />+{tState.shieldBonus} Def
                </span>
              )}
            </div>
          </div>

          {/* Owner & Region Progress Pips */}
          <div className="mt-3 flex items-center justify-between gap-2 rounded-lg border border-slate-700/70 bg-slate-950/85 px-3 py-1.5 text-xs backdrop-blur-sm">
            {owner && ownerFaction ? (
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full ring-1 ring-white/30"
                  style={{ backgroundColor: ownerFaction.color }}
                />
                <span className="truncate font-semibold text-slate-100">{owner.name}</span>
                <span className="truncate text-[11px] text-slate-400">
                  ({ownerFaction.name})
                </span>
              </div>
            ) : (
              <div className="flex items-center gap-2 text-slate-300">
                <span className="h-2.5 w-2.5 rounded-full bg-slate-500" />
                <span className="font-medium">Neutral Frontier Garrison</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Metadata & Yields */}
      <div className="border-b border-slate-800/90 bg-slate-950/45 px-4 py-3 space-y-3">
        {/* Region Progress with Pips */}
        <div className="rounded-lg border border-slate-800/90 bg-slate-900/70 px-3 py-2">
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <div className="flex items-center gap-1.5 font-semibold text-slate-200 min-w-0">
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-sm"
                style={{ backgroundColor: region.color }}
              />
              <span className="truncate">{region.name}</span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <div className="flex items-center gap-1" aria-hidden="true">
                {region.territoryIds.map((tid) => {
                  const owned = state.territories[tid].ownerId === progressPlayerId;
                  return (
                    <span
                      key={tid}
                      className={`h-2 w-2 rounded-full border transition ${
                        owned
                          ? 'border-amber-200/80 shadow-[0_0_6px_rgba(251,191,36,0.65)]'
                          : 'border-slate-600 bg-slate-800'
                      }`}
                      style={
                        owned
                          ? { backgroundColor: regionControlled ? '#34d399' : region.color }
                          : undefined
                      }
                    />
                  );
                })}
              </div>
              <span
                className={`font-bold tabular-nums ${
                  regionControlled ? 'text-emerald-300' : 'text-slate-200'
                }`}
              >
                {regionOwnedCount}/{regionTotalCount}
              </span>
            </div>
          </div>
          <div className="mt-1 flex items-center justify-between text-[10px] text-slate-400">
            <span>
              Region bonus: +{region.troopBonus} Troops
              {region.goldBonus > 0 ? `, +${region.goldBonus} Gold` : ''}
              {region.scienceBonus > 0 ? `, +${region.scienceBonus} Sci` : ''}
              {region.industryBonus > 0 ? `, +${region.industryBonus} Ind` : ''}
            </span>
            {regionControlled && (
              <span className="font-semibold text-emerald-400">Active</span>
            )}
          </div>
        </div>

        {/* Terrain + Description */}
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold ${terrainMeta.badgeClass}`}
            >
              {terrainMeta.label}
            </span>
            <span className="text-[11px] text-slate-400">{terrainMeta.bonus}</span>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-400">{tDef.description}</p>
        </div>

        {/* Tactile Brass Yield Tiles */}
        <div className="grid grid-cols-3 gap-2 text-center text-xs tabular-nums">
          <div className="panel-brass rounded-lg px-2 py-2">
            <div className="flex items-center justify-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-amber-300">
              <Coins className="h-3 w-3" />
              Gold
            </div>
            <div className="mt-0.5 font-display text-sm font-bold text-slate-100">
              +{localYields.gold}
            </div>
          </div>
          <div className="panel-brass rounded-lg px-2 py-2">
            <div className="flex items-center justify-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-cyan-300">
              <FlaskConical className="h-3 w-3" />
              Science
            </div>
            <div className="mt-0.5 font-display text-sm font-bold text-slate-100">
              +{localYields.science}
            </div>
          </div>
          <div className="panel-brass rounded-lg px-2 py-2">
            <div className="flex items-center justify-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-orange-300">
              <Hammer className="h-3 w-3" />
              Industry
            </div>
            <div className="mt-0.5 font-display text-sm font-bold text-slate-100">
              +{localYields.industry}
            </div>
          </div>
        </div>
      </div>

      {/* Body: Phase Actions + Buildings */}
      <div className="flex-1 p-4 space-y-4">
        {/* CAMPAIGN PHASE: Combat Panel */}
        {state.phase === 'campaign' &&
          (state.pendingAdvance || (isOwnedByActive && tState.troops >= 2)) && (
            <div className="space-y-3">
              {!state.pendingAdvance && (
                <div>
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="flex items-center gap-1.5 font-semibold text-rose-300">
                      <Swords className="h-3.5 w-3.5" />
                      Attackable Neighbors
                    </span>
                    <span className="text-[11px] text-slate-400">
                      {attackNeighbors.length} target{attackNeighbors.length === 1 ? '' : 's'}
                    </span>
                  </div>
                  {attackNeighbors.length === 0 ? (
                    <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-2.5 text-xs text-slate-400">
                      All neighboring territories belong to you.
                    </div>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {attackNeighbors.map((nid) => {
                        const nDef = TERRITORIES[nid];
                        const nState = state.territories[nid];
                        const isRiver = tDef.riverCrossings.includes(nid);
                        const selected = targetTerritoryId === nid;

                        return (
                          <button
                            key={nid}
                            type="button"
                            onClick={() => onSelectTarget(selected ? null : nid)}
                            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition cursor-pointer ${
                              selected
                                ? 'border-rose-400 bg-rose-500/25 text-rose-100 shadow-sm'
                                : 'border-slate-700 bg-slate-950/75 text-slate-200 hover:border-rose-500/50'
                            }`}
                          >
                            {isRiver && <Waves className="h-3 w-3 text-sky-400" />}
                            <span>{nDef.shortName}</span>
                            <span className="rounded bg-slate-800 px-1 text-[10px] tabular-nums text-slate-300">
                              {nState.troops}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              <CombatPanel
                state={state}
                fromId={tDef.id}
                toId={targetTerritoryId}
                isInteractive={isInteractive && !activePlayer.isAI}
                onAttackOnce={onAttackOnce}
                onBlitz={onBlitz}
                onAdvanceTroops={onAdvanceTroops}
                onClearCombat={onClearCombat}
              />
            </div>
          )}

        {state.phase === 'campaign' &&
          !state.pendingAdvance &&
          isOwnedByActive &&
          tState.troops < 2 && (
            <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3 text-xs text-slate-400">
              Need at least <span className="font-semibold text-slate-200">2 troops</span> here to launch an attack.
            </div>
          )}

        {/* DEPLOY PHASE: Deploy & Levy */}
        {state.phase === 'deploy' && isOwnedByActive && (
          <div className="panel-brass rounded-xl border border-amber-500/35 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="font-display text-xs font-bold uppercase tracking-wider text-amber-300">
                Deploy Reinforcements
              </span>
              <span className="rounded-full border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[11px] font-bold text-amber-200 tabular-nums">
                {activePlayer.reinforcementsRemaining} left
              </span>
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                disabled={!canDeployNow || activePlayer.reinforcementsRemaining < 1}
                onClick={() => onDeploy(tDef.id, 1)}
                className="inline-flex items-center justify-center gap-1 rounded-lg bg-gradient-to-b from-amber-400 to-amber-500 px-2 py-2 text-xs font-bold text-slate-950 shadow-sm transition hover:brightness-105 disabled:cursor-not-allowed disabled:from-slate-800 disabled:to-slate-800 disabled:text-slate-500 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />1
              </button>
              <button
                type="button"
                disabled={!canDeployNow || activePlayer.reinforcementsRemaining < 5}
                onClick={() => onDeploy(tDef.id, 5)}
                className="inline-flex items-center justify-center gap-1 rounded-lg bg-gradient-to-b from-amber-400 to-amber-500 px-2 py-2 text-xs font-bold text-slate-950 shadow-sm transition hover:brightness-105 disabled:cursor-not-allowed disabled:from-slate-800 disabled:to-slate-800 disabled:text-slate-500 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />5
              </button>
              <button
                type="button"
                disabled={!canDeployNow || activePlayer.reinforcementsRemaining < 1}
                onClick={() => onDeploy(tDef.id, activePlayer.reinforcementsRemaining)}
                className="inline-flex items-center justify-center gap-1 rounded-lg border border-amber-400/60 bg-amber-500/20 px-2 py-2 text-xs font-bold text-amber-200 transition hover:bg-amber-500/30 disabled:cursor-not-allowed disabled:border-slate-800 disabled:bg-slate-800 disabled:text-slate-500 cursor-pointer"
              >
                All ({activePlayer.reinforcementsRemaining})
              </button>
            </div>

            <button
              type="button"
              disabled={!canDeployNow || activePlayer.resources.gold < levyCost}
              onClick={() => onLevy(tDef.id)}
              className="inline-flex w-full items-center justify-between rounded-lg border border-slate-700 bg-slate-900/90 px-3 py-2 text-xs font-semibold text-slate-200 transition hover:border-amber-500/60 hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
            >
              <span>Levy Emergency Troop (+1)</span>
              <span className="font-bold text-amber-300 tabular-nums">{levyCost} Gold</span>
            </button>
          </div>
        )}

        {/* FORTIFY PHASE */}
        {state.phase === 'fortify' && isOwnedByActive && (
          <div className="panel-brass rounded-xl border border-cyan-500/35 p-3.5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 font-display text-xs font-bold uppercase tracking-wider text-cyan-300">
                <ArrowRightLeft className="h-3.5 w-3.5" />
                Fortify Maneuver
              </span>
              <span className="rounded-full border border-cyan-500/30 bg-cyan-500/10 px-2 py-0.5 text-[11px] font-semibold text-cyan-200 tabular-nums">
                {activePlayer.fortifiesRemaining} move
                {activePlayer.fortifiesRemaining === 1 ? '' : 's'} left
              </span>
            </div>

            {activePlayer.fortifiesRemaining <= 0 ? (
              <p className="text-xs text-slate-400">
                No fortify maneuvers remaining this turn.
              </p>
            ) : tState.troops < 2 ? (
              <p className="text-xs text-slate-400">
                Need at least 2 troops here to transfer forces.
              </p>
            ) : reachableFortifyTargets.length === 0 ? (
              <p className="text-xs text-slate-400">
                No reachable friendly territories from {tDef.shortName}.
              </p>
            ) : (
              <>
                <div>
                  <div className="mb-1.5 text-[11px] text-slate-400">
                    Select destination ({reachableFortifyTargets.length} reachable):
                  </div>
                  <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
                    {reachableFortifyTargets.map((rid) => {
                      const active = targetTerritoryId === rid;
                      return (
                        <button
                          key={rid}
                          type="button"
                          onClick={() => onSelectTarget(active ? null : rid)}
                          className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-medium cursor-pointer ${
                            active
                              ? 'border-cyan-400 bg-cyan-500/20 text-cyan-100'
                              : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-cyan-500/50'
                          }`}
                        >
                          <span>{TERRITORIES[rid].shortName}</span>
                          <span className="text-slate-400 tabular-nums">
                            ({state.territories[rid].troops})
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {isFortifyTargetValid && targetTerritoryId && (
                  <div className="space-y-2 border-t border-slate-800 pt-2.5">
                    <div className="flex items-center justify-between text-xs tabular-nums">
                      <span className="text-slate-400">
                        To {TERRITORIES[targetTerritoryId].shortName}
                      </span>
                      <span className="font-bold text-cyan-300">
                        Move {Math.min(tState.troops - 1, Math.max(1, fortifyCount))} troops
                      </span>
                    </div>
                    <input
                      type="range"
                      min={1}
                      max={Math.max(1, tState.troops - 1)}
                      value={Math.min(tState.troops - 1, Math.max(1, fortifyCount))}
                      disabled={!isInteractive || tState.troops <= 2}
                      onChange={(e) => setFortifyCount(Number(e.target.value))}
                      className="w-full accent-cyan-400 cursor-pointer"
                    />
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => setFortifyCount(1)}
                        className="flex-1 rounded bg-slate-800 py-1 text-[11px] font-semibold text-slate-200 hover:bg-slate-700 cursor-pointer"
                      >
                        1
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setFortifyCount(Math.max(1, Math.floor((tState.troops - 1) / 2)))
                        }
                        className="flex-1 rounded bg-slate-800 py-1 text-[11px] font-semibold text-slate-200 hover:bg-slate-700 cursor-pointer"
                      >
                        Half
                      </button>
                      <button
                        type="button"
                        onClick={() => setFortifyCount(tState.troops - 1)}
                        className="flex-1 rounded bg-slate-800 py-1 text-[11px] font-semibold text-slate-200 hover:bg-slate-700 cursor-pointer"
                      >
                        Max ({tState.troops - 1})
                      </button>
                    </div>
                    <button
                      type="button"
                      disabled={!isInteractive || activePlayer.isAI}
                      onClick={() =>
                        onFortify(
                          tDef.id,
                          targetTerritoryId,
                          Math.min(tState.troops - 1, Math.max(1, fortifyCount))
                        )
                      }
                      className="w-full rounded-lg bg-gradient-to-b from-cyan-400 to-cyan-500 px-3 py-2 text-xs font-bold text-slate-950 transition hover:brightness-105 disabled:from-slate-800 disabled:to-slate-800 disabled:text-slate-500 cursor-pointer"
                    >
                      Confirm Fortify
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* BUILDING SLOTS & CONSTRUCTION */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 font-display text-xs font-bold uppercase tracking-wider text-slate-200">
              <Building2 className="h-3.5 w-3.5 text-amber-400" />
              Structures ({tState.buildings.length}/{maxSlots})
            </span>
            {isOwnedByActive && state.phase === 'deploy' && (
              <button
                type="button"
                onClick={() => setShowBuildMenu((v) => !v)}
                className="text-[11px] font-semibold text-amber-300 hover:text-amber-200 cursor-pointer"
              >
                {showBuildMenu ? 'Hide Catalog' : 'Show Catalog'}
              </button>
            )}
          </div>

          {/* Installed + Empty Stone Building Slots */}
          <div className="space-y-1.5">
            {tState.buildings.map((bId) => {
              const b = BUILDINGS[bId];
              return (
                <div
                  key={bId}
                  className={`flex items-start gap-2.5 rounded-xl border px-3 py-2.5 text-xs ${
                    b.isWonder
                      ? 'border-amber-400/60 bg-gradient-to-r from-amber-500/20 via-amber-900/25 to-slate-900/90 shadow-[0_0_14px_rgba(245,158,11,0.12)]'
                      : 'border-slate-700/90 bg-slate-950/75'
                  }`}
                >
                  <div
                    className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${
                      b.isWonder
                        ? 'border-amber-400/60 bg-amber-500/20'
                        : 'border-slate-700 bg-slate-900'
                    }`}
                  >
                    {getBuildingIcon(bId, b.isWonder)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-100 flex items-center gap-1.5 truncate">
                        {b.name}
                        {b.isWonder && (
                          <span className="rounded bg-amber-400/20 px-1.5 py-0.2 text-[9px] font-bold uppercase tracking-wider text-amber-200">
                            Wonder
                          </span>
                        )}
                      </span>
                      {b.civicStars > 0 && (
                        <span className="inline-flex shrink-0 items-center gap-0.5 text-[10px] font-bold text-amber-300">
                          <Star className="h-2.5 w-2.5 fill-amber-300" />+{b.civicStars}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-400">{b.summary}</p>
                  </div>
                </div>
              );
            })}

            {Array.from({ length: emptySlotCount }).map((_, idx) => (
              <div
                key={`empty-slot-${idx}`}
                className="flex items-center gap-2.5 rounded-xl border border-dashed border-slate-700/80 bg-slate-950/40 px-3 py-2 text-xs text-slate-500"
              >
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-slate-800 bg-slate-900/80 text-slate-600">
                  <Plus className="h-3.5 w-3.5" />
                </div>
                <span className="text-[11px] font-medium">
                  Empty Stone Slot ({tState.buildings.length + idx + 1} of {maxSlots})
                </span>
              </div>
            ))}
          </div>

          {/* 1-click Build buttons (Deploy phase, owned by active player) */}
          {isOwnedByActive && state.phase === 'deploy' && showBuildMenu && (
            <div className="space-y-1.5 pt-1">
              <div className="flex items-center justify-between text-[11px] font-semibold text-slate-400">
                <span>Available Construction</span>
                <span className="text-amber-300 tabular-nums">
                  {activePlayer.resources.gold} Gold treasury
                </span>
              </div>
              <div className="space-y-1.5">
                {BUILDING_LIST.filter((b) => !tState.buildings.includes(b.id)).map((b) => {
                  const check = canBuildInTerritory(
                    state,
                    activePlayer.id,
                    tDef.id,
                    b.id
                  );
                  const canAffordAndAllowed = check.ok && canDeployNow;

                  return (
                    <button
                      key={b.id}
                      type="button"
                      disabled={!canAffordAndAllowed}
                      onClick={() => onBuild(tDef.id, b.id)}
                      className={`w-full rounded-xl border px-3 py-2 text-left transition ${
                        canAffordAndAllowed
                          ? b.isWonder
                            ? 'border-amber-400/50 bg-amber-950/25 hover:border-amber-300 hover:bg-amber-950/40 cursor-pointer'
                            : 'border-slate-700 bg-slate-950/80 hover:border-amber-500/70 hover:bg-slate-900 cursor-pointer'
                          : 'border-slate-800/80 bg-slate-950/30 opacity-60 cursor-not-allowed'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-slate-100 flex items-center gap-1.5">
                          {b.isWonder ? (
                            <Sparkles className="h-3.5 w-3.5 text-amber-400" />
                          ) : !check.ok && check.reason?.startsWith('Requires') ? (
                            <Lock className="h-3 w-3 text-slate-500" />
                          ) : (
                            getBuildingIcon(b.id, false)
                          )}
                          {b.name}
                        </span>
                        <span
                          className={`font-bold tabular-nums ${
                            activePlayer.resources.gold >= check.cost
                              ? 'text-amber-300'
                              : 'text-rose-400'
                          }`}
                        >
                          {check.cost}g
                        </span>
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-400">{b.summary}</div>
                      {!check.ok && check.reason && (
                        <div className="mt-1 text-[10px] font-medium text-amber-400/90">
                          {check.reason}
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </aside>
  );
};

export default TerritoryInspector;
