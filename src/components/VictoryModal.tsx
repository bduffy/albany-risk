import React, { useId, useState } from 'react';
import {
  Trophy,
  Download,
  RotateCcw,
  Eye,
  Check,
  Crown,
  FlaskConical,
  Landmark,
  Swords,
} from 'lucide-react';
import { FACTIONS } from '../data/factions';
import { TERRITORY_LIST } from '../data/territories';
import { calculatePlayerIncome, getPlayerTerritories } from '../engine/economy';
import { GameState, VictoryType } from '../types/game';
import { FactionCrest } from './FactionCrest';

export interface VictoryModalProps {
  state: GameState;
  onExportSave: () => string;
  onPlayAgain: () => void;
}

const VICTORY_DETAILS: Record<
  VictoryType,
  { title: string; subtitle: string; icon: React.ReactNode; badgeClass: string }
> = {
  domination: {
    title: 'Territorial Domination',
    subtitle: 'Secured commanding control across the Capital Region.',
    icon: <Crown className="h-7 w-7 text-amber-200" />,
    badgeClass: 'border-amber-400/50 bg-amber-500/15 text-amber-200',
  },
  elimination: {
    title: 'Total Supremacy',
    subtitle: 'Outlasted and conquered every rival faction in the region.',
    icon: <Swords className="h-7 w-7 text-rose-200" />,
    badgeClass: 'border-rose-400/50 bg-rose-500/15 text-rose-200',
  },
  science: {
    title: 'Innovation Victory',
    subtitle: 'Completed the Capital Region Renaissance and defended the Capital.',
    icon: <FlaskConical className="h-7 w-7 text-cyan-200" />,
    badgeClass: 'border-cyan-400/50 bg-cyan-500/15 text-cyan-200',
  },
  civic: {
    title: 'Civic Golden Age',
    subtitle: 'Achieved 12+ Civic Stars through regional stewardship and landmarks.',
    icon: <Landmark className="h-7 w-7 text-emerald-200" />,
    badgeClass: 'border-emerald-400/50 bg-emerald-500/15 text-emerald-200',
  },
};

export const VictoryModal: React.FC<VictoryModalProps> = ({
  state,
  onExportSave,
  onPlayAgain,
}) => {
  const [minimized, setMinimized] = useState(false);
  const [exported, setExported] = useState(false);
  const medallionId = useId().replace(/:/g, '');

  if (!state.winner) {
    return null;
  }

  const winner = state.players.find((p) => p.id === state.winner!.playerId);
  if (!winner) {
    return null;
  }

  const faction = FACTIONS[winner.factionId];
  const details = VICTORY_DETAILS[state.winner.type];

  const handleDownloadExport = () => {
    const json = onExportSave();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `capital-region-turn-${state.turn}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setExported(true);
    setTimeout(() => setExported(false), 2500);
  };

  if (minimized) {
    return (
      <div className="fixed bottom-20 right-4 z-40">
        <button
          type="button"
          onClick={() => setMinimized(false)}
          className="panel-brass inline-flex items-center gap-2 rounded-xl border border-amber-400/60 px-4 py-2.5 text-xs font-bold text-amber-200 shadow-2xl hover:brightness-110 cursor-pointer"
        >
          <Trophy className="h-4 w-4 text-amber-400" />
          Victory: {winner.name} (Click to reopen)
        </button>
      </div>
    );
  }

  const standings = [...state.players].sort((a, b) => {
    if (a.id === winner.id) return -1;
    if (b.id === winner.id) return 1;
    if (a.eliminated !== b.eliminated) return a.eliminated ? 1 : -1;
    return getPlayerTerritories(state, b.id).length - getPlayerTerritories(state, a.id).length;
  });

  const maxTroops = Math.max(
    1,
    ...standings.map((p) =>
      TERRITORY_LIST.filter((t) => state.territories[t.id].ownerId === p.id).reduce(
        (sum, t) => sum + state.territories[t.id].troops,
        0
      )
    )
  );
  const totalTerritories = TERRITORY_LIST.length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="victory-heading"
    >
      <div className="panel-brass animate-modal-rise flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-amber-400/50 shadow-2xl">
        {/* Ceremonial Heraldic Banner */}
        <div className="relative border-b border-amber-500/30 bg-gradient-to-b from-amber-500/15 via-slate-900/95 to-slate-950 px-6 py-6 text-center">
          <div
            aria-hidden="true"
            className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-transparent via-amber-400 to-transparent"
          />

          <div className="mx-auto mb-3 flex items-center justify-center gap-4">
            <FactionCrest factionId={winner.factionId} size={64} showFrame />

            {/* Victory Trophy Medallion */}
            <div className="relative flex h-16 w-16 items-center justify-center">
              <svg
                width="64"
                height="64"
                viewBox="0 0 64 64"
                className="absolute inset-0"
                aria-hidden="true"
              >
                <defs>
                  <linearGradient id={`medallion-rim-${medallionId}`} x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#fde68a" />
                    <stop offset="50%" stopColor="#c89b3c" />
                    <stop offset="100%" stopColor="#78350f" />
                  </linearGradient>
                  <radialGradient id={`medallion-core-${medallionId}`} cx="50%" cy="35%" r="65%">
                    <stop offset="0%" stopColor="#334155" />
                    <stop offset="100%" stopColor="#0f172a" />
                  </radialGradient>
                </defs>
                <circle
                  cx="32"
                  cy="32"
                  r="30"
                  fill={`url(#medallion-core-${medallionId})`}
                  stroke={`url(#medallion-rim-${medallionId})`}
                  strokeWidth="3"
                />
                <circle
                  cx="32"
                  cy="32"
                  r="24"
                  fill="none"
                  stroke="#fbbf24"
                  strokeOpacity="0.45"
                  strokeDasharray="2 3"
                  strokeWidth="1"
                />
              </svg>
              <div className="relative z-10">{details.icon}</div>
            </div>
          </div>

          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-0.5 text-xs font-bold uppercase tracking-wider ${details.badgeClass}`}
          >
            <Trophy className="h-3.5 w-3.5" />
            {details.title} • Turn {state.winner.turn}
          </span>

          <h2
            id="victory-heading"
            className="mt-3 font-display text-3xl font-bold text-slate-100 drop-shadow"
          >
            {winner.name} Prevails!
          </h2>

          <p className="font-serif-atlas mt-1 text-base italic" style={{ color: faction.lightFill }}>
            {faction.name} — “{faction.motto}”
          </p>
          <p className="mt-1.5 text-xs text-slate-400">{details.subtitle}</p>
        </div>

        {/* Standings Table with Stat Bars */}
        <div className="flex-1 overflow-y-auto p-6">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-display text-xs font-bold uppercase tracking-wider text-amber-300/90">
              Final Campaign Standings
            </h3>
            <span className="text-[11px] text-slate-400 tabular-nums">
              {totalTerritories} Total Territories
            </span>
          </div>
          <div className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-950/70">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-800 text-[11px] uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="px-4 py-2.5">Faction / Player</th>
                  <th className="px-3 py-2.5 text-right">Territories</th>
                  <th className="px-3 py-2.5 text-right">Troops</th>
                  <th className="px-3 py-2.5 text-right">Civic Stars</th>
                  <th className="px-3 py-2.5 text-right">Techs</th>
                  <th className="px-4 py-2.5 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {standings.map((p) => {
                  const pFaction = FACTIONS[p.factionId];
                  const owned = getPlayerTerritories(state, p.id);
                  const troops = TERRITORY_LIST.filter(
                    (t) => state.territories[t.id].ownerId === p.id
                  ).reduce((sum, t) => sum + state.territories[t.id].troops, 0);
                  const income = calculatePlayerIncome(state, p.id);
                  const isWinner = p.id === winner.id;
                  const territoryPct = Math.round((owned.length / totalTerritories) * 100);
                  const troopPct = Math.round((troops / maxTroops) * 100);

                  return (
                    <tr
                      key={p.id}
                      className={isWinner ? 'bg-amber-500/10' : ''}
                    >
                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-2.5">
                          <FactionCrest factionId={p.factionId} size={28} showFrame />
                          <div>
                            <div className="flex items-center gap-1.5 font-semibold text-slate-100">
                              <span>{p.name}</span>
                              {isWinner && <Crown className="h-3.5 w-3.5 text-amber-400" />}
                            </div>
                            <div className="text-[11px] text-slate-400">{pFaction.name}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-right font-semibold text-slate-200 tabular-nums">
                        <div>{owned.length}</div>
                        <div className="ml-auto mt-1 h-1 w-14 overflow-hidden rounded-full bg-slate-800">
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${territoryPct}%`,
                              backgroundColor: pFaction.color,
                            }}
                          />
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-right text-slate-300 tabular-nums">
                        <div>{troops}</div>
                        <div className="ml-auto mt-1 h-1 w-14 overflow-hidden rounded-full bg-slate-800">
                          <div
                            className="h-full rounded-full bg-sky-400/80"
                            style={{ width: `${troopPct}%` }}
                          />
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-right font-semibold text-amber-300 tabular-nums">
                        {income.civicStars}
                      </td>
                      <td className="px-3 py-2.5 text-right font-semibold text-cyan-300 tabular-nums">
                        {p.unlockedTechs.length}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        {isWinner ? (
                          <span className="rounded-full border border-amber-400/50 bg-amber-500/20 px-2.5 py-0.5 text-[10px] font-bold text-amber-200">
                            VICTOR
                          </span>
                        ) : p.eliminated ? (
                          <span className="rounded-full bg-slate-800 px-2 py-0.5 text-[10px] font-medium text-slate-500">
                            Eliminated
                          </span>
                        ) : (
                          <span className="rounded-full bg-slate-800 px-2 py-0.5 text-[10px] font-medium text-slate-300">
                            Active
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-amber-500/20 bg-slate-950/80 px-6 py-4">
          <button
            type="button"
            onClick={() => setMinimized(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-semibold text-slate-200 transition hover:bg-slate-700 cursor-pointer"
          >
            <Eye className="h-4 w-4" />
            Inspect Map
          </button>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleDownloadExport}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-semibold text-slate-200 transition hover:bg-slate-700 cursor-pointer"
            >
              {exported ? (
                <>
                  <Check className="h-4 w-4 text-emerald-400" />
                  Exported JSON
                </>
              ) : (
                <>
                  <Download className="h-4 w-4" />
                  Export Save
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onPlayAgain}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-b from-amber-400 to-amber-500 px-5 py-2 text-xs font-bold text-slate-950 shadow-md transition hover:brightness-105 cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" />
              Play Again
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default VictoryModal;
