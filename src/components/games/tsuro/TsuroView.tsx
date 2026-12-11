"use client";

import { getSeatBotDifficulty } from "@/lib/aiDifficulty";

import React, { useEffect, useRef, useState } from "react";
import { RotateCw } from "lucide-react";
import type { MultiplayerFinalStanding, MultiplayerSeat } from "@/lib/firestore";
import { sound } from "@/lib/sound";
import { TabletopGameShell } from "../shared/TabletopGameShell";
import { TABLETOP_PALETTES, finalizeTabletopMatch } from "../shared/tabletopHelpers";
import {
  PORT_COORDS,
  rotateTsuroPairs,
  type TsuroTileDef,
} from "./tiles";
import {
  TSURO_SIZE,
  advanceTsuroTurn,
  applyTsuroPlacement,
  chooseTsuroBotMove,
  createInitialTsuroState,
  traceTokenPath,
  type TsuroState,
} from "./engine";

interface TsuroViewProps {
  seats: MultiplayerSeat[];
  onBackToHub: () => void;
  onRequestNewGameWithGate: () => void;
}

const TsuroTileSvg = React.memo(function TsuroTileSvg({
  def,
  rotation,
  highlight = false,
  activePort,
}: {
  def: TsuroTileDef;
  rotation: number;
  highlight?: boolean;
  activePort?: number;
}) {
  const pairs = rotateTsuroPairs(def.pairs, rotation);
  const nonActivePaths: { d: string; idx: number }[] = [];
  let activePath: { d: string; idx: number } | null = null;

  pairs.forEach(([a, b], idx) => {
    const p1 = PORT_COORDS[a];
    const p2 = PORT_COORDS[b];
    const cx = 50 + (p1.x - 50) * 0.25 + (p2.x - 50) * 0.25;
    const cy = 50 + (p1.y - 50) * 0.25 + (p2.y - 50) * 0.25;
    const d = `M ${p1.x} ${p1.y} Q ${cx} ${cy} ${p2.x} ${p2.y}`;
    if (activePort !== undefined && (a === activePort || b === activePort)) {
      activePath = { d, idx };
    } else {
      nonActivePaths.push({ d, idx });
    }
  });

  return (
    <svg viewBox="0 0 100 100" className="h-full w-full block">
      <rect
        width="100"
        height="100"
        fill={highlight ? "#FEF3C7" : "#451A03"}
        stroke={highlight ? "#F59E0B" : "#78350F"}
        strokeWidth="3"
      />
      {nonActivePaths.map(({ d, idx }) => (
        <g key={idx} opacity={activePath ? 0.55 : 1}>
          <path
            d={d}
            fill="none"
            stroke="#0F172A"
            strokeWidth="11"
            strokeLinecap="round"
          />
          <path
            d={d}
            fill="none"
            stroke={highlight ? "#D97706" : "#FDE68A"}
            strokeWidth="6"
            strokeLinecap="round"
          />
        </g>
      ))}
      {activePath !== null && (
        <g>
          <path
            d={(activePath as { d: string; idx: number }).d}
            fill="none"
            stroke="#0F172A"
            strokeWidth="15"
            strokeLinecap="round"
          />
          <path
            d={(activePath as { d: string; idx: number }).d}
            fill="none"
            stroke="#22D3EE"
            strokeWidth="9"
            strokeLinecap="round"
          />
        </g>
      )}
    </svg>
  );
});

export function TsuroView({
  seats,
  onBackToHub,
  onRequestNewGameWithGate,
}: TsuroViewProps) {
  const [game, setGame] = useState<TsuroState>(() =>
    createInitialTsuroState(seats.length)
  );
  const [selectedHandIdx, setSelectedHandIdx] = useState(0);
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

  const currentSeat = seats[game.turnIndex];
  const currentToken = game.tokens[game.turnIndex];
  const currentHand = game.hands[game.turnIndex] ?? [];

  useEffect(() => {
    if (game.phase !== "game_over" || recordedRef.current) return;
    recordedRef.current = true;
    sound.playVictory();
    const rawScores = game.tokens.map(
      (t) => (t.alive ? 200 : t.eliminatedAtRound * 15) + t.stepsSurvived * 4
    );
    const summaries = game.tokens.map((t) =>
      t.alive
        ? `🐉 Hayatta Kaldı (${t.stepsSurvived} yol)`
        : `💥 ${t.eliminatedAtRound}. turda elendi`
    );
    void finalizeTabletopMatch({
      game: "tsuro",
      seats,
      rawScores,
      statSummaries: summaries,
      modeLabel: `${seats.length} Kişilik Ejderha Yolu`,
    }).then((res) => {
      if (!unmountedRef.current) setFinalStandings(res);
    });
  }, [game.phase, game.tokens, seats]);

  useEffect(() => {
    if (game.phase !== "place" || !currentSeat?.isBot) return;
    const t = setTimeout(() => {
      if (unmountedRef.current) return;
      const move = chooseTsuroBotMove(game, getSeatBotDifficulty(currentSeat));
      sound.playTabletopTilePlace();
      const next = applyTsuroPlacement(game, move.handIndex, move.rotation);
      setGame(next);
      setBanner(
        `🤖 ${currentSeat.player.name} yol karosu yerleştirdi! ${
          next.lastEventText ?? ""
        }`
      );
    }, 750);
    return () => clearTimeout(t);
  }, [game, currentSeat]);

  // Seçili karonun mevcut döndürmede güvenli olup olmadığını önizle
  const previewDanger = React.useMemo(() => {
    const def = currentHand[selectedHandIdx];
    if (!def || !currentToken.alive || game.phase !== "place") return false;
    const tempBoard = game.board.map((row) => [...row]);
    tempBoard[currentToken.r][currentToken.c] = { def, rotation };
    return traceTokenPath(tempBoard, currentToken).offBoard;
  }, [currentHand, selectedHandIdx, currentToken, game.board, game.phase, rotation]);

  const handlePlaceTile = () => {
    if (game.phase !== "place" || currentSeat?.isBot) return;
    if (!currentHand[selectedHandIdx]) return;
    sound.playTabletopTilePlace();
    const next = applyTsuroPlacement(game, selectedHandIdx, rotation);
    setGame(next);
    setBanner(
      next.lastEventText ??
        `${currentSeat.player.name} ejderha yolunu uzattı!`
    );
  };

  const hudPlayers = seats.map((seat, idx) => {
    const t = game.tokens[idx];
    return {
      seat,
      scoreLabel: t.alive ? "🐉 Aktif" : "💥 Elendi",
      secondaryLabel: `${t.stepsSurvived} Yol Segmenti`,
      eliminated: !t.alive,
    };
  });

  return (
    <TabletopGameShell
      gameKey="tsuro"
      title="Tsuro"
      icon="🐉"
      subtitle={`Tur ${game.round}`}
      players={hudPlayers}
      activeIndex={game.turnIndex}
      turnNumber={game.round}
      statusText={
        game.phase === "turn_done"
          ? "Taşlar ilerledi — sırayı geçebilirsiniz."
          : previewDanger
          ? "⚠️ DİKKAT: Turkuaz yol seni tahtanın dışına çıkarıyor! Karonun üstüne dokunup döndür veya karo değiştir."
          : "Sağdan karo seç, tahtadaki kareye dokunarak döndür ve 'Karoyu Yerleştir' ile onayla!"
      }
      actionBanner={banner}
      pendingContinue={
        game.phase === "turn_done"
          ? {
              label: "➡️ Sırayı Geç",
              onContinue: () => {
                setBanner(null);
                setSelectedHandIdx(0);
                setRotation(0);
                setGame((prev) => advanceTsuroTurn(prev));
              },
            }
          : null
      }
      onBackToHub={onBackToHub}
      onRestartWithGate={onRequestNewGameWithGate}
      finalStandings={finalStandings}
      centerContent={
        <div className="flex h-full w-full items-center justify-center p-2">
          <div className="relative grid aspect-square h-full max-h-[calc(100vh-8rem)] grid-cols-6 grid-rows-6 gap-1 rounded-2xl border-4 border-slate-900 bg-[#2C1810] p-2 shadow-[0_8px_0_#0f172a]">
            {game.board.map((row, r) =>
              row.map((tile, c) => {
                const isTarget =
                  game.phase === "place" &&
                  !currentSeat?.isBot &&
                  currentToken.alive &&
                  currentToken.r === r &&
                  currentToken.c === c;
                const tokensHere = game.tokens
                  .map((t, idx) => ({ t, idx }))
                  .filter(({ t }) => t.alive && t.r === r && t.c === c);

                return (
                  <div
                    key={`${r}-${c}`}
                    title={isTarget ? "Döndürmek için dokun" : undefined}
                    onClick={() => {
                      if (isTarget) {
                        sound.playClick();
                        setRotation((rot) => (rot + 1) % 4);
                      }
                    }}
                    className={`relative overflow-hidden rounded-lg border-2 ${
                      isTarget
                        ? previewDanger
                          ? "cursor-pointer border-rose-400 bg-rose-950/60 ring-4 ring-rose-400"
                          : "cursor-pointer border-emerald-400 bg-emerald-950/50 ring-4 ring-emerald-400"
                        : "border-amber-900/50 bg-[#3B2217]"
                    }`}
                  >
                    {tile ? (
                      <TsuroTileSvg def={tile.def} rotation={tile.rotation} />
                    ) : (
                      isTarget &&
                      currentHand[selectedHandIdx] && (
                        <div className="h-full w-full opacity-90">
                          <TsuroTileSvg
                            def={currentHand[selectedHandIdx]}
                            rotation={rotation}
                            highlight
                            activePort={currentToken.port}
                          />
                        </div>
                      )
                    )}

                    {/* Bu karenin kenarında bekleyen ejderha piyonları */}
                    {tokensHere.map(({ t, idx }) => {
                      const pt = PORT_COORDS[t.port];
                      const clampedX = Math.min(88, Math.max(12, pt.x));
                      const clampedY = Math.min(88, Math.max(12, pt.y));
                      const isActivePawn =
                        idx === game.turnIndex && game.phase === "place";
                      return (
                        <div
                          key={idx}
                          style={{
                            left: `${clampedX}%`,
                            top: `${clampedY}%`,
                          }}
                          className={`pointer-events-none absolute flex -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white shadow-lg transition-all ${
                            isActivePawn
                              ? "z-30 h-9 w-9 text-base ring-4 ring-cyan-300 animate-pulse"
                              : "z-20 h-7 w-7 text-sm"
                          } ${TABLETOP_PALETTES[idx % 4].bg}`}
                        >
                          {seats[idx].player.avatar}
                        </div>
                      );
                    })}
                  </div>
                );
              })
            )}
          </div>
        </div>
      }
      rightPanelContent={
        <div className="space-y-3">
          {game.phase === "place" && currentToken.alive && (
            <div className="space-y-2.5 rounded-2xl border-2 border-slate-900 bg-[#FBF6E9] p-3">
              <div className="text-xs font-black uppercase text-slate-700">
                Elindeki Karolar ({currentHand.length})
              </div>
              <div className="grid grid-cols-3 gap-2">
                {currentHand.map((def, idx) => (
                  <button
                    key={def.id + "_" + idx}
                    type="button"
                    disabled={currentSeat?.isBot}
                    onClick={() => {
                      sound.playClick();
                      setSelectedHandIdx(idx);
                    }}
                    className={`aspect-square cursor-pointer overflow-hidden rounded-xl border-3 transition ${
                      selectedHandIdx === idx
                        ? "border-amber-500 ring-3 ring-amber-400 scale-105"
                        : "border-slate-900 opacity-85 hover:opacity-100"
                    }`}
                  >
                    <TsuroTileSvg
                      def={def}
                      rotation={selectedHandIdx === idx ? rotation : 0}
                    />
                  </button>
                ))}
              </div>

              <button
                type="button"
                disabled={currentSeat?.isBot}
                onClick={() => {
                  sound.playClick();
                  setRotation((r) => (r + 1) % 4);
                }}
                className="font-monopoly-title flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-slate-900 bg-amber-300 py-2.5 text-sm font-black text-slate-950 shadow-[0_3px_0_#0f172a]"
              >
                <RotateCw className="h-4 w-4" />
                Karoyu Döndür ({rotation * 90}°)
              </button>

              <button
                type="button"
                disabled={currentSeat?.isBot}
                onClick={handlePlaceTile}
                className={`font-monopoly-title w-full cursor-pointer rounded-xl border-2 border-slate-900 py-3 text-base font-black shadow-[0_4px_0_#0f172a] ${
                  previewDanger
                    ? "bg-rose-400 text-slate-950"
                    : "bg-emerald-400 text-slate-950 hover:bg-emerald-300"
                }`}
              >
                {previewDanger
                  ? "⚠️ Yine de Koy (Dışarı Çıkar!)"
                  : "🐉 Karoyu Yerleştir"}
              </button>
            </div>
          )}

          <div className="rounded-2xl border-2 border-slate-900/15 bg-white p-3 text-xs font-bold leading-relaxed text-slate-700">
            • Tahtadaki parlak <b>turkuaz çizgi</b>, ejderhanın bu karoda
            izleyeceği yolu gösterir!
            <br />• Tahtadaki önizleme karesine dokunarak döndürebilir,{" "}
            <b>Karoyu Yerleştir</b> ile onaylayabilirsin.
            <br />• Kenardan dışarı çıkan veya rakiple çarpışan ejderha elenir.
          </div>
        </div>
      }
    />
  );
}
