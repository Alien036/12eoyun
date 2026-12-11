"use client";

import { getSeatBotDifficulty } from "@/lib/aiDifficulty";

import React, { useEffect, useMemo, useRef, useState } from "react";
import type { MultiplayerFinalStanding, MultiplayerSeat } from "@/lib/firestore";
import { sound } from "@/lib/sound";
import { TabletopGameShell } from "../shared/TabletopGameShell";
import { finalizeTabletopMatch } from "../shared/tabletopHelpers";
import {
  AZUL_COLOR_META,
  AZUL_COLORS,
  FLOOR_PENALTIES,
  advanceAzulTurn,
  applyAzulMove,
  canPlaceInPatternLine,
  chooseAzulBotMove,
  createInitialAzulState,
  getWallColorAt,
  type AzulColor,
  type AzulState,
} from "./engine";

interface AzulViewProps {
  seats: MultiplayerSeat[];
  onBackToHub: () => void;
  onRequestNewGameWithGate: () => void;
}

export function AzulView({
  seats,
  onBackToHub,
  onRequestNewGameWithGate,
}: AzulViewProps) {
  const [game, setGame] = useState<AzulState>(() =>
    createInitialAzulState(seats.length)
  );
  const [selected, setSelected] = useState<{
    sourceType: "factory" | "center";
    factoryIndex: number;
    color: AzulColor;
    count: number;
  } | null>(null);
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
  const currentBoard = game.boards[game.turnIndex];

  const finishMatch = async (endState: AzulState) => {
    if (recordedRef.current) return;
    recordedRef.current = true;
    sound.playVictory();
    const rawScores = endState.boards.map((b) => b.score);
    const summaries = endState.boards.map((b) => `${b.score} Puan`);
    const standings = await finalizeTabletopMatch({
      game: "azul",
      seats,
      rawScores,
      statSummaries: summaries,
      modeLabel: `${seats.length} Kişilik Mozaik`,
    });
    if (!unmountedRef.current) {
      setFinalStandings(standings);
    }
  };

  useEffect(() => {
    if (game.phase === "game_over") {
      void finishMatch(game);
    }
  }, [game.phase]);

  // Bot sırası: sakin tempo ile taş seç ve yerleştir, sonra manuel onay bekle
  useEffect(() => {
    if (game.phase !== "pick" || !currentSeat?.isBot) return;

    const timer = setTimeout(() => {
      if (unmountedRef.current) return;
      const move = chooseAzulBotMove(game, getSeatBotDifficulty(currentSeat));
      const res = applyAzulMove(
        game,
        move.sourceType,
        move.factoryIndex,
        move.color,
        move.targetRow
      );
      if (res.scoredNow) sound.playTabletopScorePop();
      else sound.playTabletopTilePlace();

      setSelected(null);
      setGame(res.nextState);
      const targetText =
        move.targetRow === "floor"
          ? "Alt Kırık Sırasına"
          : `${move.targetRow + 1}. Sıra Hattına`;
      setBanner(
        `🤖 ${currentSeat.player.name} ${AZUL_COLOR_META[move.color].label} taşları ${targetText} yerleştirdi!`
      );
    }, 750);

    return () => clearTimeout(timer);
  }, [game, currentSeat]);

  const handleSelectTileGroup = (
    sourceType: "factory" | "center",
    factoryIndex: number,
    color: AzulColor
  ) => {
    if (game.phase !== "pick" || currentSeat?.isBot) return;
    const pool =
      sourceType === "factory" ? game.factories[factoryIndex] : game.center;
    const count = pool.filter((c) => c === color).length;
    if (count === 0) return;
    sound.playTabletopGemCollect();
    setSelected({ sourceType, factoryIndex, color, count });
  };

  const handlePlaceToRow = (targetRow: number | "floor") => {
    if (!selected || game.phase !== "pick" || currentSeat?.isBot) return;
    if (
      targetRow !== "floor" &&
      !canPlaceInPatternLine(currentBoard, targetRow, selected.color)
    ) {
      sound.playInvalid();
      return;
    }

    const res = applyAzulMove(
      game,
      selected.sourceType,
      selected.factoryIndex,
      selected.color,
      targetRow
    );
    if (res.scoredNow) sound.playTabletopScorePop();
    else sound.playTabletopTilePlace();

    setSelected(null);
    setGame(res.nextState);
    if (res.nextState.lastRoundSummary && res.scoredNow) {
      setBanner(res.nextState.lastRoundSummary);
    } else {
      setBanner(
        `${currentSeat.player.name}, ${selected.count} adet ${AZUL_COLOR_META[selected.color].label} yerleştirdi.`
      );
    }
  };

  const handleContinueTurn = () => {
    setBanner(null);
    setSelected(null);
    setGame((prev) => advanceAzulTurn(prev));
  };

  const hudPlayers = useMemo(
    () =>
      seats.map((seat, idx) => {
        const b = game.boards[idx];
        const wallFilled = b.wall.flat().filter(Boolean).length;
        return {
          seat,
          scoreLabel: `${b.score} P`,
          secondaryLabel: `${wallFilled}/25 Çini`,
          badgeText: b.hasFirstToken ? "1. Sıra" : undefined,
          extraNode: (
            <div className="grid w-fit grid-cols-5 gap-0.5 rounded-lg border border-slate-900/30 bg-white p-1">
              {b.wall.map((row, r) =>
                row.map((cell, c) => {
                  const targetColor = getWallColorAt(r, c);
                  return (
                    <div
                      key={`${r}-${c}`}
                      className={`h-3 w-3 rounded-[3px] border border-slate-900/20 ${
                        cell
                          ? AZUL_COLOR_META[cell].bg
                          : AZUL_COLOR_META[targetColor].light
                      }`}
                    />
                  );
                })
              )}
            </div>
          ),
        };
      }),
    [game.boards, seats]
  );

  const statusText =
    game.phase === "game_over"
      ? "Mozaik duvar tamamlandı!"
      : game.phase === "turn_done"
      ? "Hamle tamamlandı — sırayı geçebilirsiniz."
      : selected
      ? `${selected.count}× ${AZUL_COLOR_META[selected.color].label} seçildi → Sol sıranızdan bir satıra dokunun!`
      : "Ortadaki tabaklardan veya havuzdan tek bir renk seçin.";

  return (
    <TabletopGameShell
      gameKey="azul"
      title="Azul"
      icon="💠"
      subtitle={`Tur ${game.round}`}
      players={hudPlayers}
      activeIndex={game.turnIndex}
      turnNumber={game.round}
      statusText={statusText}
      actionBanner={banner}
      pendingContinue={
        game.phase === "turn_done"
          ? {
              label: "➡️ Sırayı Geç",
              detail: game.lastRoundSummary ?? undefined,
              onContinue: handleContinueTurn,
            }
          : null
      }
      onBackToHub={onBackToHub}
      onRestartWithGate={onRequestNewGameWithGate}
      finalStandings={finalStandings}
      centerContent={
        <div className="flex h-full w-full flex-col justify-between gap-2 p-1">
          {/* ÜST: TABAKLAR & ORTA HAVUZ */}
          <div className="flex flex-wrap items-center justify-center gap-2.5 rounded-2xl border-2 border-slate-900/20 bg-[#FBF6E9] p-2.5">
            {game.factories.map((fac, fIdx) => (
              <div
                key={fIdx}
                className="grid h-24 w-24 grid-cols-2 place-items-center gap-1 rounded-full border-3 border-slate-900 bg-white p-2.5 shadow-[0_4px_0_#0f172a]"
              >
                {fac.length === 0 ? (
                  <span className="col-span-2 text-xs font-bold text-slate-400">
                    Boş
                  </span>
                ) : (
                  fac.map((color, tIdx) => {
                    const meta = AZUL_COLOR_META[color];
                    const isPicked =
                      selected?.sourceType === "factory" &&
                      selected.factoryIndex === fIdx &&
                      selected.color === color;
                    return (
                      <button
                        key={tIdx}
                        type="button"
                        onClick={() =>
                          handleSelectTileGroup("factory", fIdx, color)
                        }
                        className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border-2 border-slate-900 text-sm text-white shadow-sm transition-transform active:scale-90 ${
                          meta.bg
                        } ${isPicked ? "ring-4 ring-yellow-400 scale-110" : "hover:scale-105"}`}
                      >
                        {meta.icon}
                      </button>
                    );
                  })
                )}
              </div>
            ))}

            {/* ORTA HAVUZ */}
            <div className="flex min-h-[5rem] min-w-[9rem] max-w-xs flex-wrap items-center justify-center gap-1.5 rounded-2xl border-3 border-dashed border-slate-900 bg-amber-50/90 px-3 py-2">
              {game.firstTokenAvailable && (
                <span
                  title="İlk Oyuncu Pulu (-1 Puan)"
                  className="flex h-7 w-7 items-center justify-center rounded-lg border-2 border-slate-900 bg-white text-xs font-black text-slate-900 shadow"
                >
                  1.
                </span>
              )}
              {game.center.length === 0 ? (
                <span className="text-xs font-bold text-slate-500">
                  Orta Havuz Boş
                </span>
              ) : (
                AZUL_COLORS.map((color) => {
                  const cnt = game.center.filter((c) => c === color).length;
                  if (cnt === 0) return null;
                  const meta = AZUL_COLOR_META[color];
                  const isPicked =
                    selected?.sourceType === "center" &&
                    selected.color === color;
                  return (
                    <button
                      key={color}
                      type="button"
                      onClick={() => handleSelectTileGroup("center", -1, color)}
                      className={`flex cursor-pointer items-center gap-1 rounded-lg border-2 border-slate-900 px-2 py-1 text-xs font-black text-white shadow-[0_2px_0_#0f172a] transition ${
                        meta.bg
                      } ${isPicked ? "ring-4 ring-yellow-400 scale-105" : "hover:scale-105"}`}
                    >
                      <span>{meta.icon}</span>
                      <span>×{cnt}</span>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* ALT: AKTİF OYUNCU MOZAİK TAHTASI */}
          <div className="flex flex-1 flex-col items-center justify-center rounded-2xl border-2 border-slate-900 bg-[#E6F1F5] p-3">
            <div className="mb-2 flex items-center gap-2 text-sm font-black text-slate-900">
              <span>{currentSeat.player.avatar}</span>
              <span>{currentSeat.player.name} — Kişisel Çini Panosu</span>
            </div>

            <div className="flex items-center gap-5">
              {/* SOL: SIRA HATLARI (1..5) */}
              <div className="flex flex-col gap-2">
                {currentBoard.patternLines.map((line, rIdx) => {
                  const cap = rIdx + 1;
                  const valid =
                    !!selected &&
                    game.phase === "pick" &&
                    !currentSeat.isBot &&
                    canPlaceInPatternLine(currentBoard, rIdx, selected.color);
                  const overflow =
                    valid && selected
                      ? Math.max(0, selected.count - (cap - line.count))
                      : 0;
                  return (
                    <button
                      key={rIdx}
                      type="button"
                      disabled={!valid}
                      onClick={() => handlePlaceToRow(rIdx)}
                      className={`flex items-center justify-end gap-1.5 rounded-xl border-2 px-2 py-1 transition ${
                        valid
                          ? overflow > 0
                            ? "cursor-pointer border-amber-700 bg-amber-100 ring-2 ring-amber-400 hover:bg-amber-200"
                            : "cursor-pointer border-emerald-700 bg-emerald-100 ring-2 ring-emerald-400 hover:bg-emerald-200"
                          : "border-slate-900/20 bg-white/75"
                      }`}
                    >
                      {overflow > 0 && (
                        <span className="mr-1 rounded-md border border-rose-800 bg-rose-500 px-1.5 py-0.5 text-[10px] font-black text-white shadow-sm">
                          +{overflow} kırık!
                        </span>
                      )}
                      {Array.from({ length: cap }).map((_, sIdx) => {
                        const filled = sIdx < line.count && line.color;
                        return (
                          <div
                            key={sIdx}
                            className={`flex h-8 w-8 items-center justify-center rounded-lg border-2 border-slate-900 text-sm font-bold text-white ${
                              filled
                                ? AZUL_COLOR_META[line.color!].bg
                                : "bg-slate-200/80"
                            }`}
                          >
                            {filled ? AZUL_COLOR_META[line.color!].icon : ""}
                          </div>
                        );
                      })}
                      <span className="ml-1 text-xs font-black text-slate-700">
                        ➔
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* SAĞ: 5x5 MOZAİK DUVAR */}
              <div className="grid grid-cols-5 gap-1.5 rounded-2xl border-3 border-slate-900 bg-white p-2.5 shadow-[0_4px_0_#0f172a]">
                {currentBoard.wall.map((row, r) =>
                  row.map((cell, c) => {
                    const targetColor = getWallColorAt(r, c);
                    const meta = AZUL_COLOR_META[targetColor];
                    return (
                      <div
                        key={`${r}-${c}`}
                        className={`flex h-9 w-9 items-center justify-center rounded-lg border-2 text-sm transition ${
                          cell
                            ? `border-slate-900 ${AZUL_COLOR_META[cell].bg} text-white shadow-[0_2px_0_#0f172a]`
                            : `border-slate-900/20 ${meta.light} opacity-75`
                        }`}
                      >
                        {meta.icon}
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* ALT: KIRIK TAŞ (CEZA) SATIRI */}
            <div className="mt-3 flex items-center gap-2">
              <button
                type="button"
                disabled={!selected || game.phase !== "pick" || currentSeat.isBot}
                onClick={() => handlePlaceToRow("floor")}
                className={`flex items-center gap-1.5 rounded-xl border-2 px-3 py-1.5 transition ${
                  selected && !currentSeat.isBot && game.phase === "pick"
                    ? "cursor-pointer border-rose-700 bg-rose-100 ring-2 ring-rose-400 hover:bg-rose-200"
                    : "border-slate-900/20 bg-white/80"
                }`}
              >
                <span className="mr-1 text-xs font-black text-rose-800">
                  {selected && !currentSeat.isBot && game.phase === "pick"
                    ? "⬇️ Buraya Bırak (Ceza):"
                    : "Kırık Sıra:"}
                </span>
                {FLOOR_PENALTIES.map((pen, idx) => {
                  const item = currentBoard.floorLine[idx];
                  return (
                    <div
                      key={idx}
                      className="flex flex-col items-center"
                    >
                      <div
                        className={`flex h-7 w-7 items-center justify-center rounded-md border-2 border-slate-900 text-xs font-black ${
                          item === "first"
                            ? "bg-white text-slate-900"
                            : item
                            ? `${AZUL_COLOR_META[item].bg} text-white`
                            : "bg-slate-100 text-slate-400"
                        }`}
                      >
                        {item === "first"
                          ? "1."
                          : item
                          ? AZUL_COLOR_META[item].icon
                          : ""}
                      </div>
                      <span className="text-[10px] font-black text-rose-700">
                        {pen}
                      </span>
                    </div>
                  );
                })}
              </button>
            </div>
          </div>
        </div>
      }
      rightPanelContent={
        <div className="space-y-3">
          {selected ? (
            <div className="rounded-2xl border-2 border-slate-900 bg-amber-100 p-3">
              <div className="mb-1 text-xs font-black uppercase text-amber-900">
                Seçilen Taş Grubu
              </div>
              <div className="flex items-center justify-between">
                <span className="font-monopoly-title text-lg font-black text-slate-900">
                  {selected.count}× {AZUL_COLOR_META[selected.color].icon}{" "}
                  {AZUL_COLOR_META[selected.color].label}
                </span>
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  className="cursor-pointer rounded-lg border border-slate-900 bg-white px-2 py-1 text-xs font-bold"
                >
                  İptal
                </button>
              </div>
              <p className="mt-1.5 text-xs font-bold text-slate-700">
                Tahtadaki yeşil parlayan bir sıra hattına tıklayın.
              </p>
            </div>
          ) : (
            <div className="rounded-2xl border-2 border-slate-900/20 bg-[#FBF6E9] p-3 text-xs font-bold leading-relaxed text-slate-700">
              1️⃣ Tabaklardan veya orta havuzdan aynı renkteki tüm taşları seç.
              <br />
              2️⃣ Kişisel panondaki uygun sıra hattına yerleştir.
              <br />
              3️⃣ Tüm tabaklar boşaldığında dolan satırlar duvara geçer ve kombo puan verir!
            </div>
          )}

          <div className="rounded-2xl border-2 border-slate-900/15 bg-white p-3">
            <div className="mb-1.5 text-xs font-black uppercase text-slate-700">
              Oyun Sonu Bonusları
            </div>
            <ul className="space-y-1 text-xs font-bold text-slate-600">
              <li>• Tam Yatay Satır: +2 Puan (oyunu bitirir)</li>
              <li>• Tam Dikey Sütun: +7 Puan</li>
              <li>• Aynı Renkten 5 Çini: +10 Puan</li>
            </ul>
          </div>
        </div>
      }
    />
  );
}
