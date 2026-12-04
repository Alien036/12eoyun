"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { RotateCw } from "lucide-react";
import type { MultiplayerFinalStanding, MultiplayerSeat } from "@/lib/firestore";
import { sound } from "@/lib/sound";
import { TabletopGameShell } from "../shared/TabletopGameShell";
import { TABLETOP_PALETTES, finalizeTabletopMatch } from "../shared/tabletopHelpers";
import { TERRAIN_META, type DominoTile } from "./tiles";
import {
  advanceKingdominoTurn,
  applyKingdominoDiscard,
  applyKingdominoPickNext,
  applyKingdominoPlace,
  createInitialKingdominoState,
  findAllValidDominoSpots,
  runKingdominoBotAction,
  scoreKingdom,
  type KingdominoState,
} from "./engine";

interface KingdominoViewProps {
  seats: MultiplayerSeat[];
  onBackToHub: () => void;
  onRequestNewGameWithGate: () => void;
}

function DominoCard({
  tile,
  pickedName,
  pickedColorBg,
  selectable,
  onClick,
}: {
  tile: DominoTile;
  pickedName?: string;
  pickedColorBg?: string;
  selectable?: boolean;
  onClick?: () => void;
}) {
  const mA = TERRAIN_META[tile.a.terrain];
  const mB = TERRAIN_META[tile.b.terrain];

  return (
    <button
      type="button"
      disabled={!selectable}
      onClick={onClick}
      className={`flex w-full items-center justify-between gap-2 rounded-xl border-2 border-slate-900 p-1.5 transition ${
        selectable
          ? "cursor-pointer bg-white shadow-[0_3px_0_#0f172a] hover:bg-amber-50 active:translate-y-0.5"
          : "bg-slate-100/90"
      }`}
    >
      <div className="flex items-center gap-1">
        <span className="w-6 text-center text-[11px] font-black text-slate-600">
          #{tile.id}
        </span>
        <div
          className={`flex h-9 w-11 flex-col items-center justify-center rounded-lg border border-slate-900 ${mA.bg}`}
        >
          <span className="text-sm leading-none">{mA.icon}</span>
          {tile.a.crowns > 0 && (
            <span className="text-[9px] font-black leading-none">
              {"👑".repeat(tile.a.crowns)}
            </span>
          )}
        </div>
        <div
          className={`flex h-9 w-11 flex-col items-center justify-center rounded-lg border border-slate-900 ${mB.bg}`}
        >
          <span className="text-sm leading-none">{mB.icon}</span>
          {tile.b.crowns > 0 && (
            <span className="text-[9px] font-black leading-none">
              {"👑".repeat(tile.b.crowns)}
            </span>
          )}
        </div>
      </div>

      {pickedName ? (
        <span
          className={`rounded-lg border border-slate-900 px-2 py-0.5 text-[10px] font-black text-white ${pickedColorBg}`}
        >
          {pickedName}
        </span>
      ) : selectable ? (
        <span className="rounded-lg bg-emerald-400 px-2 py-0.5 text-[10px] font-black text-slate-950">
          Seç
        </span>
      ) : null}
    </button>
  );
}

export function KingdominoView({
  seats,
  onBackToHub,
  onRequestNewGameWithGate,
}: KingdominoViewProps) {
  const [game, setGame] = useState<KingdominoState>(() =>
    createInitialKingdominoState(seats.length)
  );
  const [rotation, setRotation] = useState(0);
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

  const activePlayerIdx = game.draftOrder[game.draftStep] ?? 0;
  const currentSeat = seats[activePlayerIdx];
  const currentKingdom = game.kingdoms[activePlayerIdx];

  useEffect(() => {
    if (game.phase !== "game_over" || recordedRef.current) return;
    recordedRef.current = true;
    sound.playVictory();
    const rawScores = game.kingdoms.map((k) => scoreKingdom(k));
    const summaries = rawScores.map((sc) => `${sc} Krallık Puanı`);
    void finalizeTabletopMatch({
      game: "kingdomino",
      seats,
      rawScores,
      statSummaries: summaries,
      modeLabel: `${seats.length} Kişilik Krallık`,
    }).then((res) => {
      if (!unmountedRef.current) setFinalStandings(res);
    });
  }, [game.phase, game.kingdoms, seats]);

  useEffect(() => {
    if (game.phase !== "place_and_pick" || !currentSeat?.isBot) return;
    const t = setTimeout(() => {
      if (unmountedRef.current) return;
      const res = runKingdominoBotAction(game);
      sound.playTabletopTilePlace();
      setGame(res.nextState);
      setBanner(`🤖 ${currentSeat.player.name} ${res.description}`);
    }, 750);
    return () => clearTimeout(t);
  }, [game, currentSeat]);

  const validAnchorSpots = useMemo(() => {
    if (
      game.phase !== "place_and_pick" ||
      currentSeat?.isBot ||
      game.placedCurrentTile ||
      !game.pendingTile
    ) {
      return new Set<string>();
    }
    return new Set(
      findAllValidDominoSpots(currentKingdom, game.pendingTile, rotation).map(
        ([r, c]) => `${r},${c}`
      )
    );
  }, [game, currentSeat?.isBot, currentKingdom, rotation]);

  const canFitAnyRotation = useMemo(() => {
    if (!game.pendingTile) return false;
    return [0, 1, 2, 3].some(
      (rot) => findAllValidDominoSpots(currentKingdom, game.pendingTile!, rot).length > 0
    );
  }, [currentKingdom, game.pendingTile]);

  const hudPlayers = seats.map((seat, idx) => {
    const k = game.kingdoms[idx];
    const pts = scoreKingdom(k);
    return {
      seat,
      scoreLabel: `${pts} P`,
      secondaryLabel: "5×5 Krallık",
      extraNode: (
        <div className="grid w-fit grid-cols-5 gap-0.5 rounded border border-slate-900/20 bg-white p-0.5">
          {k.map((row, r) =>
            row.map((cell, c) => (
              <div
                key={`${r}-${c}`}
                className={`h-2.5 w-2.5 rounded-[2px] ${
                  cell ? TERRAIN_META[cell.terrain].bg : "bg-slate-100"
                }`}
              />
            ))
          )}
        </div>
      ),
    };
  });

  const stepNeeded = !game.placedCurrentTile
    ? "1) Elindeki dominoyu döndürüp yeşil karelere yerleştir!"
    : !game.pickedNextTile && game.nextOffer.length > 0
    ? "2) Sağ panelden sonraki tur için bir domino seç!"
    : "Tur tamamlandı — sırayı geçebilirsiniz.";

  return (
    <TabletopGameShell
      gameKey="kingdomino"
      title="Kingdomino"
      icon="👑"
      subtitle={`Tur ${game.round}`}
      players={hudPlayers}
      activeIndex={activePlayerIdx}
      turnNumber={game.round}
      statusText={stepNeeded}
      actionBanner={banner}
      pendingContinue={
        game.phase === "turn_done"
          ? {
              label: "➡️ Sırayı Geç",
              detail: game.lastEventText ?? undefined,
              onContinue: () => {
                setBanner(null);
                setRotation(0);
                setGame((prev) => advanceKingdominoTurn(prev));
              },
            }
          : null
      }
      onBackToHub={onBackToHub}
      onRestartWithGate={onRequestNewGameWithGate}
      finalStandings={finalStandings}
      centerContent={
        <div className="flex h-full w-full flex-col items-center justify-center gap-2 p-2">
          <div className="flex items-center gap-2 text-sm font-black text-slate-900">
            <span>{currentSeat.player.avatar}</span>
            <span>{currentSeat.player.name} Krallığı (5×5)</span>
            <span className="rounded-lg bg-amber-300 px-2 py-0.5 text-xs">
              {scoreKingdom(currentKingdom)} Puan
            </span>
          </div>

          <div className="grid aspect-square h-full max-h-[calc(100vh-11rem)] grid-cols-5 grid-rows-5 gap-1.5 rounded-2xl border-4 border-slate-900 bg-[#E6D6B8] p-2.5 shadow-[0_8px_0_#0f172a]">
            {currentKingdom.map((row, r) =>
              row.map((cell, c) => {
                const isAnchor = validAnchorSpots.has(`${r},${c}`);
                if (cell) {
                  const meta = TERRAIN_META[cell.terrain];
                  return (
                    <div
                      key={`${r}-${c}`}
                      className={`flex flex-col items-center justify-center rounded-xl border-2 border-slate-900 ${meta.bg} shadow-sm`}
                    >
                      <span className="text-2xl leading-none">{meta.icon}</span>
                      {cell.crowns > 0 && (
                        <span className="mt-0.5 text-xs font-black">
                          {"👑".repeat(cell.crowns)}
                        </span>
                      )}
                    </div>
                  );
                }

                return (
                  <button
                    key={`${r}-${c}`}
                    type="button"
                    disabled={!isAnchor}
                    onClick={() => {
                      sound.playTabletopTilePlace();
                      setGame((prev) =>
                        applyKingdominoPlace(prev, r, c, rotation)
                      );
                    }}
                    className={`flex items-center justify-center rounded-xl border-2 transition ${
                      isAnchor
                        ? "cursor-pointer border-emerald-700 bg-emerald-200 ring-2 ring-emerald-400 hover:bg-emerald-300"
                        : "border-slate-900/15 bg-white/50"
                    }`}
                  >
                    {isAnchor && (
                      <span className="text-sm font-black text-emerald-950">
                        +
                      </span>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>
      }
      rightPanelContent={
        <div className="space-y-3">
          {/* ELDEKİ YERLEŞTİRİLECEK DOMİNO */}
          {game.pendingTile && !game.placedCurrentTile && (
            <div className="space-y-2 rounded-2xl border-2 border-slate-900 bg-amber-100 p-3">
              <div className="text-xs font-black uppercase text-amber-950">
                1. Yerleştirilecek Domino (#{game.pendingTile.id})
              </div>
              <div className="flex items-center justify-center gap-2 py-1">
                <div
                  className={`flex items-center gap-1 rounded-xl border-2 border-slate-900 bg-white p-1.5 ${
                    rotation === 1
                      ? "flex-col"
                      : rotation === 2
                      ? "flex-row-reverse"
                      : rotation === 3
                      ? "flex-col-reverse"
                      : "flex-row"
                  }`}
                >
                  {[game.pendingTile.a, game.pendingTile.b].map((half, i) => {
                    const m = TERRAIN_META[half.terrain];
                    return (
                      <div
                        key={i}
                        className={`flex h-12 w-12 flex-col items-center justify-center rounded-lg border border-slate-900 ${m.bg}`}
                      >
                        <span className="text-lg leading-none">{m.icon}</span>
                        {half.crowns > 0 && (
                          <span className="text-[10px]">
                            {"👑".repeat(half.crowns)}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              <button
                type="button"
                disabled={currentSeat?.isBot}
                onClick={() => {
                  sound.playClick();
                  setRotation((r) => (r + 1) % 4);
                }}
                className="font-monopoly-title flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-slate-900 bg-amber-300 py-2 text-sm font-black text-slate-950 shadow-[0_3px_0_#0f172a]"
              >
                <RotateCw className="h-4 w-4" />
                Döndür ({rotation * 90}°)
              </button>

              {!canFitAnyRotation && !currentSeat?.isBot && (
                <button
                  type="button"
                  onClick={() => {
                    sound.playInvalid();
                    setGame((prev) => applyKingdominoDiscard(prev));
                  }}
                  className="w-full cursor-pointer rounded-xl border-2 border-slate-900 bg-rose-300 py-2 text-xs font-black text-rose-950"
                >
                  🗑️ Sığmıyor — Iskartaya At
                </button>
              )}
            </div>
          )}

          {/* SONRAKİ TUR SEÇİMİ */}
          {game.nextOffer.length > 0 && (
            <div className="space-y-2 rounded-2xl border-2 border-slate-900 bg-[#FBF6E9] p-3">
              <div className="text-xs font-black uppercase text-slate-700">
                2. Sonraki Tur Dominosu Seç
              </div>
              <div className="space-y-1.5">
                {game.nextOffer.map((slot, idx) => (
                  <DominoCard
                    key={slot.tile.id}
                    tile={slot.tile}
                    pickedName={
                      slot.pickedBy !== null
                        ? seats[slot.pickedBy].player.name.split(" ")[0]
                        : undefined
                    }
                    pickedColorBg={
                      slot.pickedBy !== null
                        ? TABLETOP_PALETTES[slot.pickedBy % 4].bg
                        : undefined
                    }
                    selectable={
                      game.phase === "place_and_pick" &&
                      !currentSeat?.isBot &&
                      !game.pickedNextTile &&
                      slot.pickedBy === null
                    }
                    onClick={() => {
                      sound.playTabletopGemCollect();
                      setGame((prev) => applyKingdominoPickNext(prev, idx));
                    }}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      }
    />
  );
}
