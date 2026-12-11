"use client";

import { getSeatBotDifficulty } from "@/lib/aiDifficulty";

import React, { useEffect, useMemo, useRef, useState } from "react";
import type { MultiplayerFinalStanding, MultiplayerSeat } from "@/lib/firestore";
import { sound } from "@/lib/sound";
import { TabletopGameShell } from "../shared/TabletopGameShell";
import { TABLETOP_PALETTES, finalizeTabletopMatch } from "../shared/tabletopHelpers";
import {
  advanceQuoridorTurn,
  applyQuoridorMovePawn,
  applyQuoridorPlaceWall,
  canPlaceQuoridorWall,
  createInitialQuoridorState,
  getLegalPawnMoves,
  runQuoridorBotAction,
  shortestPathDistance,
  type QuoridorState,
} from "./engine";

interface QuoridorViewProps {
  seats: MultiplayerSeat[];
  onBackToHub: () => void;
  onRequestNewGameWithGate: () => void;
}

export function QuoridorView({
  seats,
  onBackToHub,
  onRequestNewGameWithGate,
}: QuoridorViewProps) {
  const [game, setGame] = useState<QuoridorState>(() =>
    createInitialQuoridorState(seats.length)
  );
  const [mode, setMode] = useState<"move" | "wall_h" | "wall_v">("move");
  const [hoverWall, setHoverWall] = useState<[number, number] | null>(null);
  const [selectedWall, setSelectedWall] = useState<[number, number] | null>(null);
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
  const currentPawn = game.pawns[game.turnIndex];

  useEffect(() => {
    if (game.phase !== "game_over" || recordedRef.current) return;
    recordedRef.current = true;
    sound.playVictory();
    const rawScores = game.pawns.map((p, idx) => {
      if (idx === game.winnerIndex) return 100 + p.wallsLeft * 5;
      const dist = shortestPathDistance(game.walls, p);
      return Math.max(5, 45 - dist * 4);
    });
    const summaries = game.pawns.map((p, idx) =>
      idx === game.winnerIndex
        ? `🏆 Bitişe Ulaştı! (${p.wallsLeft} duvar kaldı)`
        : `${shortestPathDistance(game.walls, p)} adım uzakta`
    );
    void finalizeTabletopMatch({
      game: "quoridor",
      seats,
      rawScores,
      statSummaries: summaries,
      modeLabel: `${seats.length} Kişilik Labirent`,
    }).then((res) => {
      if (!unmountedRef.current) setFinalStandings(res);
    });
  }, [game, seats]);

  useEffect(() => {
    if (game.phase !== "action" || !currentSeat?.isBot) return;
    const t = setTimeout(() => {
      if (unmountedRef.current) return;
      const res = runQuoridorBotAction(game, getSeatBotDifficulty(currentSeat));
      if (res.description.includes("duvar")) sound.playTabletopWallBuild();
      else sound.playTabletopTilePlace();
      setGame(res.nextState);
      setBanner(`🤖 ${currentSeat.player.name} ${res.description}`);
    }, 750);
    return () => clearTimeout(t);
  }, [game, currentSeat]);

  const legalMoves = useMemo(() => {
    if (game.phase !== "action" || currentSeat?.isBot || mode !== "move") {
      return new Set<string>();
    }
    return new Set(
      getLegalPawnMoves(game, game.turnIndex).map(([r, c]) => `${r},${c}`)
    );
  }, [game, currentSeat?.isBot, mode]);

  const handleCellClick = (r: number, c: number) => {
    if (game.phase !== "action" || currentSeat?.isBot || mode !== "move") return;
    if (!legalMoves.has(`${r},${c}`)) return;
    sound.playTabletopTilePlace();
    setGame((prev) => applyQuoridorMovePawn(prev, r, c));
    setBanner(`${currentSeat.player.name} piyonunu ilerletti.`);
  };

  const validWallKeys = useMemo(() => {
    const set = new Set<string>();
    if (mode === "move") return set;
    const ori = mode === "wall_h" ? "h" : "v";
    const snapshot: QuoridorState = {
      playerCount: game.pawns.length,
      pawns: game.pawns,
      walls: game.walls,
      turnIndex: game.turnIndex,
      round: 1,
      phase: "action",
      winnerIndex: null,
    };
    for (let wr = 0; wr < 8; wr++) {
      for (let wc = 0; wc < 8; wc++) {
        if (canPlaceQuoridorWall(snapshot, wr, wc, ori)) {
          set.add(`${wr},${wc}`);
        }
      }
    }
    return set;
  }, [game.walls, game.pawns, game.turnIndex, mode]);

  const confirmPlaceWall = (r: number, c: number) => {
    if (game.phase !== "action" || currentSeat?.isBot || mode === "move") return;
    const ori = mode === "wall_h" ? "h" : "v";
    if (!validWallKeys.has(`${r},${c}`)) {
      sound.playInvalid();
      setBanner("❌ Geçersiz duvar! Başka duvarla çakışıyor veya yolu tamamen kapatıyor.");
      return;
    }
    sound.playTabletopWallBuild();
    setHoverWall(null);
    setSelectedWall(null);
    setMode("move");
    setGame((prev) => applyQuoridorPlaceWall(prev, r, c, ori));
    setBanner(`${currentSeat.player.name} ${ori === "h" ? "Yatay" : "Dikey"} duvar ördü!`);
  };

  const handleWallClick = (r: number, c: number) => {
    if (game.phase !== "action" || currentSeat?.isBot || mode === "move") return;
    if (!validWallKeys.has(`${r},${c}`)) {
      sound.playInvalid();
      setBanner("❌ Geçersiz duvar! Başka duvarla çakışıyor veya yolu tamamen kapatıyor.");
      return;
    }
    if (selectedWall && selectedWall[0] === r && selectedWall[1] === c) {
      confirmPlaceWall(r, c);
      return;
    }
    sound.playClick();
    setSelectedWall([r, c]);
  };

  const hudPlayers = useMemo(
    () =>
      seats.map((seat, idx) => {
        const p = game.pawns[idx];
        const dist = shortestPathDistance(game.walls, p);
        const goalDesc =
          p.goalType === "row"
            ? p.goalVal === 8
              ? "Hedef: Alt Kenar ↓"
              : "Hedef: Üst Kenar ↑"
            : p.goalVal === 0
            ? "Hedef: Sol Kenar ←"
            : "Hedef: Sağ Kenar →";
        return {
          seat,
          scoreLabel: `🧱 ${p.wallsLeft}`,
          secondaryLabel: `${goalDesc} (${dist} adım)`,
        };
      }),
    [game.walls, game.pawns, game.turnIndex, seats]
  );

  // Her kenarın hangi oyuncunun hedefi olduğunu bul
  const goalEdges = useMemo(() => {
    const edges: {
      top: number | null;
      bottom: number | null;
      left: number | null;
      right: number | null;
    } = { top: null, bottom: null, left: null, right: null };
    game.pawns.forEach((p, idx) => {
      if (p.goalType === "row" && p.goalVal === 0) edges.top = idx;
      if (p.goalType === "row" && p.goalVal === 8) edges.bottom = idx;
      if (p.goalType === "col" && p.goalVal === 0) edges.left = idx;
      if (p.goalType === "col" && p.goalVal === 8) edges.right = idx;
    });
    return edges;
  }, [game.pawns]);

  const previewWall = selectedWall ?? hoverWall;
  const previewWallValid = previewWall
    ? validWallKeys.has(`${previewWall[0]},${previewWall[1]}`)
    : false;

  // 9x9 hücreli tahta üzerinde yüzdelik pozisyonlu duvar + nokta yerleştirme
  return (
    <TabletopGameShell
      gameKey="quoridor"
      title="Quoridor"
      icon="🧱"
      subtitle={`Tur ${game.round}`}
      players={hudPlayers}
      activeIndex={game.turnIndex}
      turnNumber={game.round}
      statusText={
        game.phase === "turn_done"
          ? "Hamle tamamlandı — sırayı geçin."
          : mode === "move"
          ? "Yeşil parlayan bir kareye tıklayıp piyonunu ilerlet ya da sağdan Duvar Modu seç."
          : selectedWall
          ? "Önizlenen duvarı yerleştirmek için 'Duvarı Yerleştir' butonuna veya aynı noktaya tekrar dokun!"
          : "Kesişim noktasına dokunarak duvarı önizle, ardından 'Duvarı Yerleştir' ile onayla."
      }
      actionBanner={banner}
      pendingContinue={
        game.phase === "turn_done"
          ? {
              label: "➡️ Sırayı Geç",
              onContinue: () => {
                setBanner(null);
                setSelectedWall(null);
                setHoverWall(null);
                setMode("move");
                setGame((prev) => advanceQuoridorTurn(prev));
              },
            }
          : null
      }
      onBackToHub={onBackToHub}
      onRestartWithGate={onRequestNewGameWithGate}
      finalStandings={finalStandings}
      centerContent={
        <div className="flex h-full w-full items-center justify-center p-2">
          <div className="relative aspect-square h-full max-h-[calc(100vh-8.2rem)] rounded-2xl border-4 border-slate-900 bg-[#D7B98E] p-3.5 shadow-[0_8px_0_#0f172a]">
            {/* RENK KODLU HEDEF KENAR ÇİZGİLERİ */}
            {goalEdges.top !== null && (
              <div
                className={`pointer-events-none absolute top-0 left-6 right-6 z-10 flex h-2.5 items-center justify-center rounded-b-full border-x-2 border-b-2 border-slate-900 ${TABLETOP_PALETTES[goalEdges.top].bg}`}
                title={`${seats[goalEdges.top]?.player.name} Hedef Kenarı`}
              />
            )}
            {goalEdges.bottom !== null && (
              <div
                className={`pointer-events-none absolute bottom-0 left-6 right-6 z-10 flex h-2.5 items-center justify-center rounded-t-full border-x-2 border-t-2 border-slate-900 ${TABLETOP_PALETTES[goalEdges.bottom].bg}`}
                title={`${seats[goalEdges.bottom]?.player.name} Hedef Kenarı`}
              />
            )}
            {goalEdges.left !== null && (
              <div
                className={`pointer-events-none absolute top-6 bottom-6 left-0 z-10 flex w-2.5 items-center justify-center rounded-r-full border-y-2 border-r-2 border-slate-900 ${TABLETOP_PALETTES[goalEdges.left].bg}`}
                title={`${seats[goalEdges.left]?.player.name} Hedef Kenarı`}
              />
            )}
            {goalEdges.right !== null && (
              <div
                className={`pointer-events-none absolute top-6 bottom-6 right-0 z-10 flex w-2.5 items-center justify-center rounded-l-full border-y-2 border-l-2 border-slate-900 ${TABLETOP_PALETTES[goalEdges.right].bg}`}
                title={`${seats[goalEdges.right]?.player.name} Hedef Kenarı`}
              />
            )}

            {/* 9x9 KARE IZGARASI */}
            <div className="relative grid h-full w-full grid-cols-9 grid-rows-9 gap-1.5">
              {Array.from({ length: 9 }).map((_, r) =>
                Array.from({ length: 9 }).map((__, c) => {
                  const isLegal = legalMoves.has(`${r},${c}`);
                  const pawnIdx = game.pawns.findIndex(
                    (p) => p.r === r && p.c === c
                  );
                  const goalOwnerIdx =
                    r === 0 && goalEdges.top !== null
                      ? goalEdges.top
                      : r === 8 && goalEdges.bottom !== null
                      ? goalEdges.bottom
                      : c === 0 && goalEdges.left !== null
                      ? goalEdges.left
                      : c === 8 && goalEdges.right !== null
                      ? goalEdges.right
                      : null;

                  return (
                    <button
                      key={`${r}-${c}`}
                      type="button"
                      onClick={() => handleCellClick(r, c)}
                      className={`relative flex items-center justify-center rounded-lg border-2 transition-colors ${
                        isLegal
                          ? "cursor-pointer border-emerald-700 bg-emerald-200 ring-2 ring-emerald-400 hover:bg-emerald-300"
                          : goalOwnerIdx !== null
                          ? `${TABLETOP_PALETTES[goalOwnerIdx].softBg} ${TABLETOP_PALETTES[goalOwnerIdx].border}/50`
                          : "border-slate-900/20 bg-[#F3E5CA]"
                      }`}
                    >
                      {pawnIdx >= 0 && (
                        <div
                          className={`flex h-[82%] w-[82%] items-center justify-center rounded-full border-3 border-slate-900 text-lg text-white shadow-[0_3px_0_#0f172a] transition-transform duration-200 ${
                            TABLETOP_PALETTES[pawnIdx].bg
                          }`}
                        >
                          {seats[pawnIdx].player.avatar}
                        </div>
                      )}
                      {isLegal && pawnIdx === -1 && (
                        <span className="h-3.5 w-3.5 rounded-full bg-emerald-600/80" />
                      )}
                    </button>
                  );
                })
              )}

              {/* MEVCUT DUVARLAR */}
              {game.walls.map((w, idx) => {
                const topPct = ((w.r + 1) / 9) * 100;
                const leftPct = ((w.c + 1) / 9) * 100;
                return w.orientation === "h" ? (
                  <div
                    key={idx}
                    style={{
                      top: `calc(${topPct}% - 5px)`,
                      left: `calc(${(w.c / 9) * 100}% + 2px)`,
                      width: `calc(${(2 / 9) * 100}% - 4px)`,
                      height: "10px",
                    }}
                    className="pointer-events-none absolute z-20 rounded-full border-2 border-slate-950 bg-amber-800 shadow"
                  />
                ) : (
                  <div
                    key={idx}
                    style={{
                      left: `calc(${leftPct}% - 5px)`,
                      top: `calc(${(w.r / 9) * 100}% + 2px)`,
                      height: `calc(${(2 / 9) * 100}% - 4px)`,
                      width: "10px",
                    }}
                    className="pointer-events-none absolute z-20 rounded-full border-2 border-slate-950 bg-amber-800 shadow"
                  />
                );
              })}

              {/* DUVAR ÖNİZLEME ÇUBUĞU (SEÇİLİ VEYA HOVER) */}
              {mode !== "move" &&
                game.phase === "action" &&
                !currentSeat?.isBot &&
                previewWall && (
                  <div
                    style={
                      mode === "wall_h"
                        ? {
                            top: `calc(${((previewWall[0] + 1) / 9) * 100}% - 5px)`,
                            left: `calc(${(previewWall[1] / 9) * 100}% + 2px)`,
                            width: `calc(${(2 / 9) * 100}% - 4px)`,
                            height: "10px",
                          }
                        : {
                            left: `calc(${((previewWall[1] + 1) / 9) * 100}% - 5px)`,
                            top: `calc(${(previewWall[0] / 9) * 100}% + 2px)`,
                            height: `calc(${(2 / 9) * 100}% - 4px)`,
                            width: "10px",
                          }
                    }
                    className={`pointer-events-none absolute z-30 rounded-full border-2 shadow-md ${
                      previewWallValid
                        ? selectedWall
                          ? "border-emerald-950 bg-emerald-400 ring-2 ring-emerald-300"
                          : "border-emerald-950 bg-emerald-400/85"
                        : "border-rose-950 bg-rose-500/85"
                    }`}
                  />
                )}

              {/* DUVAR YERLEŞTİRME KESİŞİM NOKTALARI */}
              {mode !== "move" &&
                game.phase === "action" &&
                !currentSeat?.isBot &&
                Array.from({ length: 8 }).map((_, wr) =>
                  Array.from({ length: 8 }).map((__, wc) => {
                    const valid = validWallKeys.has(`${wr},${wc}`);
                    const isSelected =
                      selectedWall &&
                      selectedWall[0] === wr &&
                      selectedWall[1] === wc;
                    return (
                      <button
                        key={`w_${wr}_${wc}`}
                        type="button"
                        onMouseEnter={() => setHoverWall([wr, wc])}
                        onMouseLeave={() => setHoverWall(null)}
                        onClick={() => handleWallClick(wr, wc)}
                        style={{
                          top: `calc(${((wr + 1) / 9) * 100}% - 16px)`,
                          left: `calc(${((wc + 1) / 9) * 100}% - 16px)`,
                        }}
                        className="group absolute z-30 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full"
                      >
                        <span
                          className={`block rounded-full border-2 transition-transform ${
                            isSelected
                              ? "h-5 w-5 scale-110 border-emerald-950 bg-emerald-400 ring-2 ring-emerald-300"
                              : valid
                              ? "h-4 w-4 border-amber-900 bg-amber-300/90 group-hover:scale-125 group-hover:bg-emerald-400"
                              : "h-3 w-3 border-transparent bg-transparent group-hover:bg-rose-400/40"
                          }`}
                        />
                      </button>
                    );
                  })
                )}
            </div>
          </div>
        </div>
      }
      rightPanelContent={
        <div className="space-y-3">
          <div className="rounded-2xl border-2 border-slate-900 bg-[#FBF6E9] p-3">
            <div className="mb-2 text-xs font-black uppercase text-slate-700">
              Hamle Türü Seç (Kalan Duvar: {currentPawn.wallsLeft})
            </div>
            <div className="flex flex-col gap-2">
              <button
                type="button"
                disabled={game.phase !== "action" || currentSeat?.isBot}
                onClick={() => {
                  sound.playClick();
                  setSelectedWall(null);
                  setHoverWall(null);
                  setMode("move");
                }}
                className={`font-monopoly-title cursor-pointer rounded-xl border-2 border-slate-900 py-2.5 text-sm font-black shadow-[0_3px_0_#0f172a] ${
                  mode === "move"
                    ? "bg-emerald-400 text-slate-950"
                    : "bg-white text-slate-800"
                }`}
              >
                ♟️ Piyon İlerlet
              </button>

              {currentPawn.wallsLeft > 0 && (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={game.phase !== "action" || currentSeat?.isBot}
                    onClick={() => {
                      sound.playClick();
                      setSelectedWall(null);
                      setMode("wall_h");
                    }}
                    className={`font-monopoly-title cursor-pointer rounded-xl border-2 border-slate-900 py-2.5 text-xs font-black shadow-[0_3px_0_#0f172a] ${
                      mode === "wall_h"
                        ? "bg-amber-400 text-slate-950"
                        : "bg-white text-slate-800"
                    }`}
                  >
                    🧱 Yatay Duvar
                  </button>
                  <button
                    type="button"
                    disabled={game.phase !== "action" || currentSeat?.isBot}
                    onClick={() => {
                      sound.playClick();
                      setSelectedWall(null);
                      setMode("wall_v");
                    }}
                    className={`font-monopoly-title cursor-pointer rounded-xl border-2 border-slate-900 py-2.5 text-xs font-black shadow-[0_3px_0_#0f172a] ${
                      mode === "wall_v"
                        ? "bg-amber-400 text-slate-950"
                        : "bg-white text-slate-800"
                    }`}
                  >
                    🧱 Dikey Duvar
                  </button>
                </div>
              )}

              {mode !== "move" &&
                selectedWall &&
                game.phase === "action" &&
                !currentSeat?.isBot && (
                  <button
                    type="button"
                    onClick={() =>
                      confirmPlaceWall(selectedWall[0], selectedWall[1])
                    }
                    className="font-monopoly-title mt-1 w-full cursor-pointer rounded-xl border-3 border-slate-900 bg-emerald-400 py-3 text-base font-black text-slate-950 shadow-[0_4px_0_#0f172a] transition hover:bg-emerald-300 active:translate-y-0.5 active:shadow-none"
                  >
                    🧱 Duvarı Yerleştir
                  </button>
                )}
            </div>
          </div>

          <div className="rounded-2xl border-2 border-slate-900/15 bg-white p-3 text-xs font-bold leading-relaxed text-slate-700">
            • Rakip tam önündeyse üstünden zıplayabilirsin!
            <br />• Duvar koymak için <b>Yatay</b> veya <b>Dikey Duvar</b> seç,
            kesişim noktasına dokunup önizle ve <b>Duvarı Yerleştir</b> ile onayla.
            <br />• Tahta kenarındaki renkli şeritler her oyuncunun hedef kenarını gösterir.
          </div>
        </div>
      }
    />
  );
}
