"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { RotateCw } from "lucide-react";
import type { MultiplayerFinalStanding, MultiplayerSeat } from "@/lib/firestore";
import { sound } from "@/lib/sound";
import { TabletopGameShell } from "../shared/TabletopGameShell";
import { TABLETOP_PALETTES, finalizeTabletopMatch } from "../shared/tabletopHelpers";
import {
  getRotatedEdges,
  type CarcassonneTileDef,
} from "./tiles";
import { getSeatBotDifficulty } from "@/lib/aiDifficulty";
import {
  advanceCarcassonneTurn,
  applyCarcassonnePlaceTile,
  createInitialCarcassonneState,
  finishMeepleStep,
  getAvailableMeepleFeatures,
  getValidPlacements,
  runCarcassonneBotAction,
  type CarcassonneState,
  type PlacedTile,
} from "./engine";

interface CarcassonneViewProps {
  seats: MultiplayerSeat[];
  onBackToHub: () => void;
  onRequestNewGameWithGate: () => void;
}

const TileSvg = React.memo(function TileSvg({
  def,
  rotation,
  meeple,
  seats,
}: {
  def: CarcassonneTileDef;
  rotation: number;
  meeple?: PlacedTile["meeple"];
  seats: MultiplayerSeat[];
}) {
  const edges = getRotatedEdges(def, rotation);
  const roadSides = [0, 1, 2, 3].filter((i) => edges[i] === "road");

  return (
    <svg viewBox="0 0 100 100" className="h-full w-full block">
      {/* Çayır Zemini */}
      <rect width="100" height="100" fill="#9AE687" />

      {/* Şehir / Kale Kenarları */}
      {edges[0] === "city" && (
        <polygon points="0,0 100,0 74,30 26,30" fill="#B45309" stroke="#451A03" strokeWidth="2.5" />
      )}
      {edges[1] === "city" && (
        <polygon points="100,0 100,100 70,74 70,26" fill="#B45309" stroke="#451A03" strokeWidth="2.5" />
      )}
      {edges[2] === "city" && (
        <polygon points="0,100 100,100 74,70 26,70" fill="#B45309" stroke="#451A03" strokeWidth="2.5" />
      )}
      {edges[3] === "city" && (
        <polygon points="0,0 0,100 30,74 30,26" fill="#B45309" stroke="#451A03" strokeWidth="2.5" />
      )}

      {/* Birden fazla şehir kenarı bağlıysa merkezi doldur */}
      {def.citiesConnected !== false &&
        edges.filter((e) => e === "city").length >= 2 && (
          <rect x="26" y="26" width="48" height="48" fill="#B45309" />
        )}

      {/* Kalkan */}
      {def.shield && (
        <g transform="translate(50,36)">
          <circle r="9" fill="#2563EB" stroke="#FFFFFF" strokeWidth="2" />
          <text
            x="0"
            y="4"
            textAnchor="middle"
            fontSize="10"
            fill="#FFFFFF"
            fontWeight="bold"
          >
            🛡️
          </text>
        </g>
      )}

      {/* Yollar */}
      {roadSides.map((s) => {
        const coords =
          s === 0
            ? [50, 0, 50, 50]
            : s === 1
            ? [100, 50, 50, 50]
            : s === 2
            ? [50, 100, 50, 50]
            : [0, 50, 50, 50];
        return (
          <line
            key={s}
            x1={coords[0]}
            y1={coords[1]}
            x2={coords[2]}
            y2={coords[3]}
            stroke="#FEF3C7"
            strokeWidth="12"
            strokeLinecap="round"
          />
        );
      })}
      {roadSides.map((s) => {
        const coords =
          s === 0
            ? [50, 0, 50, 50]
            : s === 1
            ? [100, 50, 50, 50]
            : s === 2
            ? [50, 100, 50, 50]
            : [0, 50, 50, 50];
        return (
          <line
            key={`c_${s}`}
            x1={coords[0]}
            y1={coords[1]}
            x2={coords[2]}
            y2={coords[3]}
            stroke="#D97706"
            strokeWidth="2"
            strokeDasharray="4 4"
          />
        );
      })}

      {/* Manastır */}
      {def.monastery && (
        <g>
          <rect x="30" y="30" width="40" height="40" rx="8" fill="#FDE68A" stroke="#78350F" strokeWidth="3" />
          <text x="50" y="57" textAnchor="middle" fontSize="22">
            ⛪
          </text>
        </g>
      )}

      {/* Meeple / Takipçi */}
      {meeple && (
        <g transform="translate(50,50)">
          <circle
            r="16"
            fill={TABLETOP_PALETTES[meeple.playerIndex % 4].hex}
            stroke="#0F172A"
            strokeWidth="3.5"
          />
          <text x="0" y="5" textAnchor="middle" fontSize="14">
            {seats[meeple.playerIndex]?.player.avatar ?? "👤"}
          </text>
        </g>
      )}
    </svg>
  );
});

export function CarcassonneView({
  seats,
  onBackToHub,
  onRequestNewGameWithGate,
}: CarcassonneViewProps) {
  const [game, setGame] = useState<CarcassonneState>(() =>
    createInitialCarcassonneState(seats.length)
  );
  const [previewSpot, setPreviewSpot] = useState<{ r: number; c: number } | null>(
    null
  );
  const [banner, setBanner] = useState<string | null>(null);
  const [finalStandings, setFinalStandings] =
    useState<MultiplayerFinalStanding[] | null>(null);

  const unmountedRef = useRef(false);
  const recordedRef = useRef(false);
  const autoRotatedKeyRef = useRef<string | null>(null);

  useEffect(() => {
    unmountedRef.current = false;
    return () => {
      unmountedRef.current = true;
    };
  }, []);

  const currentSeat = seats[game.turnIndex];

  useEffect(() => {
    if (game.phase !== "game_over" || recordedRef.current) return;
    recordedRef.current = true;
    sound.playVictory();
    const rawScores = [...game.scores];
    const summaries = game.scores.map((sc) => `${sc} Puan`);
    void finalizeTabletopMatch({
      game: "carcassonne",
      seats,
      rawScores,
      statSummaries: summaries,
      modeLabel: `${seats.length} Kişilik İnşaat`,
    }).then((res) => {
      if (!unmountedRef.current) setFinalStandings(res);
    });
  }, [game.phase, game.scores, seats]);

  useEffect(() => {
    if (game.phase !== "place_tile" || !currentSeat?.isBot) return;
    const t = setTimeout(() => {
      if (unmountedRef.current) return;
      const res = runCarcassonneBotAction(game, getSeatBotDifficulty(currentSeat));
      if (res.nextState.lastEventText) sound.playTabletopScorePop();
      else sound.playTabletopTilePlace();
      setPreviewSpot(null);
      setGame(res.nextState);
      setBanner(
        `🤖 ${currentSeat.player.name}: ${res.description}${
          res.nextState.lastEventText ? ` (${res.nextState.lastEventText})` : ""
        }`
      );
    }, 800);
    return () => clearTimeout(t);
  }, [game, currentSeat]);

  // Yeni karo çekildiğinde varsayılan 0° açısında geçerli yer yoksa ilk geçerli açıyı otomatik seç
  useEffect(() => {
    if (
      game.phase !== "place_tile" ||
      currentSeat?.isBot ||
      !game.currentTile
    ) {
      return;
    }
    const drawKey = `${game.round}_${game.turnIndex}_${game.deck.length}`;
    if (autoRotatedKeyRef.current === drawKey) return;
    autoRotatedKeyRef.current = drawKey;

    if (
      getValidPlacements(game.board, game.currentTile, game.rotation).length === 0
    ) {
      for (const rot of [1, 2, 3]) {
        if (getValidPlacements(game.board, game.currentTile, rot).length > 0) {
          setGame((prev) => ({ ...prev, rotation: rot }));
          break;
        }
      }
    }
  }, [
    game.phase,
    game.round,
    game.turnIndex,
    game.deck.length,
    game.board,
    game.currentTile,
    game.rotation,
    currentSeat?.isBot,
  ]);

  const validSpots = useMemo(() => {
    if (
      game.phase !== "place_tile" ||
      currentSeat?.isBot ||
      !game.currentTile
    ) {
      return new Set<string>();
    }
    return new Set(
      getValidPlacements(game.board, game.currentTile, game.rotation).map(
        ([r, c]) => `${r},${c}`
      )
    );
  }, [
    game.phase,
    currentSeat?.isBot,
    game.currentTile,
    game.board,
    game.rotation,
  ]);

  const activePreview =
    previewSpot && validSpots.has(`${previewSpot.r},${previewSpot.c}`)
      ? previewSpot
      : null;

  const confirmPlaceTile = (r: number, c: number) => {
    sound.playTabletopTilePlace();
    setPreviewSpot(null);
    setGame((prev) => applyCarcassonnePlaceTile(prev, r, c));
  };

  // Dinamik tahta penceresi
  const bounds = useMemo(() => {
    let minR = 0,
      maxR = 0,
      minC = 0,
      maxC = 0;
    Object.values(game.board).forEach((t) => {
      if (t.r < minR) minR = t.r;
      if (t.r > maxR) maxR = t.r;
      if (t.c < minC) minC = t.c;
      if (t.c > maxC) maxC = t.c;
    });
    return {
      minR: minR - 1,
      maxR: maxR + 1,
      minC: minC - 1,
      maxC: maxC + 1,
    };
  }, [game.board]);

  const cols = bounds.maxC - bounds.minC + 1;
  const rows = bounds.maxR - bounds.minR + 1;
  const gridMax = Math.max(cols, rows, 5);
  const tileSizePx = Math.max(42, Math.min(82, Math.floor(480 / gridMax)));

  const meepleOptions = useMemo(() => {
    if (game.phase !== "place_meeple" || !game.lastPlacedKey) return [];
    return getAvailableMeepleFeatures(game, game.lastPlacedKey);
  }, [game]);

  const hudPlayers = seats.map((seat, idx) => ({
    seat,
    scoreLabel: `${game.scores[idx]} P`,
    secondaryLabel: `🧍 ${game.meeplesLeft[idx]}/7 Takipçi`,
  }));

  return (
    <TabletopGameShell
      gameKey="carcassonne"
      title="Carcassonne"
      icon="🏰"
      subtitle={`Kalan Karo: ${game.deck.length}`}
      players={hudPlayers}
      activeIndex={game.turnIndex}
      turnNumber={game.round}
      statusText={
        game.phase === "place_tile"
          ? activePreview
            ? "Önizleme hazır! Onaylamak için aynı kareye tekrar dokun veya 'Karoyu Yerleştir'e bas."
            : validSpots.size === 0
            ? "Bu açıda yer yok — Karoyu Döndür!"
            : "Sağdan karonu döndür, yeşil '+' karesine dokunup önizle ve yerleştir."
          : game.phase === "place_meeple"
          ? "İstersen yerleştirdiğin karoya bir Takipçi (Meeple) koy!"
          : "Tur tamamlandı — sırayı geçebilirsiniz."
      }
      actionBanner={banner}
      pendingContinue={
        game.phase === "turn_done"
          ? {
              label: "➡️ Sırayı Geç",
              detail: game.lastEventText ?? undefined,
              onContinue: () => {
                setBanner(null);
                setPreviewSpot(null);
                setGame((prev) => advanceCarcassonneTurn(prev));
              },
            }
          : null
      }
      onBackToHub={onBackToHub}
      onRestartWithGate={onRequestNewGameWithGate}
      finalStandings={finalStandings}
      centerContent={
        <div className="flex h-full w-full items-center justify-center overflow-auto p-2">
          <div
            style={{
              display: "grid",
              gridTemplateColumns: `repeat(${cols}, ${tileSizePx}px)`,
              gridTemplateRows: `repeat(${rows}, ${tileSizePx}px)`,
              gap: "3px",
            }}
            className="rounded-2xl border-3 border-slate-900/20 bg-[#E6F4DF] p-3"
          >
            {Array.from({ length: rows }).map((_, ri) =>
              Array.from({ length: cols }).map((__, ci) => {
                const r = bounds.minR + ri;
                const c = bounds.minC + ci;
                const key = `${r},${c}`;
                const placed = game.board[key];
                const isValid = validSpots.has(key);

                if (placed) {
                  return (
                    <div
                      key={key}
                      className={`overflow-hidden rounded-lg border-2 ${
                        game.lastPlacedKey === key
                          ? "border-yellow-400 ring-2 ring-yellow-400"
                          : "border-slate-900"
                      }`}
                    >
                      <TileSvg
                        def={placed.def}
                        rotation={placed.rotation}
                        meeple={placed.meeple}
                        seats={seats}
                      />
                    </div>
                  );
                }

                if (isValid) {
                  const isPreviewed =
                    activePreview?.r === r && activePreview?.c === c;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => {
                        if (isPreviewed) {
                          confirmPlaceTile(r, c);
                        } else {
                          sound.playClick();
                          setPreviewSpot({ r, c });
                        }
                      }}
                      className={`relative flex cursor-pointer items-center justify-center overflow-hidden rounded-lg border-2 transition ${
                        isPreviewed
                          ? "border-amber-500 ring-3 ring-amber-400 scale-105 z-10"
                          : "border-dashed border-emerald-700 bg-emerald-300/65 text-lg font-black text-emerald-950 hover:scale-105 hover:bg-emerald-400/80"
                      }`}
                    >
                      {isPreviewed && game.currentTile ? (
                        <div className="h-full w-full opacity-90">
                          <TileSvg
                            def={game.currentTile}
                            rotation={game.rotation}
                            seats={seats}
                          />
                        </div>
                      ) : (
                        "+"
                      )}
                    </button>
                  );
                }

                return (
                  <div
                    key={key}
                    className="rounded-lg border border-slate-900/5 bg-white/25"
                  />
                );
              })
            )}
          </div>
        </div>
      }
      rightPanelContent={
        <div className="space-y-3">
          {game.currentTile && game.phase === "place_tile" && (
            <div className="flex flex-col items-center gap-2.5 rounded-2xl border-2 border-slate-900 bg-[#FBF6E9] p-3">
              <div className="text-xs font-black uppercase text-slate-700">
                Çekilen Karo
              </div>
              <div className="h-28 w-28 overflow-hidden rounded-2xl border-3 border-slate-900 shadow-[0_4px_0_#0f172a]">
                <TileSvg
                  def={game.currentTile}
                  rotation={game.rotation}
                  seats={seats}
                />
              </div>
              <button
                type="button"
                disabled={currentSeat?.isBot}
                onClick={() => {
                  sound.playClick();
                  setGame((prev) => ({
                    ...prev,
                    rotation: (prev.rotation + 1) % 4,
                  }));
                }}
                className="font-monopoly-title flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-slate-900 bg-amber-300 py-2.5 text-sm font-black text-slate-950 shadow-[0_3px_0_#0f172a] active:translate-y-0.5 active:shadow-none"
              >
                <RotateCw className="h-4 w-4" />
                Karoyu Döndür ({game.rotation * 90}°)
              </button>

              {activePreview && !currentSeat?.isBot && (
                <button
                  type="button"
                  onClick={() => confirmPlaceTile(activePreview.r, activePreview.c)}
                  className="font-monopoly-title w-full cursor-pointer rounded-xl border-2 border-slate-900 bg-emerald-400 py-3 text-base font-black text-slate-950 shadow-[0_4px_0_#0f172a] hover:bg-emerald-300 active:translate-y-0.5 active:shadow-none"
                >
                  🏰 Karoyu Yerleştir
                </button>
              )}

              {validSpots.size === 0 ? (
                <div className="w-full rounded-xl border-2 border-rose-400 bg-rose-50 px-2.5 py-2 text-center text-xs font-black text-rose-800">
                  Bu açıda yer yok — Döndür
                </div>
              ) : (
                <div className="text-center text-xs font-bold text-slate-600">
                  {activePreview
                    ? "Onaylamak için butona bas veya aynı kareye tekrar dokun."
                    : `${validSpots.size} uygun yer var — önizlemek için yeşil '+' karesine dokun.`}
                </div>
              )}
            </div>
          )}

          {game.phase === "place_meeple" && (
            <div className="space-y-2 rounded-2xl border-2 border-slate-900 bg-amber-100 p-3">
              <div className="text-xs font-black uppercase text-amber-950">
                Takipçi (Meeple) Yerleştir
              </div>
              {meepleOptions.map((opt) => (
                <button
                  key={opt.feature}
                  type="button"
                  onClick={() => {
                    sound.playTabletopScorePop();
                    const next = finishMeepleStep(game, {
                      feature: opt.feature,
                      edgeIndex: opt.edgeIndex,
                    });
                    setGame(next);
                    if (next.lastEventText) setBanner(next.lastEventText);
                  }}
                  className="font-monopoly-title w-full cursor-pointer rounded-xl border-2 border-slate-900 bg-emerald-400 py-2.5 text-sm font-black text-slate-950 shadow-[0_3px_0_#0f172a]"
                >
                  🧍 {opt.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  sound.playClick();
                  const next = finishMeepleStep(game, null);
                  setGame(next);
                  if (next.lastEventText) setBanner(next.lastEventText);
                }}
                className="w-full cursor-pointer rounded-xl border-2 border-slate-900 bg-white py-2 text-xs font-black text-slate-800"
              >
                ⏭️ Takipçi Koymadan Bitir
              </button>
            </div>
          )}

          <div className="rounded-2xl border-2 border-slate-900/15 bg-white p-3 text-xs font-bold leading-relaxed text-slate-700">
            • Yollar ucu kapandığında (+1/karo), Kaleler surları birleşince
            (+2/karo +2/kalkan), Manastırlar 8 komşusu dolunca (+9 P) puan
            kazandırır ve takipçin eline döner!
          </div>
        </div>
      }
    />
  );
}
