import React from 'react';
import {
  Bot,
  Coins,
  Crown,
  FlaskConical,
  Hammer,
  Home,
  Layers,
  MapPin,
  Shield,
  Sparkles,
  Swords,
  User,
  Zap,
} from 'lucide-react';
import { FACTIONS } from '../data/factions';
import { TECHS } from '../data/techs';
import { calculatePlayerIncome, getPlayerEra, getPlayerTerritories } from '../engine/economy';
import { CIVIC_STAR_GOAL, getDominationTargetCount } from '../engine/victory';
import { AISpeed, EraId, GameState, MapOverlayMode, PhaseId } from '../types/game';
import { FactionCrest } from './FactionCrest';

export interface TopHudProps {
  state: GameState;
  overlayMode: MapOverlayMode;
  aiSpeed: AISpeed;
  onChangeOverlay: (mode: MapOverlayMode) => void;
  onChangeAiSpeed: (speed: AISpeed) => void;
  onOpenTechTree: () => void;
  onReturnToSetup: () => void;
}

const OVERLAY_OPTIONS: Array<{ id: MapOverlayMode; label: string }> = [
  { id: 'political', label: 'Political' },
  { id: 'regions', label: 'Regions' },
  { id: 'terrain', label: 'Terrain' },
  { id: 'corridors', label: 'Corridors' },
];

const AI_SPEED_OPTIONS: Array<{ id: AISpeed; label: string }> = [
  { id: 'normal', label: '1x' },
  { id: 'fast', label: '3x' },
  { id: 'instant', label: 'Instant' },
];

const ERA_META: Record<EraId, { roman: string; name: string; ringClass: string }> = {
  1: {
    roman: 'I',
    name: 'Fort Orange',
    ringClass: 'border-amber-400/60 bg-amber-950/60 text-amber-200',
  },
  2: {
    roman: 'II',
    name: 'Erie Canal',
    ringClass: 'border-sky-400/60 bg-sky-950/60 text-sky-200',
  },
  3: {
    roman: 'III',
    name: 'Tech Valley',
    ringClass: 'border-purple-400/60 bg-purple-950/60 text-purple-200',
  },
};

const PHASE_META: Record<PhaseId, { label: string; badgeClass: string; icon: React.ReactNode }> = {
  deploy: {
    label: 'Deploy & Build',
    badgeClass: 'bg-amber-500/15 text-amber-200 border-amber-500/45',
    icon: <Shield className="h-3.5 w-3.5 text-amber-300" />,
  },
  campaign: {
    label: 'Campaign',
    badgeClass: 'bg-rose-500/15 text-rose-200 border-rose-500/45',
    icon: <Swords className="h-3.5 w-3.5 text-rose-300" />,
  },
  fortify: {
    label: 'Fortify',
    badgeClass: 'bg-sky-500/15 text-sky-200 border-sky-500/45',
    icon: <MapPin className="h-3.5 w-3.5 text-sky-300" />,
  },
};

const TECH_SEGMENTS = 8;

export function TopHud({
  state,
  overlayMode,
  aiSpeed,
  onChangeOverlay,
  onChangeAiSpeed,
  onOpenTechTree,
  onReturnToSetup,
}: TopHudProps) {
  const currentPlayer = state.players[state.currentPlayerIndex] ?? state.players[0];
  const faction = FACTIONS[currentPlayer.factionId];
  const income = calculatePlayerIncome(state, currentPlayer.id);
  const ownedCount = getPlayerTerritories(state, currentPlayer.id).length;
  const domTarget = getDominationTargetCount(state);
  const era = getPlayerEra(currentPlayer);
  const eraInfo = ERA_META[era];
  const activeTech = currentPlayer.activeTechId ? TECHS[currentPlayer.activeTechId] : null;
  const phaseInfo = PHASE_META[state.phase];

  const techRatio = activeTech
    ? Math.max(0, Math.min(1, currentPlayer.techProgress / Math.max(1, activeTech.cost)))
    : 0;
  const filledTechSegments = Math.round(techRatio * TECH_SEGMENTS);

  const domPercent = Math.max(0, Math.min(100, Math.round((ownedCount / Math.max(1, domTarget)) * 100)));
  const civicPercent = Math.max(
    0,
    Math.min(100, Math.round((income.civicStars / Math.max(1, CIVIC_STAR_GOAL)) * 100))
  );

  return (
    <header className="panel-brass flex flex-wrap items-center justify-between gap-2 border-x-0 border-t-0 px-3 py-1.5 text-slate-100 shadow-lg">
      {/* Left: Brand, Turn, Active Commander Crest & Phase */}
      <div className="flex items-center gap-2.5">
        <div className="hidden xl:flex flex-col leading-tight pr-2.5 border-r border-[#c89b3c]/25">
          <span className="font-display text-sm font-extrabold tracking-[0.12em] text-[#e2bc63]">
            CONFLUENCE
          </span>
          <span className="font-serif-atlas text-[11px] italic text-slate-400">
            Capital District Atlas
          </span>
        </div>

        <div className="flex items-center gap-2 rounded-lg border border-[#c89b3c]/35 bg-slate-950/75 px-2.5 py-1 shadow-inner">
          <span className="rounded border border-[#c89b3c]/40 bg-[#c89b3c]/15 px-1.5 py-0.5 font-display text-[11px] font-bold text-[#f3d17a] tabular-nums">
            T{state.turn}
          </span>

          <FactionCrest factionId={currentPlayer.factionId} size={30} showFrame />

          <div className="flex flex-col leading-tight">
            <div className="flex items-center gap-1.5">
              {currentPlayer.isAI ? (
                <Bot className="h-3.5 w-3.5 text-sky-400" />
              ) : (
                <User className="h-3.5 w-3.5 text-emerald-400" />
              )}
              <span className="text-sm font-bold text-[#f4ede0]">{currentPlayer.name}</span>
            </div>
            <span className="hidden md:inline font-serif-atlas text-[11px] italic text-slate-400">
              {faction.name}
            </span>
          </div>

          <span
            className={`ml-1 inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold ${phaseInfo.badgeClass}`}
          >
            {phaseInfo.icon}
            <span>{phaseInfo.label}</span>
          </span>
        </div>
      </div>

      {/* Center: Resources, Era Medallion, Active Tech & Victory Progress */}
      <div className="flex flex-wrap items-center gap-2 text-xs tabular-nums">
        {/* Gold */}
        <div
          className="flex items-center gap-1.5 rounded-lg border border-[#c89b3c]/30 bg-slate-950/70 px-2.5 py-1.5"
          title="Gold Treasury & Income per Turn"
        >
          <Coins className="h-3.5 w-3.5 text-amber-400" />
          <span className="font-bold text-amber-100">{currentPlayer.resources.gold}</span>
          <span className="text-emerald-400 text-[11px] font-semibold">+{income.gold}</span>
        </div>

        {/* Industry */}
        <div
          className="flex items-center gap-1.5 rounded-lg border border-[#c89b3c]/30 bg-slate-950/70 px-2.5 py-1.5"
          title="Industry Output (reduces building gold costs)"
        >
          <Hammer className="h-3.5 w-3.5 text-orange-400" />
          <span className="font-bold text-slate-100">{income.industry}/t</span>
        </div>

        {/* Era Roman-Numeral Medallion + Active Tech Button with Segmented Progress */}
        <button
          type="button"
          onClick={onOpenTechTree}
          className="group flex items-center gap-2 rounded-lg border border-sky-500/45 bg-gradient-to-b from-sky-950/65 to-slate-950/85 px-2.5 py-1 text-left hover:border-[#c89b3c]/70 hover:from-sky-900/60 transition-all cursor-pointer shadow-sm"
          title="Open Tech Tree"
        >
          {/* Era Roman-Numeral Medallion */}
          <div className="flex items-center gap-1.5 pr-2 border-r border-slate-700/80">
            <span
              className={`flex h-6 w-6 items-center justify-center rounded-full border font-display text-[11px] font-extrabold shadow-inner ${eraInfo.ringClass}`}
            >
              {eraInfo.roman}
            </span>
            <div className="hidden sm:flex flex-col leading-none">
              <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400">
                Era {eraInfo.roman}
              </span>
              <span className="font-display text-[10px] font-semibold text-[#e2bc63]">
                {eraInfo.name}
              </span>
            </div>
          </div>

          {/* Active Tech + Segmented Progress Bar */}
          <div className="flex flex-col gap-0.5 min-w-[128px] max-w-[175px]">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1 min-w-0">
                <FlaskConical className="h-3 w-3 text-sky-400 shrink-0" />
                {activeTech ? (
                  <span className="truncate text-[11px] font-semibold text-white">
                    {activeTech.name}
                  </span>
                ) : (
                  <span className="text-[11px] font-semibold text-amber-300">Select Tech</span>
                )}
              </div>
              <span className="shrink-0 text-[10px] font-bold text-sky-300">
                +{income.science}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <div className="flex flex-1 items-center gap-0.5" aria-hidden="true">
                {Array.from({ length: TECH_SEGMENTS }).map((_, idx) => (
                  <span
                    key={idx}
                    className={`h-1.5 flex-1 rounded-[1px] transition-colors ${
                      activeTech && idx < filledTechSegments
                        ? 'bg-gradient-to-r from-sky-400 to-cyan-300 shadow-[0_0_6px_rgba(56,189,248,0.45)]'
                        : 'bg-slate-800'
                    }`}
                  />
                ))}
              </div>
              {activeTech && (
                <span className="text-[10px] font-semibold text-sky-200">
                  {currentPlayer.techProgress}/{activeTech.cost}
                </span>
              )}
            </div>
          </div>
        </button>

        {/* Domination Territory Count with Mini Progress Bar */}
        <div
          className="flex flex-col justify-center gap-0.5 rounded-lg border border-[#c89b3c]/35 bg-slate-950/70 px-2.5 py-1 min-w-[82px]"
          title={`Domination Target: ${domTarget} territories (${state.config.dominationPercent}%)`}
        >
          <div className="flex items-center justify-between gap-1.5">
            <div className="flex items-center gap-1">
              <Crown className="h-3.5 w-3.5 text-[#c89b3c]" />
              <span className="font-bold text-[#f4ede0]">
                {ownedCount}/{domTarget}
              </span>
            </div>
            <span className="hidden sm:inline text-[10px] text-slate-400">Map</span>
          </div>
          <div className="h-1 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#b88628] to-[#f0ca6d] transition-all"
              style={{ width: `${domPercent}%` }}
            />
          </div>
        </div>

        {/* Civic Stars with Mini Progress Bar */}
        {state.config.enableCivVictories && (
          <div
            className="flex flex-col justify-center gap-0.5 rounded-lg border border-purple-500/35 bg-slate-950/70 px-2.5 py-1 min-w-[76px]"
            title={`Civic Stars toward Civic Victory (${CIVIC_STAR_GOAL} required)`}
          >
            <div className="flex items-center justify-between gap-1.5">
              <div className="flex items-center gap-1">
                <Sparkles className="h-3.5 w-3.5 text-purple-400" />
                <span className="font-bold text-purple-100">
                  {income.civicStars}/{CIVIC_STAR_GOAL}
                </span>
              </div>
              <span className="hidden sm:inline text-[10px] text-purple-300/75">Civic</span>
            </div>
            <div className="h-1 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full rounded-full bg-gradient-to-r from-purple-500 to-fuchsia-300 transition-all"
                style={{ width: `${civicPercent}%` }}
              />
            </div>
          </div>
        )}

        {/* Science Countdown Warning */}
        {currentPlayer.scienceCountdown !== null && (
          <div className="flex items-center gap-1 rounded-lg border border-cyan-400/60 bg-cyan-950/75 px-2.5 py-1.5 font-semibold text-cyan-200 animate-pulse">
            <FlaskConical className="h-3.5 w-3.5 text-cyan-300" />
            <span>Science Win: {currentPlayer.scienceCountdown}t</span>
          </div>
        )}
      </div>

      {/* Right: Segmented Overlay Modes, AI Speed, Return to Setup */}
      <div className="flex items-center gap-2">
        {/* Map Overlay Segmented Control */}
        <div className="flex items-center rounded-lg border border-[#c89b3c]/30 bg-slate-950/80 p-0.5 shadow-inner">
          <Layers className="mx-1.5 h-3.5 w-3.5 text-[#c89b3c] hidden sm:block" />
          {OVERLAY_OPTIONS.map((opt) => {
            const active = overlayMode === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChangeOverlay(opt.id)}
                className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-all cursor-pointer ${
                  active
                    ? 'bg-gradient-to-b from-[#e4ba57] to-[#b58428] text-slate-950 shadow-sm'
                    : 'text-slate-300 hover:text-white hover:bg-slate-800/80'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        {/* AI Speed Segmented Control */}
        <div
          className="flex items-center rounded-lg border border-[#c89b3c]/30 bg-slate-950/80 p-0.5 shadow-inner"
          title="AI Turn Pacing"
        >
          <Zap className="mx-1.5 h-3.5 w-3.5 text-amber-400 hidden sm:block" />
          {AI_SPEED_OPTIONS.map((opt) => {
            const active = aiSpeed === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChangeAiSpeed(opt.id)}
                className={`rounded-md px-2 py-1 text-[11px] font-semibold transition-all cursor-pointer ${
                  active
                    ? 'bg-gradient-to-b from-sky-500 to-sky-700 text-white shadow-sm'
                    : 'text-slate-300 hover:text-white hover:bg-slate-800/80'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        {/* Setup / Menu */}
        <button
          type="button"
          onClick={onReturnToSetup}
          className="flex items-center gap-1.5 rounded-lg border border-[#c89b3c]/35 bg-slate-900/90 px-2.5 py-1.5 text-xs font-semibold text-[#f4ede0] hover:border-[#c89b3c]/70 hover:bg-slate-800 transition-colors cursor-pointer"
          title="Return to Campaign Setup"
        >
          <Home className="h-3.5 w-3.5 text-[#c89b3c]" />
          <span className="hidden md:inline">Setup</span>
        </button>
      </div>
    </header>
  );
}

export default TopHud;
