import React, { useMemo, useState } from 'react';
import { X, Sparkles, Swords, Coins, Landmark, MapPin, Play } from 'lucide-react';
import { CARDS } from '../data/cards';
import { FACTIONS } from '../data/factions';
import { TERRITORIES } from '../data/territories';
import { getPlayerTerritories } from '../engine/economy';
import { CardDefinition, GameState, TerritoryId } from '../types/game';
import { FactionCrest } from './FactionCrest';

export interface CardHandDrawerProps {
  isOpen: boolean;
  state: GameState;
  selectedTerritoryId: TerritoryId | null;
  isInteractive: boolean;
  onClose: () => void;
  onPlayCard: (cardIndex: number, targetTerritoryId?: TerritoryId) => void;
}

const CATEGORY_STYLE: Record<
  CardDefinition['category'],
  {
    label: string;
    bannerClass: string;
    emblemClass: string;
    cornerColor: string;
    icon: React.ReactNode;
  }
> = {
  military: {
    label: 'Military Decree',
    bannerClass: 'bg-gradient-to-r from-rose-900 via-red-800 to-rose-900 text-amber-100 border-b border-amber-500/40',
    emblemClass: 'border-amber-300/70 bg-rose-950 text-amber-200',
    cornerColor: 'border-rose-900/35',
    icon: <Swords className="h-3.5 w-3.5" />,
  },
  economy: {
    label: 'Economic Charter',
    bannerClass: 'bg-gradient-to-r from-amber-800 via-amber-700 to-amber-800 text-amber-50 border-b border-amber-300/50',
    emblemClass: 'border-amber-200/80 bg-amber-950 text-amber-200',
    cornerColor: 'border-amber-800/40',
    icon: <Coins className="h-3.5 w-3.5" />,
  },
  civic: {
    label: 'Civic Act',
    bannerClass: 'bg-gradient-to-r from-teal-900 via-cyan-800 to-teal-900 text-cyan-50 border-b border-amber-400/40',
    emblemClass: 'border-amber-300/70 bg-slate-900 text-cyan-200',
    cornerColor: 'border-cyan-900/35',
    icon: <Landmark className="h-3.5 w-3.5" />,
  },
};

export const CardHandDrawer: React.FC<CardHandDrawerProps> = ({
  isOpen,
  state,
  selectedTerritoryId,
  isInteractive,
  onClose,
  onPlayCard,
}) => {
  const activePlayer = state.players[state.currentPlayerIndex];
  const ownedTerritories = useMemo(
    () => (activePlayer ? getPlayerTerritories(state, activePlayer.id) : []),
    [state, activePlayer]
  );

  const defaultTarget = useMemo(() => {
    if (selectedTerritoryId && ownedTerritories.includes(selectedTerritoryId)) {
      return selectedTerritoryId;
    }
    if (activePlayer && ownedTerritories.includes(activePlayer.capitalId)) {
      return activePlayer.capitalId;
    }
    return ownedTerritories[0] ?? '';
  }, [selectedTerritoryId, ownedTerritories, activePlayer]);

  const [targetsByIndex, setTargetsByIndex] = useState<Record<number, TerritoryId>>({});

  if (!isOpen || !activePlayer) {
    return null;
  }

  const faction = FACTIONS[activePlayer.factionId];
  const canPlayNow =
    isInteractive &&
    !activePlayer.isAI &&
    !state.winner &&
    !state.pendingHotseatPlayerId &&
    state.pendingAdvance === null;

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-slate-950/65 backdrop-blur-[2px]">
      <div className="panel-brass animate-modal-rise flex h-full w-full max-w-md flex-col border-l border-amber-500/35 shadow-2xl">
        <div className="flex items-center justify-between border-b border-amber-500/25 bg-slate-950/75 px-5 py-4">
          <div className="flex items-center gap-3">
            <FactionCrest factionId={activePlayer.factionId} size={36} showFrame />
            <div>
              <h2 className="font-display text-lg font-bold text-slate-100">
                Civic & Event Cards
              </h2>
              <p className="text-xs text-slate-400">
                {activePlayer.name} •{' '}
                <span className="font-semibold text-amber-300 tabular-nums">
                  {activePlayer.cards.length}/5
                </span>{' '}
                in hand
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-700/80 bg-slate-900 p-1.5 text-slate-400 transition hover:border-amber-500/50 hover:bg-slate-800 hover:text-slate-100 cursor-pointer"
            aria-label="Close card hand"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="border-b border-slate-800 bg-slate-950/60 px-5 py-3 text-xs text-slate-300 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span>Conquer a territory during Campaign to draw 1 card at End Turn.</span>
            <span
              className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${
                activePlayer.conqueredThisTurn
                  ? 'border-emerald-400/40 bg-emerald-500/20 text-emerald-300'
                  : 'border-slate-700 bg-slate-800 text-slate-400'
              }`}
            >
              {activePlayer.conqueredThisTurn ? 'Card Earned' : 'No Conquest Yet'}
            </span>
          </div>
          {activePlayer.factionId === 'hudson_artisans' && (
            <div className="text-[11px] font-medium text-amber-300">
              {faction.name} bonus: +50% Gold and Science yields from cards!
            </div>
          )}
          {state.pendingAdvance && (
            <div className="text-[11px] font-medium text-rose-300">
              Resolve pending troop advance before playing cards.
            </div>
          )}
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {activePlayer.cards.length === 0 ? (
            <div className="rounded-xl border border-dashed border-amber-500/25 bg-slate-950/40 p-8 text-center">
              <Sparkles className="mx-auto mb-2 h-6 w-6 text-amber-400/70" />
              <p className="font-display text-sm font-bold text-slate-200">No cards in hand</p>
              <p className="mt-1 text-xs text-slate-400">
                Capture at least one territory during your Campaign phase to earn a card at the end of your turn.
              </p>
            </div>
          ) : (
            activePlayer.cards.map((cardId, idx) => {
              const card = CARDS[cardId];
              const style = CATEGORY_STYLE[card.category];
              const chosenTarget =
                targetsByIndex[idx] && ownedTerritories.includes(targetsByIndex[idx])
                  ? targetsByIndex[idx]
                  : (defaultTarget as TerritoryId | '');

              const needsTargetMissing = card.needsTargetTerritory && !chosenTarget;

              return (
                <div
                  key={`${cardId}-${idx}`}
                  className="parchment-card group relative overflow-hidden rounded-xl border border-amber-700/45 shadow-lg transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_12px_28px_rgba(0,0,0,0.45)]"
                >
                  {/* Colored Category Header Banner */}
                  <div className={`flex items-center justify-between px-4 py-2 ${style.bannerClass}`}>
                    <div className="flex items-center gap-2">
                      <span
                        className={`inline-flex h-6 w-6 items-center justify-center rounded-full border shadow-sm ${style.emblemClass}`}
                      >
                        {style.icon}
                      </span>
                      <span className="font-display text-[11px] font-bold uppercase tracking-widest">
                        {style.label}
                      </span>
                    </div>
                    <span className="font-serif-atlas text-[11px] italic opacity-85">
                      No. {idx + 1}
                    </span>
                  </div>

                  {/* Card Body with Ornate Corner Accents */}
                  <div className="relative p-4 text-slate-900">
                    {/* Corner Accents */}
                    <span
                      aria-hidden="true"
                      className={`pointer-events-none absolute left-2 top-2 h-3 w-3 border-l-2 border-t-2 ${style.cornerColor}`}
                    />
                    <span
                      aria-hidden="true"
                      className={`pointer-events-none absolute right-2 top-2 h-3 w-3 border-r-2 border-t-2 ${style.cornerColor}`}
                    />
                    <span
                      aria-hidden="true"
                      className={`pointer-events-none absolute bottom-2 left-2 h-3 w-3 border-b-2 border-l-2 ${style.cornerColor}`}
                    />
                    <span
                      aria-hidden="true"
                      className={`pointer-events-none absolute bottom-2 right-2 h-3 w-3 border-b-2 border-r-2 ${style.cornerColor}`}
                    />

                    <div className="px-1">
                      <h3 className="font-display text-base font-bold text-slate-900">
                        {card.name}
                      </h3>
                      <p className="font-serif-atlas mt-1.5 text-[13px] leading-snug text-slate-800">
                        {card.description}
                      </p>
                    </div>

                    {card.needsTargetTerritory && (
                      <div className="mt-3 px-1">
                        <label className="mb-1 flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-slate-700">
                          <MapPin className="h-3 w-3 text-amber-700" />
                          Target Owned Territory
                        </label>
                        <select
                          value={chosenTarget}
                          onChange={(e) =>
                            setTargetsByIndex((prev) => ({
                              ...prev,
                              [idx]: e.target.value as TerritoryId,
                            }))
                          }
                          disabled={!canPlayNow || ownedTerritories.length === 0}
                          className="w-full rounded-lg border border-amber-800/35 bg-amber-50/90 px-2.5 py-1.5 text-xs font-medium text-slate-900 focus:border-amber-700 focus:outline-none"
                        >
                          {ownedTerritories.map((tid) => (
                            <option key={tid} value={tid}>
                              {TERRITORIES[tid].name} ({state.territories[tid].troops} troops)
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    <div className="mt-3.5 flex items-center justify-end px-1">
                      <button
                        type="button"
                        disabled={!canPlayNow || needsTargetMissing}
                        onClick={() =>
                          onPlayCard(
                            idx,
                            card.needsTargetTerritory ? (chosenTarget as TerritoryId) : undefined
                          )
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg border border-amber-700/60 bg-gradient-to-b from-amber-500 to-amber-600 px-3.5 py-1.5 text-xs font-bold text-slate-950 shadow-sm transition hover:brightness-105 disabled:cursor-not-allowed disabled:border-slate-400/50 disabled:from-slate-400/50 disabled:to-slate-400/50 disabled:text-slate-700 cursor-pointer"
                      >
                        <Play className="h-3.5 w-3.5" />
                        Play Card
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};

export default CardHandDrawer;
