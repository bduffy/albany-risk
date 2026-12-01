import React, { useMemo, useState } from 'react';
import {
  X,
  ScrollText,
  Swords,
  Coins,
  FlaskConical,
  Sparkles,
  Trophy,
  Info,
} from 'lucide-react';
import { FACTIONS } from '../data/factions';
import { GameState, TurnLogEntry } from '../types/game';
import { FactionCrest } from './FactionCrest';

export interface TurnLogDrawerProps {
  isOpen: boolean;
  state: GameState;
  onClose: () => void;
}

type LogFilter = 'all' | TurnLogEntry['category'];

const CATEGORY_META: Record<
  TurnLogEntry['category'],
  { label: string; colorClass: string; nodeClass: string; icon: React.ReactNode }
> = {
  combat: {
    label: 'Combat',
    colorClass: 'bg-rose-500/15 text-rose-300 border-rose-500/35',
    nodeClass: 'border-rose-400/60 bg-rose-950 text-rose-300',
    icon: <Swords className="h-3 w-3" />,
  },
  economy: {
    label: 'Economy',
    colorClass: 'bg-amber-500/15 text-amber-300 border-amber-500/35',
    nodeClass: 'border-amber-400/60 bg-amber-950 text-amber-300',
    icon: <Coins className="h-3 w-3" />,
  },
  tech: {
    label: 'Tech',
    colorClass: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/35',
    nodeClass: 'border-cyan-400/60 bg-cyan-950 text-cyan-300',
    icon: <FlaskConical className="h-3 w-3" />,
  },
  card: {
    label: 'Card',
    colorClass: 'bg-purple-500/15 text-purple-300 border-purple-500/35',
    nodeClass: 'border-purple-400/60 bg-purple-950 text-purple-300',
    icon: <Sparkles className="h-3 w-3" />,
  },
  victory: {
    label: 'Victory',
    colorClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35',
    nodeClass: 'border-emerald-400/60 bg-emerald-950 text-emerald-300',
    icon: <Trophy className="h-3 w-3" />,
  },
  system: {
    label: 'System',
    colorClass: 'bg-slate-700/50 text-slate-300 border-slate-600/50',
    nodeClass: 'border-slate-500/60 bg-slate-900 text-slate-300',
    icon: <Info className="h-3 w-3" />,
  },
};

export const TurnLogDrawer: React.FC<TurnLogDrawerProps> = ({ isOpen, state, onClose }) => {
  const [filter, setFilter] = useState<LogFilter>('all');

  const entries = useMemo(() => {
    const filtered =
      filter === 'all' ? state.log : state.log.filter((entry) => entry.category === filter);
    return [...filtered].reverse();
  }, [state.log, filter]);

  if (!isOpen) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-slate-950/65 backdrop-blur-[2px]">
      <div className="panel-brass animate-modal-rise flex h-full w-full max-w-md flex-col border-l border-amber-500/35 shadow-2xl">
        <div className="flex items-center justify-between border-b border-amber-500/25 bg-slate-950/75 px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-amber-500/40 bg-amber-500/15 text-amber-300">
              <ScrollText className="h-4.5 w-4.5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-slate-100">Campaign Chronicle</h2>
              <p className="text-xs text-slate-400">
                {state.log.length} recorded event{state.log.length === 1 ? '' : 's'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-700/80 bg-slate-900 p-1.5 text-slate-400 transition hover:border-amber-500/50 hover:bg-slate-800 hover:text-slate-100 cursor-pointer"
            aria-label="Close campaign log"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5 border-b border-slate-800 bg-slate-950/60 px-4 py-2.5">
          {(['all', 'combat', 'economy', 'tech', 'card', 'victory', 'system'] as LogFilter[]).map(
            (cat) => {
              const active = filter === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setFilter(cat)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium capitalize transition cursor-pointer ${
                    active
                      ? 'bg-gradient-to-b from-amber-400 to-amber-500 text-slate-950 font-bold shadow-sm'
                      : 'bg-slate-800/80 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  {cat}
                </button>
              );
            }
          )}
        </div>

        <div className="flex-1 overflow-y-auto p-4">
          {entries.length === 0 ? (
            <div className="rounded-xl border border-dashed border-amber-500/25 bg-slate-950/40 p-8 text-center text-sm text-slate-400">
              No chronicle entries match this filter yet.
            </div>
          ) : (
            <div className="relative pl-6 space-y-3">
              {/* Vertical chronicle timeline spine */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute left-2.5 top-2 bottom-2 w-0.5 bg-gradient-to-b from-amber-500/50 via-slate-700/70 to-transparent"
              />

              {entries.map((entry) => {
                const player = entry.playerId
                  ? state.players.find((p) => p.id === entry.playerId)
                  : null;
                const faction = player ? FACTIONS[player.factionId] : null;
                const meta = CATEGORY_META[entry.category];

                return (
                  <div key={entry.id} className="relative">
                    {/* Timeline Node */}
                    <span
                      aria-hidden="true"
                      className={`absolute -left-6 top-3 flex h-5 w-5 items-center justify-center rounded-full border shadow-sm ${meta.nodeClass}`}
                    >
                      {meta.icon}
                    </span>

                    <div className="rounded-xl border border-slate-800/90 bg-slate-950/70 p-3 text-sm transition hover:border-amber-500/30">
                      <div className="mb-1.5 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="rounded border border-amber-500/25 bg-slate-900 px-1.5 py-0.5 text-[10px] font-bold text-amber-200 tabular-nums">
                            T{entry.turn}
                          </span>
                          {player && faction && (
                            <span className="flex items-center gap-1.5 truncate text-xs font-medium text-slate-200">
                              <FactionCrest factionId={player.factionId} size={18} />
                              <span className="truncate">{player.name}</span>
                            </span>
                          )}
                        </div>
                        <span
                          className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${meta.colorClass}`}
                        >
                          {meta.label}
                        </span>
                      </div>
                      <p className="text-xs leading-relaxed text-slate-300">{entry.message}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default TurnLogDrawer;
