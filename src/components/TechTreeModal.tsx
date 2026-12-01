import React from 'react';
import {
  X,
  FlaskConical,
  CheckCircle2,
  Lock,
  Sparkles,
  Swords,
  Wrench,
  Landmark,
  Building2,
  Crown,
  ChevronRight,
} from 'lucide-react';
import { BUILDINGS } from '../data/buildings';
import { TECH_LIST, TECHS } from '../data/techs';
import { calculatePlayerIncome, getPlayerEra, isTechUnlockedForResearch } from '../engine/economy';
import { EraId, GameState, TechDefinition, TechId } from '../types/game';
import { FactionCrest } from './FactionCrest';

export interface TechTreeModalProps {
  isOpen: boolean;
  state: GameState;
  isInteractive: boolean;
  onClose: () => void;
  onSelectTech: (techId: TechId) => void;
}

const ERA_TITLES: Record<
  EraId,
  { roman: string; years: string; title: string; subtitle: string }
> = {
  1: {
    roman: 'Era I',
    years: '1609–1815',
    title: 'Fort Orange & Colonial Crossroads',
    subtitle: 'Unlocked at campaign start',
  },
  2: {
    roman: 'Era II',
    years: '1815–1945',
    title: 'Erie Canal & Collar City',
    subtitle: 'Unlocks after researching 2 Era I technologies',
  },
  3: {
    roman: 'Era III',
    years: '1945–Present',
    title: 'Empire State Plaza & Tech Valley',
    subtitle: 'Unlocks after researching 2 Era II technologies',
  },
};

const LANES: Array<{
  id: TechDefinition['lane'];
  label: string;
  icon: React.ReactNode;
  accent: string;
  railColor: string;
}> = [
  {
    id: 'military',
    label: 'Military',
    icon: <Swords className="h-4 w-4 text-rose-400" />,
    accent: 'border-rose-500/35',
    railColor: 'from-rose-500/40 via-rose-500/15 to-transparent',
  },
  {
    id: 'infrastructure',
    label: 'Infrastructure',
    icon: <Wrench className="h-4 w-4 text-amber-400" />,
    accent: 'border-amber-500/35',
    railColor: 'from-amber-500/40 via-amber-500/15 to-transparent',
  },
  {
    id: 'civic',
    label: 'Civic & Innovation',
    icon: <Landmark className="h-4 w-4 text-cyan-400" />,
    accent: 'border-cyan-500/35',
    railColor: 'from-cyan-500/40 via-cyan-500/15 to-transparent',
  },
];

export const TechTreeModal: React.FC<TechTreeModalProps> = ({
  isOpen,
  state,
  isInteractive,
  onClose,
  onSelectTech,
}) => {
  if (!isOpen) {
    return null;
  }

  const player = state.players[state.currentPlayerIndex];
  if (!player) {
    return null;
  }

  const income = calculatePlayerIncome(state, player.id);
  const currentEra = getPlayerEra(player);
  const era1Done = player.unlockedTechs.filter((id) => TECHS[id].era === 1).length;
  const era2Done = player.unlockedTechs.filter((id) => TECHS[id].era === 2).length;
  const otherEra3Done = player.unlockedTechs.filter(
    (id) => TECHS[id].era === 3 && id !== 'regional_hegemony'
  ).length;

  const canSelect =
    isInteractive &&
    !player.isAI &&
    !state.winner &&
    !state.pendingHotseatPlayerId &&
    state.pendingAdvance === null;

  const getTechPrereqLabel = (tech: TechDefinition): string | null => {
    if (tech.era === 2 && currentEra < 2) {
      return `Needs 2 Era I techs (${era1Done}/2)`;
    }
    if (tech.era === 3 && currentEra < 3) {
      return `Needs 2 Era II techs (${era2Done}/2)`;
    }
    if (tech.id === 'regional_hegemony' && otherEra3Done < 2) {
      return `Capstone: Needs 2 other Era III techs (${otherEra3Done}/2)`;
    }
    return null;
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Technology Tree"
    >
      <div className="panel-brass animate-modal-rise flex max-h-[90vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl shadow-2xl">
        {/* Museum-Atlas Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-amber-500/25 bg-slate-950/85 px-6 py-4">
          <div className="flex items-center gap-3">
            <FactionCrest factionId={player.factionId} size={42} showFrame />
            <div>
              <div className="flex items-center gap-2">
                <FlaskConical className="h-4 w-4 text-cyan-300" />
                <h2 className="font-display text-xl font-bold tracking-wide text-slate-100">
                  Capital Region Technology Atlas
                </h2>
              </div>
              <p className="text-xs text-slate-400">
                {player.name} • Era {currentEra} • Science Output:{' '}
                <span className="font-semibold text-cyan-300 tabular-nums">
                  +{income.science}/turn
                </span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {player.activeTechId && (
              <div className="rounded-xl border border-cyan-400/35 bg-cyan-950/40 px-3.5 py-2 text-xs shadow-inner">
                <span className="text-slate-400">Researching: </span>
                <span className="font-semibold text-cyan-100">
                  {TECHS[player.activeTechId].name}
                </span>{' '}
                <span className="font-bold text-cyan-300 tabular-nums">
                  ({player.techProgress}/{TECHS[player.activeTechId].cost})
                </span>
              </div>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-700/80 bg-slate-900 p-1.5 text-slate-400 transition hover:border-amber-500/50 hover:bg-slate-800 hover:text-slate-100 cursor-pointer"
              aria-label="Close technology tree"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Era-Gate Progression Ribbon */}
        <div className="border-b border-slate-800/90 bg-slate-950/60 px-6 py-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              {([1, 2, 3] as EraId[]).map((era, idx) => {
                const unlocked = currentEra >= era;
                const gateLabel =
                  era === 1
                    ? 'Start'
                    : era === 2
                    ? `${Math.min(2, era1Done)}/2 Era I`
                    : `${Math.min(2, era2Done)}/2 Era II`;

                return (
                  <React.Fragment key={era}>
                    <div
                      className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 ${
                        unlocked
                          ? 'border-amber-400/50 bg-amber-500/15 text-amber-100'
                          : 'border-slate-700 bg-slate-900/70 text-slate-400'
                      }`}
                    >
                      <span className="font-display text-[11px] font-bold">
                        {ERA_TITLES[era].roman}
                      </span>
                      <span className="text-[11px] opacity-80">{ERA_TITLES[era].years}</span>
                      <span
                        className={`rounded-full px-1.5 py-0.2 text-[10px] font-bold tabular-nums ${
                          unlocked
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'bg-slate-800 text-slate-400'
                        }`}
                      >
                        {unlocked ? 'Open' : gateLabel}
                      </span>
                    </div>
                    {idx < 2 && <ChevronRight className="h-3.5 w-3.5 text-amber-500/50" />}
                  </React.Fragment>
                );
              })}
            </div>

            <div className="text-[11px] text-slate-400 tabular-nums">
              {player.unlockedTechs.length}/{TECH_LIST.length} technologies researched
            </div>
          </div>
        </div>

        {/* Science victory countdown banner */}
        {player.scienceCountdown !== null && (
          <div className="border-b border-emerald-500/35 bg-gradient-to-r from-emerald-950/70 via-emerald-900/40 to-amber-900/30 px-6 py-2.5 text-xs font-medium text-emerald-200">
            Capital Region Renaissance researched! Hold your Capital for{' '}
            <span className="font-bold text-amber-200 tabular-nums">
              {player.scienceCountdown}
            </span>{' '}
            more turn{player.scienceCountdown === 1 ? '' : 's'} to claim an Innovation Victory.
          </div>
        )}

        {/* 3-Era x 3-Lane Grid */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Lane Column Headers (desktop) */}
          <div className="hidden md:grid md:grid-cols-3 gap-4 px-1">
            {LANES.map((lane) => (
              <div
                key={lane.id}
                className={`panel-brass flex items-center gap-2 rounded-xl border ${lane.accent} px-3.5 py-2.5 text-xs font-bold uppercase tracking-wider text-slate-100`}
              >
                {lane.icon}
                <span>{lane.label}</span>
              </div>
            ))}
          </div>

          {([1, 2, 3] as EraId[]).map((era) => {
            const eraUnlocked = currentEra >= era;
            const eraMeta = ERA_TITLES[era];
            const eraGateProgress =
              era === 2
                ? `${Math.min(2, era1Done)}/2 Era I Done`
                : era === 3
                ? `${Math.min(2, era2Done)}/2 Era II Done`
                : null;

            return (
              <section
                key={era}
                className={`relative rounded-2xl border p-4 transition ${
                  eraUnlocked
                    ? 'border-amber-500/30 bg-slate-950/55 shadow-lg'
                    : 'border-slate-800/80 bg-slate-950/25 opacity-85'
                }`}
              >
                {/* Era Banner Header */}
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800/90 bg-gradient-to-r from-slate-900/95 via-slate-900/75 to-amber-950/20 px-4 py-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded border border-amber-500/40 bg-amber-500/15 px-2 py-0.5 font-display text-[11px] font-bold text-amber-300">
                        {eraMeta.roman}
                      </span>
                      <span className="font-serif-atlas text-xs italic text-amber-200/80">
                        {eraMeta.years}
                      </span>
                      <h3 className="font-display text-base font-bold text-slate-100">
                        {eraMeta.title}
                      </h3>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-400">{eraMeta.subtitle}</p>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold ${
                      eraUnlocked
                        ? 'border border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                        : 'border border-slate-700 bg-slate-900 text-slate-400'
                    }`}
                  >
                    {!eraUnlocked && <Lock className="h-3 w-3" />}
                    {eraUnlocked ? 'Era Unlocked' : eraGateProgress ?? 'Locked'}
                  </span>
                </div>

                {/* 3 Lane Columns with subtle visual rails */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {LANES.map((lane) => {
                    const laneTechs = TECH_LIST.filter(
                      (t) => t.era === era && t.lane === lane.id
                    );

                    return (
                      <div key={lane.id} className="relative space-y-3">
                        <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400 md:hidden">
                          {lane.icon}
                          <span>{lane.label}</span>
                        </div>

                        {/* Subtle vertical rail behind cards */}
                        {laneTechs.length > 1 && (
                          <div
                            aria-hidden="true"
                            className={`pointer-events-none absolute left-5 top-4 bottom-4 w-0.5 bg-gradient-to-b ${lane.railColor}`}
                          />
                        )}

                        {laneTechs.length === 0 ? (
                          <div className="flex h-full min-h-[110px] items-center justify-center rounded-xl border border-dashed border-slate-800/80 p-4 text-center text-xs text-slate-600">
                            No {lane.label.toLowerCase()} tech in {eraMeta.roman}
                          </div>
                        ) : (
                          laneTechs.map((tech) => {
                            const isResearched = player.unlockedTechs.includes(tech.id);
                            const isActive = player.activeTechId === tech.id;
                            const isAvailable = isTechUnlockedForResearch(player, tech.id);
                            const isCapstone = tech.id === 'regional_hegemony';
                            const prereqLabel = getTechPrereqLabel(tech);
                            const progress = isActive ? player.techProgress : 0;
                            const remaining = Math.max(0, tech.cost - progress);
                            const eta =
                              income.science > 0
                                ? Math.ceil(remaining / income.science)
                                : null;
                            const pct = Math.min(100, Math.round((progress / tech.cost) * 100));

                            return (
                              <div
                                key={tech.id}
                                className={`relative flex flex-col justify-between rounded-xl border p-3.5 transition ${
                                  isCapstone
                                    ? isResearched
                                      ? 'border-amber-300/80 bg-gradient-to-b from-amber-500/20 via-emerald-950/35 to-slate-900 shadow-[0_0_24px_rgba(251,191,36,0.22)]'
                                      : isActive
                                      ? 'border-cyan-300/80 bg-gradient-to-b from-cyan-950/50 via-amber-950/25 to-slate-900 shadow-[0_0_22px_rgba(34,211,238,0.2)]'
                                      : 'border-amber-400/50 bg-gradient-to-b from-amber-950/25 to-slate-900/90 shadow-[0_0_14px_rgba(245,158,11,0.12)]'
                                    : isResearched
                                    ? 'border-emerald-400/50 bg-gradient-to-b from-emerald-950/35 to-slate-900/90 shadow-[0_0_16px_rgba(16,185,129,0.12)]'
                                    : isActive
                                    ? 'border-cyan-400/75 bg-gradient-to-b from-cyan-950/40 to-slate-900/95 shadow-[0_0_18px_rgba(34,211,238,0.18)]'
                                    : isAvailable
                                    ? 'border-slate-700 bg-slate-900/90 hover:border-amber-400/60'
                                    : 'border-slate-800 bg-slate-900/45 opacity-75'
                                }`}
                              >
                                {isCapstone && (
                                  <div className="mb-2 flex items-center justify-between rounded-md border border-amber-400/40 bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-widest text-amber-200">
                                    <span className="flex items-center gap-1">
                                      <Crown className="h-3 w-3 text-amber-300" />
                                      Grand Capstone
                                    </span>
                                    <span>Innovation Victory</span>
                                  </div>
                                )}

                                <div>
                                  <div className="flex items-start justify-between gap-2">
                                    <h4 className="font-display text-sm font-bold text-slate-100 leading-snug">
                                      {tech.name}
                                    </h4>
                                    {isResearched ? (
                                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                                    ) : isActive ? (
                                      <Sparkles className="h-4 w-4 shrink-0 text-cyan-300 animate-pulse" />
                                    ) : !isAvailable ? (
                                      <Lock className="h-4 w-4 shrink-0 text-slate-500" />
                                    ) : null}
                                  </div>

                                  <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px] tabular-nums">
                                    <span className="rounded border border-cyan-500/25 bg-slate-800/90 px-1.5 py-0.5 font-semibold text-cyan-300">
                                      Cost: {tech.cost} Sci
                                    </span>
                                    {!isResearched && (
                                      <span className="text-slate-400">
                                        {eta !== null
                                          ? `~${eta} turn${eta === 1 ? '' : 's'}`
                                          : 'No Sci income'}
                                      </span>
                                    )}
                                  </div>

                                  <p className="mt-2 text-xs leading-relaxed text-slate-300">
                                    {tech.summary}
                                  </p>

                                  {tech.unlocksBuildings && tech.unlocksBuildings.length > 0 && (
                                    <div className="mt-2.5 flex flex-wrap gap-1">
                                      {tech.unlocksBuildings.map((bId) => {
                                        const b = BUILDINGS[bId];
                                        return (
                                          <span
                                            key={bId}
                                            className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-medium ${
                                              b.isWonder
                                                ? 'border-amber-400/50 bg-amber-500/15 text-amber-200'
                                                : 'border-slate-700 bg-slate-800/90 text-slate-300'
                                            }`}
                                          >
                                            <Building2 className="h-2.5 w-2.5" />
                                            {b.name}
                                          </span>
                                        );
                                      })}
                                    </div>
                                  )}

                                  {prereqLabel && !isResearched && (
                                    <div className="mt-2 text-[11px] font-medium text-amber-300/90">
                                      {prereqLabel}
                                    </div>
                                  )}
                                </div>

                                <div className="mt-3 pt-2 border-t border-slate-800/70">
                                  {isResearched ? (
                                    <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-300">
                                      <CheckCircle2 className="h-3.5 w-3.5" />
                                      Researched
                                    </div>
                                  ) : isActive ? (
                                    <div>
                                      <div className="mb-1 flex justify-between text-[11px] text-cyan-200 tabular-nums">
                                        <span className="font-semibold">Researching...</span>
                                        <span>
                                          {progress} / {tech.cost} ({pct}%)
                                        </span>
                                      </div>
                                      <div className="h-2 w-full overflow-hidden rounded-full border border-cyan-500/30 bg-slate-950">
                                        <div
                                          className="h-full bg-gradient-to-r from-cyan-400 to-teal-300 shadow-[0_0_10px_rgba(34,211,238,0.8)] transition-all"
                                          style={{ width: `${pct}%` }}
                                        />
                                      </div>
                                    </div>
                                  ) : isAvailable ? (
                                    <button
                                      type="button"
                                      disabled={!canSelect}
                                      onClick={() => onSelectTech(tech.id)}
                                      className="w-full rounded-lg bg-gradient-to-b from-amber-400 to-amber-500 px-3 py-1.5 text-xs font-bold text-slate-950 shadow-sm transition hover:brightness-105 disabled:cursor-not-allowed disabled:from-slate-800 disabled:to-slate-800 disabled:text-slate-500 cursor-pointer"
                                    >
                                      Research This Tech
                                    </button>
                                  ) : (
                                    <div className="text-[11px] text-slate-500">
                                      Prerequisites not yet met
                                    </div>
                                  )}
                                </div>
                              </div>
                            );
                          })
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default TechTreeModal;
