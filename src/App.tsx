import React, { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { BottomBar } from './components/BottomBar';
import { CardHandDrawer } from './components/CardHandDrawer';
import { HotseatOverlay } from './components/HotseatOverlay';
import { MapCanvas } from './components/MapCanvas';
import { SetupScreen } from './components/SetupScreen';
import { TechTreeModal } from './components/TechTreeModal';
import { TerritoryInspector } from './components/TerritoryInspector';
import { TopHud } from './components/TopHud';
import { TurnLogDrawer } from './components/TurnLogDrawer';
import { VictoryModal } from './components/VictoryModal';
import { TERRITORIES } from './data/territories';
import { computeNextAIAction } from './engine/ai';
import { getReachableFortifyTargets } from './engine/fortify';
import { gameReducer } from './engine/reducer';
import { createInitialGameState } from './engine/setup';
import {
  exportSaveJson,
  importSaveJson,
  loadGame,
  saveGame,
} from './storage/persistence';
import {
  AISpeed,
  BuildingId,
  GameConfig,
  GameState,
  MapOverlayMode,
  TerritoryId,
} from './types/game';

interface GameWorkspaceProps {
  initialState: GameState;
  onReturnToSetup: () => void;
}

const MAX_AI_ACTIONS_PER_TURN = 80;

const GameWorkspace: React.FC<GameWorkspaceProps> = ({
  initialState,
  onReturnToSetup,
}) => {
  const [state, dispatch] = useReducer(gameReducer, initialState);

  const [selectedTerritoryId, setSelectedTerritoryId] = useState<TerritoryId | null>(() => {
    const firstPlayer = initialState.players[initialState.currentPlayerIndex];
    return firstPlayer ? firstPlayer.capitalId : null;
  });
  const [targetTerritoryId, setTargetTerritoryId] = useState<TerritoryId | null>(null);
  const [overlayMode, setOverlayMode] = useState<MapOverlayMode>('political');
  const [aiSpeed, setAiSpeed] = useState<AISpeed>('normal');
  const [showTechTree, setShowTechTree] = useState(false);
  const [showCards, setShowCards] = useState(false);
  const [showLog, setShowLog] = useState(false);

  const aiTurnGuardRef = useRef<{ key: string; count: number }>({ key: '', count: 0 });

  const activePlayer = state.players[state.currentPlayerIndex];
  const isHumanInteractive =
    Boolean(activePlayer) &&
    !activePlayer.isAI &&
    !state.winner &&
    !state.pendingHotseatPlayerId;

  // Auto-save active state to localStorage
  useEffect(() => {
    saveGame(state);
  }, [state]);

  // Keep selection synced when a capture requires troop advance
  useEffect(() => {
    if (state.pendingAdvance) {
      setSelectedTerritoryId(state.pendingAdvance.fromId);
      setTargetTerritoryId(state.pendingAdvance.toId);
    }
  }, [state.pendingAdvance]);

  // Clear target territory when phase or active player changes (outside pendingAdvance)
  useEffect(() => {
    if (!state.pendingAdvance) {
      setTargetTerritoryId(null);
    }
  }, [state.phase, state.currentPlayerIndex, state.turn, state.pendingAdvance]);

  // AI step timer
  useEffect(() => {
    if (state.winner || state.pendingHotseatPlayerId) return;
    if (!activePlayer || !activePlayer.isAI) {
      aiTurnGuardRef.current = { key: '', count: 0 };
      return;
    }

    const turnKey = `${state.turn}:${state.currentPlayerIndex}`;
    if (aiTurnGuardRef.current.key !== turnKey) {
      aiTurnGuardRef.current = { key: turnKey, count: 0 };
    }

    if (aiTurnGuardRef.current.count >= MAX_AI_ACTIONS_PER_TURN) {
      return;
    }

    const runStep = () => {
      aiTurnGuardRef.current.count += 1;
      const action = computeNextAIAction(state);
      dispatch(action);
    };

    if (aiSpeed === 'instant') {
      // Capped synchronous/micro-tick loop: keep UI responsive while running rapidly
      const timer = window.setTimeout(runStep, 0);
      return () => window.clearTimeout(timer);
    }

    const delayMs = aiSpeed === 'fast' ? 200 : 650;
    const timer = window.setTimeout(runStep, delayMs);
    return () => window.clearTimeout(timer);
  }, [state, activePlayer, aiSpeed]);

  // Compute valid targets for MapCanvas highlighting
  const validTargetIds = useMemo<TerritoryId[]>(() => {
    if (!activePlayer || activePlayer.isAI || state.winner || state.pendingHotseatPlayerId) {
      return [];
    }
    if (state.pendingAdvance) {
      return [state.pendingAdvance.toId];
    }
    if (!selectedTerritoryId) return [];
    const selState = state.territories[selectedTerritoryId];
    if (!selState || selState.ownerId !== activePlayer.id || selState.troops < 2) {
      return [];
    }
    if (state.phase === 'campaign') {
      return TERRITORIES[selectedTerritoryId].neighbors.filter(
        (nid) => state.territories[nid].ownerId !== activePlayer.id
      );
    }
    if (state.phase === 'fortify' && activePlayer.fortifiesRemaining > 0) {
      return getReachableFortifyTargets(state, activePlayer.id, selectedTerritoryId);
    }
    return [];
  }, [state, activePlayer, selectedTerritoryId]);

  const handleSelectTerritory = useCallback(
    (id: TerritoryId) => {
      if (state.pendingAdvance) {
        setSelectedTerritoryId(state.pendingAdvance.fromId);
        setTargetTerritoryId(state.pendingAdvance.toId);
        return;
      }

      if (
        isHumanInteractive &&
        selectedTerritoryId &&
        id !== selectedTerritoryId &&
        validTargetIds.includes(id)
      ) {
        setTargetTerritoryId((prev) => (prev === id ? null : id));
        return;
      }

      setSelectedTerritoryId(id);
      setTargetTerritoryId(null);
    },
    [state.pendingAdvance, isHumanInteractive, selectedTerritoryId, validTargetIds]
  );

  const handleNextPhase = useCallback(() => {
    if (!isHumanInteractive || state.pendingAdvance) return;
    if (state.phase === 'fortify') {
      dispatch({ type: 'END_TURN' });
    } else {
      dispatch({ type: 'NEXT_PHASE' });
    }
  }, [isHumanInteractive, state.pendingAdvance, state.phase]);

  const handleEndTurn = useCallback(() => {
    if (!isHumanInteractive || state.pendingAdvance) return;
    dispatch({ type: 'END_TURN' });
  }, [isHumanInteractive, state.pendingAdvance]);

  // Keyboard shortcuts: Space/Enter -> next phase, Esc -> close modal or clear selection
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        target?.isContentEditable
      ) {
        return;
      }

      if (e.key === 'Escape') {
        if (showTechTree) {
          setShowTechTree(false);
          return;
        }
        if (showCards) {
          setShowCards(false);
          return;
        }
        if (showLog) {
          setShowLog(false);
          return;
        }
        if (!state.pendingAdvance) {
          if (targetTerritoryId) {
            setTargetTerritoryId(null);
          } else {
            setSelectedTerritoryId(null);
          }
        }
        return;
      }

      if (e.key === ' ' || e.key === 'Enter') {
        if (showTechTree || showCards || showLog) return;
        if (tag === 'BUTTON' || tag === 'A') return;
        if (!isHumanInteractive || state.pendingAdvance) return;
        e.preventDefault();
        handleNextPhase();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    showTechTree,
    showCards,
    showLog,
    state.pendingAdvance,
    targetTerritoryId,
    isHumanInteractive,
    handleNextPhase,
  ]);

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-[#0b1120] text-slate-100">
      <TopHud
        state={state}
        overlayMode={overlayMode}
        aiSpeed={aiSpeed}
        onChangeOverlay={setOverlayMode}
        onChangeAiSpeed={setAiSpeed}
        onOpenTechTree={() => setShowTechTree(true)}
        onReturnToSetup={onReturnToSetup}
      />

      <main className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[1fr_370px] xl:grid-cols-[1fr_410px] gap-3 p-3">
        <div className="min-h-0 h-full overflow-hidden rounded-2xl border border-slate-800 bg-slate-950/60 shadow-xl">
          <MapCanvas
            state={state}
            selectedTerritoryId={selectedTerritoryId}
            targetTerritoryId={targetTerritoryId}
            overlayMode={overlayMode}
            validTargetIds={validTargetIds}
            onSelectTerritory={handleSelectTerritory}
          />
        </div>

        <div className="min-h-0 h-full overflow-hidden">
          <TerritoryInspector
            state={state}
            selectedTerritoryId={selectedTerritoryId}
            targetTerritoryId={targetTerritoryId}
            isInteractive={isHumanInteractive}
            onSelectTerritory={handleSelectTerritory}
            onSelectTarget={setTargetTerritoryId}
            onDeploy={(territoryId, count) =>
              dispatch({ type: 'DEPLOY_TROOPS', territoryId, count })
            }
            onLevy={(territoryId) => dispatch({ type: 'LEVY_TROOP', territoryId })}
            onBuild={(territoryId: TerritoryId, buildingId: BuildingId) =>
              dispatch({ type: 'BUILD_IMPROVEMENT', territoryId, buildingId })
            }
            onAttackOnce={(fromId, toId) =>
              dispatch({ type: 'ATTACK_ONCE', fromId, toId })
            }
            onBlitz={(fromId, toId, minRemaining) =>
              dispatch({ type: 'BLITZ_ATTACK', fromId, toId, minRemaining })
            }
            onAdvanceTroops={(count) => dispatch({ type: 'ADVANCE_TROOPS', count })}
            onClearCombat={() => dispatch({ type: 'CLEAR_COMBAT' })}
            onFortify={(fromId, toId, count) => {
              dispatch({ type: 'FORTIFY_TROOPS', fromId, toId, count });
              setTargetTerritoryId(null);
            }}
          />
        </div>
      </main>

      <BottomBar
        state={state}
        cardCount={activePlayer?.cards.length ?? 0}
        onOpenCards={() => setShowCards(true)}
        onOpenTechTree={() => setShowTechTree(true)}
        onToggleLog={() => setShowLog((v) => !v)}
        onNextPhase={handleNextPhase}
        onEndTurn={handleEndTurn}
      />

      <TechTreeModal
        isOpen={showTechTree}
        state={state}
        isInteractive={isHumanInteractive}
        onClose={() => setShowTechTree(false)}
        onSelectTech={(techId) => dispatch({ type: 'SELECT_TECH', techId })}
      />

      <CardHandDrawer
        isOpen={showCards}
        state={state}
        selectedTerritoryId={selectedTerritoryId}
        isInteractive={isHumanInteractive}
        onClose={() => setShowCards(false)}
        onPlayCard={(cardIndex, targetId) =>
          dispatch({ type: 'PLAY_CARD', cardIndex, targetTerritoryId: targetId })
        }
      />

      <TurnLogDrawer
        isOpen={showLog}
        state={state}
        onClose={() => setShowLog(false)}
      />

      <HotseatOverlay
        state={state}
        onDismiss={() => dispatch({ type: 'DISMISS_HOTSEAT' })}
      />

      <VictoryModal
        state={state}
        onExportSave={() => exportSaveJson(state)}
        onPlayAgain={onReturnToSetup}
      />
    </div>
  );
};

export function App() {
  const [activeInitialState, setActiveInitialState] = useState<GameState | null>(null);
  const [sessionKey, setSessionKey] = useState(0);
  const [hasSavedGame, setHasSavedGame] = useState<boolean>(() => loadGame() !== null);

  const handleContinueSaved = () => {
    const saved = loadGame();
    if (!saved) {
      setHasSavedGame(false);
      return;
    }
    setActiveInitialState(saved);
    setSessionKey((k) => k + 1);
  };

  const handleStartNewGame = (config: GameConfig) => {
    const initial = createInitialGameState(config);
    saveGame(initial);
    setHasSavedGame(true);
    setActiveInitialState(initial);
    setSessionKey((k) => k + 1);
  };

  const handleImportSave = (rawJson: string): boolean => {
    const imported = importSaveJson(rawJson);
    if (!imported) return false;
    saveGame(imported);
    setHasSavedGame(true);
    setActiveInitialState(imported);
    setSessionKey((k) => k + 1);
    return true;
  };

  const handleReturnToSetup = () => {
    setActiveInitialState(null);
    setHasSavedGame(loadGame() !== null);
  };

  if (!activeInitialState) {
    return (
      <SetupScreen
        hasSavedGame={hasSavedGame}
        onContinueSaved={handleContinueSaved}
        onStartNewGame={handleStartNewGame}
        onImportSave={handleImportSave}
      />
    );
  }

  return (
    <GameWorkspace
      key={sessionKey}
      initialState={activeInitialState}
      onReturnToSetup={handleReturnToSetup}
    />
  );
}

export default App;
