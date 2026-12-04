"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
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
      const res = runQuoridorBotAction(game);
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

  const handleWallClick = (r: number, c: number) => {
    if (game.phase !== "action" || currentSeat?.isBot || mode === "move") return;
    const ori = mode === "wall_h" ? "h" : "v";
    if (!canPlaceQuoridorWall(game, r, c, ori)) {
      sound.playInvalid();
      setBanner("❌ Geçersiz duvar! Başka duvarla çakışıyor veya yolu tamamen kapatıyor.");
      return;
    }
    sound.playTabletopWallBuild();
    setHoverWall(null);
    setMode("move");
    setGame((prev) => applyQuoridorPlaceWall(prev, r, c, ori));
    setBanner(`${currentSeat.player.name} ${ori === "h" ? "Yatay" : "Dikey"} duvar ördü!`);
  };

  const hudPlayers = seats.map((seat, idx) => {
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
  });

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
          : "Tahta kesişim noktalarına dokunarak 2 karelik duvar yerleştir (yol kapatılamaz!)."
      }
      actionBanner={banner}
      pendingContinue={
        game.phase === "turn_done"
          ? {
              label: "➡️ Sırayı Geç",
              onContinue: () => {
                setBanner(null);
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
          <div className="relative aspect-square h-full max-h-[calc(100vh-8.2rem)] rounded-2xl border-4 border-slate-900 bg-[#D7B98E] p-2.5 shadow-[0_8px_0_#0f172a]">
            {/* 9x9 KARE IZGARASI */}
            <div className="relative grid h-full w-full grid-cols-9 grid-rows-9 gap-1.5">
              {Array.from({ length: 9 }).map((_, r) =>
                Array.from({ length: 9 }).map((__, c) => {
                  const isLegal = legalMoves.has(`${r},${c}`);
                  const pawnIdx = game.pawns.findIndex(
                    (p) => p.r === r && p.c === c
                  );
                  const isGoalTop = r === 0;
                  const isGoalBot = r === 8;

                  return (
                    <button
                      key={`${r}-${c}`}
                      type="button"
                      onClick={() => handleCellClick(r, c)}
                      className={`relative flex items-center justify-center rounded-lg border-2 transition ${
                        isLegal
                          ? "cursor-pointer border-emerald-700 bg-emerald-200 ring-2 ring-emerald-400 hover:bg-emerald-300"
                          : isGoalTop || isGoalBot
                          ? "border-slate-900/25 bg-[#FBF6E9]"
                          : "border-slate-900/20 bg-[#F3E5CA]"
                      }`}
                    >
                      {pawnIdx >= 0 && (
                        <motion.div
                          layoutId={`quoridor-pawn-${pawnIdx}`}
                          className={`flex h-[82%] w-[82%] items-center justify-center rounded-full border-3 border-slate-900 text-lg text-white shadow-[0_3px_0_#0f172a] ${
                            TABLETOP_PALETTES[pawnIdx].bg
                          }`}
                        >
                          {seats[pawnIdx].player.avatar}
                        </motion.div>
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

              {/* DUVAR YERLEŞTİRME KESİŞİM NOKTALARI */}
              {mode !== "move" &&
                game.phase === "action" &&
                !currentSeat?.isBot &&
                Array.from({ length: 8 }).map((_, wr) =>
                  Array.from({ length: 8 }).map((__, wc) => {
                    const ori = mode === "wall_h" ? "h" : "v";
                    const valid = canPlaceQuoridorWall(game, wr, wc, ori);
                    const isHover =
                      hoverWall && hoverWall[0] === wr && hoverWall[1] === wc;
                    return (
                      <React.Fragment key={`w_${wr}_${wc}`}>
                        {isHover && (
                          <div
                            style={
                              ori === "h"
                                ? {
                                    top: `calc(${((wr + 1) / 9) * 100}% - 5px)`,
                                    left: `calc(${(wc / 9) * 100}% + 2px)`,
                                    width: `calc(${(2 / 9) * 100}% - 4px)`,
                                    height: "10px",
                                  }
                                : {
                                    left: `calc(${((wc + 1) / 9) * 100}% - 5px)`,
                                    top: `calc(${(wr / 9) * 100}% + 2px)`,
                                    height: `calc(${(2 / 9) * 100}% - 4px)`,
                                    width: "10px",
                                  }
                            }
                            className={`pointer-events-none absolute z-30 rounded-full border-2 ${
                              valid
                                ? "border-emerald-950 bg-emerald-400/90"
                                : "border-rose-950 bg-rose-500/85"
                            }`}
                          />
                        )}
                        <button
                          type="button"
                          onMouseEnter={() => setHoverWall([wr, wc])}
                          onMouseLeave={() => setHoverWall(null)}
                          onClick={() => handleWallClick(wr, wc)}
                          style={{
                            top: `calc(${((wr + 1) / 9) * 100}% - 10px)`,
                            left: `calc(${((wc + 1) / 9) * 100}% - 10px)`,
                          }}
                          className={`absolute z-30 h-5 w-5 cursor-pointer rounded-full border transition ${
                            valid
                              ? "border-amber-900 bg-amber-300/85 hover:scale-125 hover:bg-emerald-400"
                              : "border-transparent bg-transparent hover:bg-rose-400/40"
                          }`}
                        />
                      </React.Fragment>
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
            </div>
          </div>

          <div className="rounded-2xl border-2 border-slate-900/15 bg-white p-3 text-xs font-bold leading-relaxed text-slate-700">
            • Rakip tam önündeyse üstünden zıplayabilirsin!
            <br />• Duvar koymak için <b>Yatay</b> veya <b>Dikey Duvar</b> seçip
            tahtadaki sarı kesişim noktalarına tıkla.
            <br />• Hiçbir oyuncunun hedef yolunu tamamen kapatamazsın (BFS kontrolü aktiftir).
          </div>
        </div>
      }
    />
  );
}
