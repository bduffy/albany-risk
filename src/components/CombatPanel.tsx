import React, { useEffect, useId, useState } from 'react';
import {
  Swords,
  Zap,
  Shield,
  Waves,
  ArrowRight,
  X,
  Dice5,
  Trophy,
  Compass,
} from 'lucide-react';
import { FACTIONS } from '../data/factions';
import { TERRITORIES } from '../data/territories';
import { getCombatModifiers } from '../engine/combat';
import { GameState, TerritoryId } from '../types/game';
import { FactionCrest } from './FactionCrest';

export interface CombatPanelProps {
  state: GameState;
  fromId: TerritoryId;
  toId: TerritoryId | null;
  isInteractive: boolean;
  onAttackOnce: (fromId: TerritoryId, toId: TerritoryId) => void;
  onBlitz: (fromId: TerritoryId, toId: TerritoryId, minRemaining?: number) => void;
  onAdvanceTroops: (count: number) => void;
  onClearCombat: () => void;
  onSelectTarget?: (toId: TerritoryId) => void;
}

const PIP_LAYOUTS: Record<number, Array<[number, number]>> = {
  1: [[22, 22]],
  2: [
    [13, 13],
    [31, 31],
  ],
  3: [
    [13, 13],
    [22, 22],
    [31, 31],
  ],
  4: [
    [13, 13],
    [31, 13],
    [13, 31],
    [31, 31],
  ],
  5: [
    [13, 13],
    [31, 13],
    [22, 22],
    [13, 31],
    [31, 31],
  ],
  6: [
    [13, 12],
    [31, 12],
    [13, 22],
    [31, 22],
    [13, 32],
    [31, 32],
  ],
};

interface PippedDieProps {
  value: number;
  effectiveValue: number;
  variant: 'attacker' | 'defender';
  size?: number;
  dimmed?: boolean;
  wonPair?: boolean | null;
  delayMs?: number;
}

const PippedDie: React.FC<PippedDieProps> = ({
  value,
  effectiveValue,
  variant,
  size = 42,
  dimmed = false,
  wonPair = null,
  delayMs = 0,
}) => {
  const uid = useId().replace(/:/g, '');
  const clamped = Math.max(1, Math.min(6, Math.round(value)));
  const pips = PIP_LAYOUTS[clamped] ?? PIP_LAYOUTS[1];
  const bonus = effectiveValue - value;

  const isAtk = variant === 'attacker';
  const bodyTop = isAtk ? '#991b1b' : '#1e3a8a';
  const bodyBot = isAtk ? '#450a0a' : '#0f172a';
  const faceTop = isAtk ? '#b91c1c' : '#2563eb';
  const faceBot = isAtk ? '#7f1d1d' : '#1e40af';
  const bevelStroke = isAtk ? '#fbbf24' : '#93c5fd';
  const pipColor = isAtk ? '#fef3c7' : '#f8fafc';
  const pipShadow = isAtk ? '#450a0a' : '#0f172a';

  return (
    <div
      className={`relative inline-flex items-center justify-center select-none animate-dice-tumble ${
        dimmed ? 'opacity-65' : ''
      }`}
      style={{ animationDelay: `${delayMs}ms` }}
      title={
        bonus > 0
          ? `Rolled ${value} (+${bonus} bonus = ${effectiveValue})`
          : `Rolled ${value}`
      }
    >
      <svg
        width={size}
        height={size}
        viewBox="0 0 44 44"
        className="drop-shadow-[0_4px_6px_rgba(0,0,0,0.55)]"
        aria-label={`${isAtk ? 'Attacker' : 'Defender'} die ${value}${
          bonus > 0 ? ` plus ${bonus}` : ''
        }`}
      >
        <defs>
          <linearGradient id={`die-body-${uid}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={bodyTop} />
            <stop offset="100%" stopColor={bodyBot} />
          </linearGradient>
          <linearGradient id={`die-face-${uid}`} x1="0" y1="0" x2="0.8" y2="1">
            <stop offset="0%" stopColor={faceTop} />
            <stop offset="100%" stopColor={faceBot} />
          </linearGradient>
        </defs>

        {/* Outer sculpted bevel */}
        <rect
          x="2"
          y="2"
          width="40"
          height="40"
          rx="9"
          fill={`url(#die-body-${uid})`}
          stroke={wonPair === true ? '#f59e0b' : bevelStroke}
          strokeWidth={wonPair === true ? '2' : '1.25'}
          strokeOpacity={wonPair === true ? 0.95 : 0.7}
        />

        {/* Inner recessed face */}
        <rect
          x="5.5"
          y="5.5"
          width="33"
          height="33"
          rx="6.5"
          fill={`url(#die-face-${uid})`}
          stroke="#ffffff"
          strokeOpacity="0.18"
          strokeWidth="0.8"
        />

        {/* Top-left specular rim */}
        <path
          d="M 9 7.5 H 33"
          stroke="#ffffff"
          strokeOpacity="0.32"
          strokeWidth="1"
          strokeLinecap="round"
        />

        {/* Pips */}
        {pips.map(([cx, cy], idx) => (
          <g key={idx}>
            <circle cx={cx} cy={cy + 0.8} r="3.3" fill={pipShadow} fillOpacity="0.7" />
            <circle cx={cx} cy={cy} r="3.1" fill={pipColor} />
            <circle cx={cx - 0.7} cy={cy - 0.7} r="0.9" fill="#ffffff" fillOpacity="0.7" />
          </g>
        ))}
      </svg>

      {/* Floating brass modifier badge for boosted top die */}
      {bonus > 0 && (
        <span className="absolute -top-1.5 -right-2 inline-flex items-center justify-center rounded-full border border-amber-200/80 bg-gradient-to-b from-amber-300 to-amber-500 px-1.5 py-0.2 text-[10px] font-extrabold text-slate-950 shadow-md tabular-nums">
          +{bonus}
        </span>
      )}
    </div>
  );
};

function getTacticalVerdict(chance: number): {
  label: string;
  barClass: string;
  textClass: string;
  pillClass: string;
} {
  if (chance >= 80) {
    return {
      label: 'Overwhelming',
      barClass: 'bg-gradient-to-r from-emerald-500 to-emerald-300',
      textClass: 'text-emerald-300',
      pillClass: 'border-emerald-400/50 bg-emerald-500/15 text-emerald-200',
    };
  }
  if (chance >= 58) {
    return {
      label: 'Favorable',
      barClass: 'bg-gradient-to-r from-teal-500 to-emerald-400',
      textClass: 'text-teal-300',
      pillClass: 'border-teal-400/50 bg-teal-500/15 text-teal-200',
    };
  }
  if (chance >= 38) {
    return {
      label: 'Contested',
      barClass: 'bg-gradient-to-r from-amber-500 to-amber-300',
      textClass: 'text-amber-300',
      pillClass: 'border-amber-400/50 bg-amber-500/15 text-amber-200',
    };
  }
  return {
    label: 'Risky',
    barClass: 'bg-gradient-to-r from-rose-600 to-rose-400',
    textClass: 'text-rose-300',
    pillClass: 'border-rose-400/50 bg-rose-500/15 text-rose-200',
  };
}

export const CombatPanel: React.FC<CombatPanelProps> = ({
  state,
  fromId,
  toId,
  isInteractive,
  onAttackOnce,
  onBlitz,
  onAdvanceTroops,
  onClearCombat,
}) => {
  const activePlayer = state.players[state.currentPlayerIndex];
  const pending = state.pendingAdvance;

  const [advanceCount, setAdvanceCount] = useState<number>(1);
  const [blitzMinReserve, setBlitzMinReserve] = useState<number>(1);

  useEffect(() => {
    if (pending) {
      setAdvanceCount(pending.maxTroops);
    }
  }, [pending?.fromId, pending?.toId, pending?.minTroops, pending?.maxTroops]);

  const fromState = state.territories[fromId];
  useEffect(() => {
    const maxAllowedReserve = Math.max(1, fromState.troops - 1);
    if (blitzMinReserve > maxAllowedReserve) {
      setBlitzMinReserve(1);
    }
  }, [fromState.troops, blitzMinReserve]);

  const canShowPreview =
    !pending &&
    toId !== null &&
    TERRITORIES[fromId].neighbors.includes(toId) &&
    state.territories[toId].ownerId !== activePlayer?.id;

  const preview = canShowPreview && toId ? getCombatModifiers(state, fromId, toId) : null;
  const verdict = preview ? getTacticalVerdict(preview.estimatedWinChance) : null;

  const attackerPlayer = state.territories[fromId].ownerId
    ? state.players.find((p) => p.id === state.territories[fromId].ownerId) ?? null
    : activePlayer ?? null;
  const defenderPlayer =
    toId && state.territories[toId].ownerId
      ? state.players.find((p) => p.id === state.territories[toId].ownerId) ?? null
      : null;

  const lastCombat = state.lastCombat;
  const lastPairCount = lastCombat
    ? Math.min(lastCombat.attackerEffectiveDice.length, lastCombat.defenderEffectiveDice.length)
    : 0;

  return (
    <div className="space-y-3">
      {/* Pending Troop Advance after Capture */}
      {pending && (
        <div className="panel-brass rounded-xl border border-emerald-400/60 bg-gradient-to-b from-emerald-950/60 via-slate-900/95 to-slate-950 p-3.5 shadow-lg">
          <div className="flex items-center justify-between gap-2 rounded-lg border border-amber-400/40 bg-gradient-to-r from-emerald-500/20 via-amber-500/15 to-emerald-500/20 px-3 py-2">
            <div className="flex items-center gap-2 text-emerald-200">
              <Trophy className="h-4 w-4 shrink-0 text-amber-300" />
              <h4 className="font-display text-sm font-bold tracking-wide text-amber-200">
                Territory Captured!
              </h4>
            </div>
            <span className="rounded-full border border-emerald-400/50 bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-200">
              Advance Force
            </span>
          </div>

          <p className="mt-2 text-xs text-slate-300">
            March troops from{' '}
            <span className="font-semibold text-slate-100">
              {TERRITORIES[pending.fromId].shortName}
            </span>{' '}
            into{' '}
            <span className="font-semibold text-emerald-200">
              {TERRITORIES[pending.toId].shortName}
            </span>
            .
          </p>

          <div className="mt-3 space-y-2">
            <div className="flex items-center justify-between text-xs tabular-nums">
              <span className="text-slate-400">
                Min {pending.minTroops} / Max {pending.maxTroops}
              </span>
              <span className="font-bold text-emerald-300">
                Advance {advanceCount} troop{advanceCount === 1 ? '' : 's'}
              </span>
            </div>

            <input
              type="range"
              min={pending.minTroops}
              max={pending.maxTroops}
              value={Math.min(pending.maxTroops, Math.max(pending.minTroops, advanceCount))}
              disabled={!isInteractive || pending.minTroops >= pending.maxTroops}
              onChange={(e) => setAdvanceCount(Number(e.target.value))}
              className="w-full accent-emerald-400 cursor-pointer"
            />

            <div className="flex gap-1.5">
              <button
                type="button"
                disabled={!isInteractive}
                onClick={() => setAdvanceCount(pending.minTroops)}
                className="flex-1 rounded-md border border-slate-700 bg-slate-800 py-1 text-[11px] font-semibold text-slate-200 hover:bg-slate-700 cursor-pointer"
              >
                Min ({pending.minTroops})
              </button>
              <button
                type="button"
                disabled={!isInteractive}
                onClick={() =>
                  setAdvanceCount(
                    Math.max(
                      pending.minTroops,
                      Math.floor((pending.minTroops + pending.maxTroops) / 2)
                    )
                  )
                }
                className="flex-1 rounded-md border border-slate-700 bg-slate-800 py-1 text-[11px] font-semibold text-slate-200 hover:bg-slate-700 cursor-pointer"
              >
                Half
              </button>
              <button
                type="button"
                disabled={!isInteractive}
                onClick={() => setAdvanceCount(pending.maxTroops)}
                className="flex-1 rounded-md border border-slate-700 bg-slate-800 py-1 text-[11px] font-semibold text-slate-200 hover:bg-slate-700 cursor-pointer"
              >
                Max ({pending.maxTroops})
              </button>
            </div>

            <button
              type="button"
              disabled={!isInteractive}
              onClick={() =>
                onAdvanceTroops(
                  Math.min(pending.maxTroops, Math.max(pending.minTroops, advanceCount))
                )
              }
              className="mt-1 inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-gradient-to-r from-emerald-400 to-amber-400 px-3 py-2 text-xs font-bold text-slate-950 shadow-md transition hover:brightness-110 disabled:from-slate-800 disabled:to-slate-800 disabled:text-slate-500 cursor-pointer"
            >
              <span>Confirm Advance</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Combat Preview & Controls */}
      {preview && toId && verdict && (
        <div className="panel-brass rounded-xl border border-rose-500/40 bg-slate-950/85 p-3.5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-rose-300">
              <Swords className="h-4 w-4 text-amber-400" />
              <span className="font-display text-sm font-bold tracking-wide text-slate-100">
                Battle Preview
              </span>
            </div>
            {preview.isRiverCrossing && (
              <span className="inline-flex items-center gap-1 rounded-full border border-sky-400/40 bg-sky-500/15 px-2 py-0.5 text-[10px] font-semibold text-sky-200">
                <Waves className="h-3 w-3" />
                River Crossing
              </span>
            )}
          </div>

          {/* Force Comparison with FactionCrest Headers */}
          <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 rounded-lg border border-slate-800/90 bg-slate-900/80 p-2.5 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              {attackerPlayer ? (
                <FactionCrest
                  factionId={attackerPlayer.factionId}
                  size={34}
                  showFrame
                  className="shrink-0"
                />
              ) : (
                <div className="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-full border border-slate-600 bg-slate-800 text-slate-300">
                  <Compass className="h-4 w-4" />
                </div>
              )}
              <div className="min-w-0">
                <div className="text-[10px] uppercase tracking-wider text-rose-300 font-bold">
                  Attacker
                </div>
                <div className="truncate font-bold text-slate-100">
                  {TERRITORIES[fromId].shortName}
                </div>
                <div className="font-bold text-rose-300 tabular-nums">
                  {preview.attackerTroops} troops
                </div>
              </div>
            </div>

            <div className="flex flex-col items-center px-1">
              <span className="font-display text-[10px] font-bold uppercase tracking-widest text-amber-400/80">
                VS
              </span>
              <ArrowRight className="h-3.5 w-3.5 text-slate-500 mt-0.5" />
            </div>

            <div className="flex items-center justify-end gap-2 min-w-0 text-right">
              <div className="min-w-0">
                <div className="text-[10px] uppercase tracking-wider text-sky-300 font-bold">
                  Defender
                </div>
                <div className="truncate font-bold text-slate-100">
                  {TERRITORIES[toId].shortName}
                </div>
                <div className="font-bold text-sky-300 tabular-nums">
                  {preview.defenderTroops} troops
                </div>
                <div className="truncate text-[10px] text-slate-400">
                  {defenderPlayer ? FACTIONS[defenderPlayer.factionId].name : 'Neutral Garrison'}
                </div>
              </div>
              {defenderPlayer ? (
                <FactionCrest
                  factionId={defenderPlayer.factionId}
                  size={34}
                  showFrame
                  className="shrink-0"
                />
              ) : (
                <div className="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-full border border-slate-600 bg-slate-800 text-slate-300">
                  <Shield className="h-4 w-4" />
                </div>
              )}
            </div>
          </div>

          {/* Modifiers */}
          {(preview.attackerModifiers.length > 0 || preview.defenderModifiers.length > 0) && (
            <div className="space-y-1.5 text-[11px]">
              {preview.attackerModifiers.length > 0 && (
                <div className="flex flex-wrap items-center gap-1">
                  <span className="text-rose-300 font-semibold mr-1">
                    Atk (+{preview.attackerTopDieBonus} top die):
                  </span>
                  {preview.attackerModifiers.map((m, i) => (
                    <span
                      key={i}
                      className="rounded border border-rose-500/35 bg-rose-500/10 px-1.5 py-0.5 text-rose-200"
                    >
                      {m.label} +{m.value}
                    </span>
                  ))}
                </div>
              )}
              {preview.defenderModifiers.length > 0 && (
                <div className="flex flex-wrap items-center gap-1">
                  <span className="text-sky-300 font-semibold mr-1">
                    Def (+{preview.defenderTopDieBonus} top die):
                  </span>
                  {preview.defenderModifiers.map((m, i) => (
                    <span
                      key={i}
                      className="rounded border border-sky-500/35 bg-sky-500/10 px-1.5 py-0.5 text-sky-200"
                    >
                      {m.label} +{m.value}
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Estimated Win Chance & Tactical Verdict */}
          <div className="rounded-lg border border-slate-800/80 bg-slate-900/60 p-2.5">
            <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
              <span className="text-slate-300 font-medium">Estimated Capture Odds</span>
              <div className="flex items-center gap-1.5">
                <span
                  className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${verdict.pillClass}`}
                >
                  {verdict.label}
                </span>
                <span className={`font-bold tabular-nums ${verdict.textClass}`}>
                  {preview.estimatedWinChance}%
                </span>
              </div>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full border border-slate-700/70 bg-slate-950">
              <div
                className={`h-full transition-all duration-300 ${verdict.barClass}`}
                style={{ width: `${preview.estimatedWinChance}%` }}
              />
            </div>
          </div>

          {/* Blitz reserve & Action Buttons */}
          {preview.attackerTroops >= 4 && (
            <div className="flex items-center justify-between gap-2 text-[11px] text-slate-300">
              <span>Blitz reserve (keep behind):</span>
              <div className="flex gap-1">
                {[1, 2, 3].map((res) => (
                  <button
                    key={res}
                    type="button"
                    disabled={!isInteractive || preview.attackerTroops <= res}
                    onClick={() => setBlitzMinReserve(res)}
                    className={`rounded px-2 py-0.5 font-semibold tabular-nums cursor-pointer ${
                      blitzMinReserve === res
                        ? 'bg-amber-500 text-slate-950'
                        : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                    }`}
                  >
                    {res}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={!isInteractive || preview.attackerTroops < 2}
              onClick={() => onAttackOnce(fromId, toId)}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-rose-400/50 bg-gradient-to-b from-rose-600 to-rose-700 px-3 py-2 text-xs font-bold text-white shadow-sm transition hover:brightness-110 disabled:cursor-not-allowed disabled:border-slate-800 disabled:from-slate-800 disabled:to-slate-800 disabled:text-slate-500 cursor-pointer"
            >
              <Dice5 className="h-3.5 w-3.5" />
              Roll Once
            </button>
            <button
              type="button"
              disabled={!isInteractive || preview.attackerTroops <= blitzMinReserve}
              onClick={() => onBlitz(fromId, toId, blitzMinReserve)}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-gradient-to-b from-amber-400 to-amber-500 px-3 py-2 text-xs font-bold text-slate-950 shadow-sm transition hover:brightness-105 disabled:cursor-not-allowed disabled:from-slate-800 disabled:to-slate-800 disabled:text-slate-500 cursor-pointer"
            >
              <Zap className="h-3.5 w-3.5" />
              Blitz
            </button>
          </div>
        </div>
      )}

      {/* Last Combat Dice Result */}
      {lastCombat && (
        <div
          key={`${lastCombat.fromId}-${lastCombat.toId}-${lastCombat.roundsFought}-${lastCombat.attackerDice.join('')}-${lastCombat.defenderDice.join('')}`}
          className="panel-brass rounded-xl border border-amber-500/30 bg-slate-950/90 p-3.5"
        >
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <div className="text-xs font-semibold text-slate-100">
              {TERRITORIES[lastCombat.fromId].shortName} →{' '}
              {TERRITORIES[lastCombat.toId].shortName}{' '}
              <span className="text-slate-400 font-normal">
                ({lastCombat.roundsFought} round{lastCombat.roundsFought === 1 ? '' : 's'})
              </span>
            </div>
            {!pending && (
              <button
                type="button"
                onClick={onClearCombat}
                className="rounded p-0.5 text-slate-400 hover:bg-slate-800 hover:text-slate-200 cursor-pointer"
                aria-label="Clear combat result"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Side-by-side summary totals */}
          <div className="mb-2.5 flex items-center justify-between rounded-lg border border-slate-800/80 bg-slate-900/75 px-3 py-1.5 text-[11px]">
            <span className="font-semibold text-rose-300">
              Attacker:{' '}
              <span className="font-bold text-rose-400 tabular-nums">
                -{lastCombat.attackerLosses}
              </span>
            </span>
            <span className="text-[10px] uppercase tracking-wider text-slate-500">
              Final Round Matchups
            </span>
            <span className="font-semibold text-sky-300">
              Defender:{' '}
              <span className="font-bold text-sky-400 tabular-nums">
                -{lastCombat.defenderLosses}
              </span>
            </span>
          </div>

          {/* Paired comparison rows */}
          <div className="space-y-2">
            {Array.from({ length: lastPairCount }).map((_, idx) => {
              const rawAtk = lastCombat.attackerDice[idx];
              const effAtk = lastCombat.attackerEffectiveDice[idx] ?? rawAtk;
              const rawDef = lastCombat.defenderDice[idx];
              const effDef = lastCombat.defenderEffectiveDice[idx] ?? rawDef;
              const atkWon = effAtk > effDef;

              return (
                <div
                  key={idx}
                  className="flex items-center justify-between gap-2 rounded-lg border border-slate-800/70 bg-slate-900/50 px-2.5 py-2"
                >
                  <div className="flex items-center gap-2">
                    <PippedDie
                      value={rawAtk}
                      effectiveValue={effAtk}
                      variant="attacker"
                      size={40}
                      wonPair={atkWon}
                      delayMs={idx * 70}
                    />
                    <span className="text-[11px] font-bold text-rose-200 tabular-nums">
                      {effAtk}
                    </span>
                  </div>

                  <div className="flex flex-col items-center text-center">
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                        atkWon
                          ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-300'
                          : 'border-sky-400/50 bg-sky-500/15 text-sky-300'
                      }`}
                    >
                      {atkWon ? 'Atk Wins • Def -1' : effAtk === effDef ? 'Tie → Def Wins' : 'Def Wins • Atk -1'}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-bold text-sky-200 tabular-nums">
                      {effDef}
                    </span>
                    <PippedDie
                      value={rawDef}
                      effectiveValue={effDef}
                      variant="defender"
                      size={40}
                      wonPair={!atkWon}
                      delayMs={idx * 70 + 35}
                    />
                  </div>
                </div>
              );
            })}

            {/* Unmatched extra attacker dice */}
            {lastCombat.attackerDice.length > lastPairCount && (
              <div className="flex items-center justify-between rounded-lg border border-dashed border-slate-800 bg-slate-900/30 px-2.5 py-1.5">
                <div className="flex items-center gap-2">
                  {lastCombat.attackerDice.slice(lastPairCount).map((rawDie, extraIdx) => {
                    const actualIdx = lastPairCount + extraIdx;
                    const eff = lastCombat.attackerEffectiveDice[actualIdx] ?? rawDie;
                    return (
                      <PippedDie
                        key={actualIdx}
                        value={rawDie}
                        effectiveValue={eff}
                        variant="attacker"
                        size={34}
                        dimmed
                        delayMs={actualIdx * 70}
                      />
                    );
                  })}
                </div>
                <span className="text-[10px] font-medium text-slate-500">
                  Unopposed Reserve Die
                </span>
              </div>
            )}
          </div>

          {lastCombat.captured && (
            <div className="mt-3 flex items-center justify-center gap-2 rounded-lg border border-amber-400/60 bg-gradient-to-r from-emerald-900/70 via-emerald-700/50 to-amber-600/30 px-3 py-2 text-center shadow-inner">
              <Trophy className="h-3.5 w-3.5 text-amber-300 shrink-0" />
              <span className="font-display text-xs font-bold tracking-wide text-amber-100">
                {TERRITORIES[lastCombat.toId].name} Captured!
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default CombatPanel;
