"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { RotateCw, FlipHorizontal2, Star } from "lucide-react";
import type { MultiplayerFinalStanding, MultiplayerSeat } from "@/lib/firestore";
import { sound } from "@/lib/sound";
import { TabletopGameShell } from "../shared/TabletopGameShell";
import { TABLETOP_PALETTES, finalizeTabletopMatch } from "../shared/tabletopHelpers";
import {
  BLOKUS_PIECES,
  flipCellsH,
  rotateCellsCW,
  type Coord,
} from "./pieces";
import {
  BLOKUS_SIZE,
  advanceBlokusTurn,
  applyBlokusPlacement,
  canPlaceBlokusPiece,
  chooseBlokusBotMove,
  createInitialBlokusState,
  passCurrentBlokusPlayer,
  type BlokusState,
} from "./engine";

interface BlokusViewProps {
  seats: MultiplayerSeat[];
  onBackToHub: () => void;
  onRequestNewGameWithGate: () => void;
}

export function BlokusView({
  seats,
  onBackToHub,
  onRequestNewGameWithGate,
}: BlokusViewProps) {
  const [game, setGame] = useState<BlokusState>(() =>
    createInitialBlokusState(seats.length)
  );
  const [selectedPieceId, setSelectedPieceId] = useState<string>("L4");
  const [activeCells, setActiveCells] = useState<Coord[]>(() => {
    return BLOKUS_PIECES.find((p) => p.id === "L4")?.cells ?? [[0, 0]];
  });
  const [hoverCell, setHoverCell] = useState<Coord | null>(null);
  const [banner, setBanner] = useState<string | null>(null);
  const [finalStandings, setFinalStandings] =
    useState<MultiplayerFinalStanding[] | null>(null);

  const unmountedRef = useRef(false);
  const recordedRef = useRef(false);

  useEffect(() => {
    unmountedRef.current = false;
    return () => {
      unmountedRef.current = true;
    };
  }, []);

  const currentSeat = seats[game.turnIndex];
  const currentPlayer = game.players[game.turnIndex];

  // Sıradaki oyuncuya geçince seçili parçayı onun elindeki ilk parçaya ayarla
  useEffect(() => {
    if (game.phase !== "place") return;
    if (!currentPlayer.remainingPieceIds.includes(selectedPieceId)) {
      const nextId =
        currentPlayer.remainingPieceIds[currentPlayer.remainingPieceIds.length - 1] ??
        "";
      setSelectedPieceId(nextId);
      const def = BLOKUS_PIECES.find((p) => p.id === nextId);
      if (def) setActiveCells(def.cells);
    }
  }, [game.turnIndex, game.phase, currentPlayer.remainingPieceIds, selectedPieceId]);

  useEffect(() => {
    if (game.phase !== "game_over" || recordedRef.current) return;
    recordedRef.current = true;
    sound.playVictory();
    const rawScores = game.players.map((p) => p.placedSquares + p.bonusScore);
    const summaries = game.players.map(
      (p) => `${p.placedSquares} Kare (+${p.bonusScore} Bonus)`
    );
    void finalizeTabletopMatch({
      game: "blokus",
      seats,
      rawScores,
      statSummaries: summaries,
      modeLabel: `${seats.length} Kişilik Alan Kapmaca`,
    }).then((res) => {
      if (!unmountedRef.current) setFinalStandings(res);
    });
  }, [game, seats]);

  useEffect(() => {
    if (game.phase !== "place" || !currentSeat?.isBot) return;
    const t = setTimeout(() => {
      if (unmountedRef.current) return;
      const move = chooseBlokusBotMove(game);
      if (move) {
        sound.playTabletopTilePlace();
        setGame(
          applyBlokusPlacement(
            game,
            move.pieceId,
            move.cells,
            move.anchorR,
            move.anchorC
          )
        );
        setBanner(
          `🤖 ${currentSeat.player.name} ${move.cells.length} kareli parçayı yerleştirdi!`
        );
      } else {
        setGame(passCurrentBlokusPlayer(game));
        setBanner(`🤖 ${currentSeat.player.name} hamle kalmadığı için pas geçti.`);
      }
    }, 700);
    return () => clearTimeout(t);
  }, [game, currentSeat]);

  const previewSet = useMemo(() => {
    if (!hoverCell || game.phase !== "place" || currentSeat?.isBot) {
      return { coords: new Set<string>(), valid: false };
    }
    const valid = canPlaceBlokusPiece(
      game,
      game.turnIndex,
      activeCells,
      hoverCell[0],
      hoverCell[1]
    );
    const coords = new Set<string>(
      activeCells.map(([dr, dc]) => `${hoverCell[0] + dr},${hoverCell[1] + dc}`)
    );
    return { coords, valid };
  }, [hoverCell, game, currentSeat?.isBot, activeCells]);

  const handleSelectPiece = (pieceId: string) => {
    const def = BLOKUS_PIECES.find((p) => p.id === pieceId);
    if (!def) return;
    sound.playClick();
    setSelectedPieceId(pieceId);
    setActiveCells(def.cells);
  };

  const handleCellClick = (r: number, c: number) => {
    if (game.phase !== "place" || currentSeat?.isBot || !selectedPieceId) return;
    if (!canPlaceBlokusPiece(game, game.turnIndex, activeCells, r, c)) {
      sound.playInvalid();
      return;
    }
    sound.playTabletopTilePlace();
    setHoverCell(null);
    setGame((prev) =>
      applyBlokusPlacement(prev, selectedPieceId, activeCells, r, c)
    );
    setBanner(
      `${currentSeat.player.name} ${activeCells.length} kareli parçasını yerleştirdi!`
    );
  };

  const hudPlayers = seats.map((seat, idx) => {
    const p = game.players[idx];
    const total = p.placedSquares + p.bonusScore;
    return {
      seat,
      scoreLabel: `${total} Kare`,
      secondaryLabel: `${p.remainingPieceIds.length}/21 Parça Kaldı`,
      eliminated: p.passed,
      badgeText: p.passed ? "Pas" : undefined,
    };
  });

  const activePalette = TABLETOP_PALETTES[game.turnIndex % TABLETOP_PALETTES.length];

  return (
    <TabletopGameShell
      gameKey="blokus"
      title="Blokus"
      icon="🟦"
      subtitle={`Tur ${game.round}`}
      players={hudPlayers}
      activeIndex={game.turnIndex}
      turnNumber={game.round}
      statusText={
        game.phase === "turn_done"
          ? "Parça yerleştirildi — sırayı geçin."
          : !currentPlayer.hasPlacedFirst
          ? "İlk parçanızı kendi yıldızlı köşenize değecek şekilde koyun!"
          : "Sağdan parça seçip çevirin, köşeden değecek şekilde tahtaya koyun."
      }
      actionBanner={banner}
      pendingContinue={
        game.phase === "turn_done"
          ? {
              label: "➡️ Sırayı Geç",
              onContinue: () => {
                setBanner(null);
                setHoverCell(null);
                setGame((prev) => advanceBlokusTurn(prev));
              },
            }
          : null
      }
      onBackToHub={onBackToHub}
      onRestartWithGate={onRequestNewGameWithGate}
      finalStandings={finalStandings}
      leftWidthClass="w-56 xl:w-64"
      rightWidthClass="w-80 xl:w-96"
      centerContent={
        <div className="flex h-full w-full items-center justify-center p-1">
          <div
            onMouseLeave={() => setHoverCell(null)}
            className="grid aspect-square h-full max-h-[calc(100vh-7.5rem)] grid-cols-20 gap-[1px] rounded-2xl border-4 border-slate-900 bg-slate-900/20 p-1 shadow-[0_6px_0_#0f172a]"
          >
            {game.board.map((row, r) =>
              row.map((owner, c) => {
                const key = `${r},${c}`;
                const inPreview = previewSet.coords.has(key);
                const cornerIdx = game.startCorners.findIndex(
                  ([cr, cc]) => cr === r && cc === c
                );

                let bgClass = "bg-white hover:bg-slate-100";
                if (owner >= 0) {
                  bgClass = TABLETOP_PALETTES[owner % TABLETOP_PALETTES.length].bg;
                } else if (inPreview) {
                  bgClass = previewSet.valid
                    ? "bg-emerald-400 ring-1 ring-emerald-900"
                    : "bg-rose-400 ring-1 ring-rose-900";
                } else if (cornerIdx >= 0) {
                  bgClass = TABLETOP_PALETTES[cornerIdx].softBg;
                }

                return (
                  <button
                    key={key}
                    type="button"
                    onMouseEnter={() => setHoverCell([r, c])}
                    onClick={() => handleCellClick(r, c)}
                    className={`relative flex items-center justify-center rounded-[2px] transition-colors ${bgClass}`}
                  >
                    {owner === -1 && cornerIdx >= 0 && !inPreview && (
                      <Star className="h-3 w-3 text-slate-700" />
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>
      }
      rightPanelContent={
        <div className="flex flex-col gap-2.5">
          {/* Çevirme / Döndürme Butonları */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={game.phase !== "place" || currentSeat?.isBot}
              onClick={() => {
                sound.playClick();
                setActiveCells((prev) => rotateCellsCW(prev));
              }}
              className="font-monopoly-title flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border-2 border-slate-900 bg-amber-300 py-2 text-sm font-black text-slate-950 shadow-[0_3px_0_#0f172a] active:translate-y-0.5 active:shadow-none disabled:opacity-50"
            >
              <RotateCw className="h-4 w-4" />
              Döndür
            </button>
            <button
              type="button"
              disabled={game.phase !== "place" || currentSeat?.isBot}
              onClick={() => {
                sound.playClick();
                setActiveCells((prev) => flipCellsH(prev));
              }}
              className="font-monopoly-title flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border-2 border-slate-900 bg-sky-300 py-2 text-sm font-black text-slate-950 shadow-[0_3px_0_#0f172a] active:translate-y-0.5 active:shadow-none disabled:opacity-50"
            >
              <FlipHorizontal2 className="h-4 w-4" />
              Ters Çevir
            </button>
          </div>

          {/* Seçili Parça Önizlemesi */}
          {selectedPieceId && (
            <div className="flex items-center justify-between rounded-2xl border-2 border-slate-900 bg-[#FBF6E9] px-3 py-2">
              <div className="text-xs font-black text-slate-700">
                Seçili Şekil ({activeCells.length} Kare):
              </div>
              <div className="grid grid-cols-5 gap-0.5 rounded-lg border border-slate-900/20 bg-white p-1.5">
                {Array.from({ length: 5 }).map((_, rr) =>
                  Array.from({ length: 5 }).map((__, cc) => {
                    const has = activeCells.some(([r, c]) => r === rr && c === cc);
                    return (
                      <div
                        key={`${rr}-${cc}`}
                        className={`h-3 w-3 rounded-[2px] ${
                          has ? `${activePalette.bg} border border-slate-900` : ""
                        }`}
                      />
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* Kalan Parça Paleti */}
          <div className="grid grid-cols-4 gap-1.5">
            {BLOKUS_PIECES.map((piece) => {
              const owned = currentPlayer.remainingPieceIds.includes(piece.id);
              const isSel = selectedPieceId === piece.id;
              return (
                <button
                  key={piece.id}
                  type="button"
                  disabled={!owned || game.phase !== "place" || currentSeat?.isBot}
                  onClick={() => handleSelectPiece(piece.id)}
                  className={`flex flex-col items-center justify-center rounded-xl border-2 p-1.5 transition ${
                    !owned
                      ? "border-slate-200 bg-slate-100 opacity-30"
                      : isSel
                      ? "border-slate-900 bg-amber-200 ring-2 ring-amber-500 shadow-[0_2px_0_#0f172a]"
                      : "cursor-pointer border-slate-900/30 bg-white hover:bg-slate-50"
                  }`}
                >
                  <div className="grid grid-cols-5 gap-[1px]">
                    {Array.from({ length: 4 }).map((_, rr) =>
                      Array.from({ length: 5 }).map((__, cc) => {
                        const has = piece.cells.some(
                          ([r, c]) => r === rr && c === cc
                        );
                        return (
                          <div
                            key={`${rr}-${cc}`}
                            className={`h-2 w-2 rounded-[1px] ${
                              has ? activePalette.bg : ""
                            }`}
                          />
                        );
                      })
                    )}
                  </div>
                  <span className="mt-1 text-[10px] font-black text-slate-700">
                    {piece.name}
                  </span>
                </button>
              );
            })}
          </div>

          {game.phase === "place" && !currentSeat?.isBot && (
            <button
              type="button"
              onClick={() => {
                sound.playClick();
                setGame((prev) => passCurrentBlokusPlayer(prev));
                setBanner(`${currentSeat.player.name} pas geçti.`);
              }}
              className="cursor-pointer rounded-xl border-2 border-slate-900 bg-rose-200 py-2 text-xs font-black text-rose-950 hover:bg-rose-300"
            >
              🏳️ Hamlem Kalmadı (Pas Geç)
            </button>
          )}
        </div>
      }
    />
  );
}
