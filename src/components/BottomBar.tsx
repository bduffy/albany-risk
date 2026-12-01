import React from 'react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronRight,
  FlaskConical,
  ScrollText,
  Shield,
  Sparkles,
  Swords,
  Truck,
} from 'lucide-react';
import { GameState, PhaseId } from '../types/game';

export interface BottomBarProps {
  state: GameState;
  cardCount: number;
  onOpenCards: () => void;
  onOpenTechTree: () => void;
  onToggleLog: () => void;
  onNextPhase: () => void;
  onEndTurn: () => void;
}

const PHASES: Array<{ id: PhaseId; label: string; icon: React.ReactNode }> = [
  { id: 'deploy', label: 'I. Deploy & Build', icon: <Shield className="h-3.5 w-3.5" /> },
  { id: 'campaign', label: 'II. Campaign', icon: <Swords className="h-3.5 w-3.5" /> },
  { id: 'fortify', label: 'III. Fortify', icon: <Truck className="h-3.5 w-3.5" /> },
];

export function BottomBar({
  state,
  cardCount,
  onOpenCards,
  onOpenTechTree,
  onToggleLog,
  onNextPhase,
  onEndTurn,
}: BottomBarProps) {
  const currentPlayer = state.players[state.currentPlayerIndex] ?? state.players[0];
  const isHumanTurn = !currentPlayer.isAI && !state.winner && !state.pendingHotseatPlayerId;
  const blockedByAdvance = state.pendingAdvance !== null;
  const canAdvancePhase = isHumanTurn && !blockedByAdvance;

  const getGuidanceText = (): string => {
    if (state.winner) {
      return 'Campaign concluded — inspect final map or review victory summary.';
    }
    if (currentPlayer.isAI) {
      return `${currentPlayer.name} is executing turn orders...`;
    }
    if (state.pendingAdvance) {
      return 'Resolve troop advance into conquered territory before continuing.';
    }
    if (state.phase === 'deploy') {
      if (currentPlayer.reinforcementsRemaining > 0) {
        return `${currentPlayer.reinforcementsRemaining} troop(s) ready to deploy • Click an owned territory to deploy or build.`;
      }
      return 'All reinforcements deployed • Build improvements or advance to Campaign.';
    }
    if (state.phase === 'campaign') {
      return 'Select an owned territory (2+ troops), then click an adjacent enemy to attack.';
    }
    if (currentPlayer.fortifiesRemaining > 0) {
      return `${currentPlayer.fortifiesRemaining} fortify move(s) remaining • Select source & destination owned territories.`;
    }
    return 'Fortify complete • End turn to collect next round yields.';
  };

  const currentPhaseIdx = PHASES.findIndex((p) => p.id === state.phase);

  return (
    <footer className="panel-brass flex flex-wrap items-center justify-between gap-3 border-x-0 border-b-0 px-4 py-2 text-slate-100 shadow-[0_-4px_20px_rgba(0,0,0,0.45)]">
      {/* Left: Tactile 3-Stage Campaign Ribbon & Guidance */}
      <div className="flex flex-wrap items-center gap-3 min-w-0">
        <div
          className="flex items-center rounded-xl border border-[#c89b3c]/35 bg-slate-950/85 p-1 shadow-inner"
          aria-label="Turn Phase Ribbon"
        >
          {PHASES.map((phase, idx) => {
            const isActive = state.phase === phase.id;
            const isPast = idx < currentPhaseIdx;
            return (
              <React.Fragment key={phase.id}>
                <div
                  className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs transition-all ${
                    isActive
                      ? 'border border-[#f5dc93]/60 bg-gradient-to-b from-[#e4ba57] to-[#b58428] font-display font-extrabold text-slate-950 shadow-[0_0_14px_rgba(200,155,60,0.42)]'
                      : isPast
                        ? 'border border-emerald-500/30 bg-emerald-950/35 font-semibold text-emerald-300'
                        : 'border border-transparent font-medium text-slate-400'
                  }`}
                >
                  {isPast ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : phase.icon}
                  <span>{phase.label}</span>
                </div>

                {idx < PHASES.length - 1 && (
                  <div className="mx-0.5 flex items-center text-[#c89b3c]/55" aria-hidden="true">
                    <span className="hidden sm:inline-block h-px w-2 bg-[#c89b3c]/40" />
                    <ChevronRight className="h-3.5 w-3.5" />
                  </div>
                )}
              </React.Fragment>
            );
          })}
        </div>

        <p className="font-serif-atlas text-xs sm:text-[13px] italic text-amber-100/80 truncate max-w-md lg:max-w-lg tabular-nums">
          {getGuidanceText()}
        </p>
      </div>

      {/* Right: Drawer/Modal Triggers & High-Craft Turn Controls */}
      <div className="flex items-center gap-2 ml-auto">
        <button
          type="button"
          onClick={onOpenTechTree}
          className="flex items-center gap-1.5 rounded-lg border border-[#c89b3c]/30 bg-slate-950/75 px-3 py-1.5 text-xs font-semibold text-sky-200 hover:border-sky-400/60 hover:bg-slate-800/90 transition-colors cursor-pointer"
        >
          <FlaskConical className="h-3.5 w-3.5 text-sky-400" />
          <span>Tech Tree</span>
        </button>

        {/* Civic Cards Button with Wax-Seal / Foil Badge */}
        <button
          type="button"
          onClick={onOpenCards}
          className={`flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
            cardCount > 0
              ? 'border-[#c89b3c]/60 bg-gradient-to-b from-amber-950/55 to-slate-950/85 text-amber-100 hover:border-[#e4ba57] shadow-sm'
              : 'border-[#c89b3c]/25 bg-slate-950/75 text-slate-300 hover:border-slate-500 hover:bg-slate-800/90'
          }`}
        >
          <Sparkles className="h-3.5 w-3.5 text-[#e2bc63]" />
          <span>Civic Cards</span>
          <span
            key={cardCount}
            className={`flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[10px] font-extrabold tabular-nums transition-transform ${
              cardCount > 0
                ? 'animate-badge-pop border border-[#f5dc93]/80 bg-gradient-to-br from-rose-600 via-red-700 to-rose-900 text-[#fef3c7] shadow-[0_1px_6px_rgba(190,18,60,0.65)]'
                : 'border border-slate-600 bg-slate-800 text-slate-400'
            }`}
          >
            {cardCount}
          </span>
        </button>

        <button
          type="button"
          onClick={onToggleLog}
          className="flex items-center gap-1.5 rounded-lg border border-[#c89b3c]/30 bg-slate-950/75 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-[#c89b3c]/60 hover:bg-slate-800/90 transition-colors cursor-pointer"
        >
          <ScrollText className="h-3.5 w-3.5 text-[#c89b3c]" />
          <span>Log</span>
          <span className="text-[10px] text-slate-400 tabular-nums">({state.log.length})</span>
        </button>

        <div className="mx-1 h-5 w-px bg-[#c89b3c]/30" />

        {state.phase !== 'fortify' && (
          <button
            type="button"
            disabled={!canAdvancePhase}
            onClick={onNextPhase}
            className="flex items-center gap-1.5 rounded-lg border border-[#f5dc93]/60 bg-gradient-to-b from-[#e4ba57] via-[#c89b3c] to-[#a67921] px-3.5 py-1.5 font-display text-xs font-extrabold tracking-wide text-slate-950 shadow-[0_2px_12px_rgba(200,155,60,0.3)] hover:from-[#f0ca6d] hover:to-[#b88727] disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
          >
            <span>{state.phase === 'deploy' ? 'To Campaign' : 'To Fortify'}</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        )}

        <button
          type="button"
          disabled={!canAdvancePhase}
          onClick={onEndTurn}
          className={`flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 font-display text-xs font-extrabold tracking-wide transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
            state.phase === 'fortify'
              ? 'border border-emerald-200/60 bg-gradient-to-b from-emerald-400 to-emerald-600 text-slate-950 shadow-[0_2px_14px_rgba(16,185,129,0.38)] hover:from-emerald-300 hover:to-emerald-500'
              : 'border border-[#c89b3c]/40 bg-slate-900/90 text-[#f4ede0] hover:border-[#c89b3c] hover:bg-slate-800'
          }`}
        >
          <CheckCircle2 className="h-3.5 w-3.5" />
          <span>End Turn</span>
        </button>
      </div>
    </footer>
  );
}

export default BottomBar;
