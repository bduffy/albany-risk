import React from 'react';
import { ArrowRight, Crown, Users } from 'lucide-react';
import { FACTIONS } from '../data/factions';
import { TERRITORIES } from '../data/territories';
import { GameState } from '../types/game';
import { FactionCrest } from './FactionCrest';

export interface HotseatOverlayProps {
  state: GameState;
  onDismiss: () => void;
}

export const HotseatOverlay: React.FC<HotseatOverlayProps> = ({ state, onDismiss }) => {
  if (!state.pendingHotseatPlayerId || state.winner) {
    return null;
  }

  const player = state.players.find((p) => p.id === state.pendingHotseatPlayerId);
  if (!player) {
    return null;
  }

  const faction = FACTIONS[player.factionId];
  const capital = TERRITORIES[player.capitalId];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/95 backdrop-blur-md p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="hotseat-title"
    >
      <div className="panel-brass animate-modal-rise relative w-full max-w-md overflow-hidden rounded-2xl border border-amber-500/45 p-8 text-center shadow-2xl">
        {/* Top brass heraldic rule */}
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-transparent via-amber-400 to-transparent opacity-80"
        />

        {/* Brass corner flourishes */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 border-l-2 border-t-2 border-amber-400/50"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute right-3.5 top-3.5 h-4 w-4 border-r-2 border-t-2 border-amber-400/50"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute bottom-3.5 left-3.5 h-4 w-4 border-b-2 border-l-2 border-amber-400/50"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute bottom-3.5 right-3.5 h-4 w-4 border-b-2 border-r-2 border-amber-400/50"
        />

        {/* Large FactionCrest Shield */}
        <div className="mx-auto mb-4 flex justify-center">
          <div className="relative inline-flex items-center justify-center rounded-full border border-amber-400/40 bg-slate-950/80 p-3 shadow-[0_0_28px_rgba(200,155,60,0.25)]">
            <FactionCrest factionId={player.factionId} size={74} showFrame />
          </div>
        </div>

        <div className="flex items-center justify-center gap-2 text-[11px] font-bold uppercase tracking-[0.22em] text-amber-300">
          <span className="h-px w-6 bg-amber-500/40" />
          <span>Turn {state.turn} • Pass Device</span>
          <span className="h-px w-6 bg-amber-500/40" />
        </div>

        <h2
          id="hotseat-title"
          className="mt-2 font-display text-3xl font-bold text-slate-100 drop-shadow"
        >
          {player.name}
        </h2>

        <div
          className="mt-2.5 inline-flex items-center gap-2 rounded-full px-3.5 py-1 text-xs font-semibold shadow-sm"
          style={{
            backgroundColor: `${faction.color}25`,
            color: faction.lightFill,
            border: `1px solid ${faction.color}70`,
          }}
        >
          <span
            className="h-2.5 w-2.5 rounded-full"
            style={{ backgroundColor: faction.color }}
          />
          {faction.name}
        </div>

        <p className="font-serif-atlas mt-3 text-base italic text-slate-300">
          “{faction.motto}”
        </p>

        <div className="mt-5 grid grid-cols-2 gap-2.5 rounded-xl border border-amber-500/20 bg-slate-950/70 px-4 py-3 text-xs">
          <div className="flex flex-col items-center border-r border-slate-800 pr-2">
            <span className="flex items-center gap-1 text-[10px] uppercase tracking-wider text-slate-400">
              <Crown className="h-3 w-3 text-amber-400" />
              Capital
            </span>
            <span className="mt-0.5 font-semibold text-slate-100">{capital.name}</span>
          </div>
          <div className="flex flex-col items-center pl-2">
            <span className="flex items-center gap-1 text-[10px] uppercase tracking-wider text-slate-400">
              <Users className="h-3 w-3 text-amber-400" />
              Reinforcements
            </span>
            <span className="mt-0.5 font-bold text-amber-300 tabular-nums">
              +{player.reinforcementsRemaining} troops
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={onDismiss}
          autoFocus
          className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-amber-400 to-amber-500 px-5 py-3 text-sm font-bold text-slate-950 shadow-lg transition hover:brightness-105 active:scale-[0.99] cursor-pointer"
        >
          <span>Begin Turn — {player.name}</span>
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};

export default HotseatOverlay;
