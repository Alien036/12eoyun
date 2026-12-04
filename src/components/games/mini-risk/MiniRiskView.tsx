"use client";

import React, { useEffect, useRef, useState } from "react";
import type { MultiplayerFinalStanding, MultiplayerSeat } from "@/lib/firestore";
import { sound } from "@/lib/sound";
import { TabletopGameShell } from "../shared/TabletopGameShell";
import { TABLETOP_PALETTES, finalizeTabletopMatch } from "../shared/tabletopHelpers";
import { CONTINENTS, TERRITORIES } from "./mapData";
import {
  advanceMiniRiskTurn,
  applyDeployTroop,
  applyRiskAttack,
  applyRiskFortify,
  createInitialMiniRiskState,
  runMiniRiskBotTurn,
  type MiniRiskState,
  type RiskSubMode,
} from "./engine";

interface MiniRiskViewProps {
  seats: MultiplayerSeat[];
  initialSubMode?: string;
  onBackToHub: () => void;
  onRequestNewGameWithGate: () => void;
}

export function MiniRiskView({
  seats,
  initialSubMode,
  onBackToHub,
  onRequestNewGameWithGate,
}: MiniRiskViewProps) {
  const mode: RiskSubMode =
    initialSubMode === "conquest" ? "conquest" : "fast10";

  const [game, setGame] = useState<MiniRiskState>(() =>
    createInitialMiniRiskState(seats.length, mode)
  );
  const [selectedFromId, setSelectedFromId] = useState<number | null>(null);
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

  useEffect(() => {
    if (game.phase !== "game_over" || recordedRef.current) return;
    recordedRef.current = true;
    sound.playVictory();
    const rawScores = seats.map((_, idx) => {
      const owned = game.territories.filter((t) => t.owner === idx);
      const troops = owned.reduce((acc, t) => acc + t.troops, 0);
      return owned.length * 100 + troops * 5;
    });
    const summaries = seats.map((_, idx) => {
      const owned = game.territories.filter((t) => t.owner === idx);
      const troops = owned.reduce((acc, t) => acc + t.troops, 0);
      return `${owned.length} Bölge • ${troops} Asker`;
    });
    void finalizeTabletopMatch({
      game: "miniRisk",
      seats,
      rawScores,
      statSummaries: summaries,
      modeLabel: mode === "fast10" ? "10 Tur Teneffüs" : "Tam Harita Fethi",
    }).then((res) => {
      if (!unmountedRef.current) setFinalStandings(res);
    });
  }, [game.phase, game.territories, mode, seats]);

  useEffect(() => {
    if (game.phase !== "reinforce" || !currentSeat?.isBot) return;
    const t = setTimeout(() => {
      if (unmountedRef.current) return;
      const res = runMiniRiskBotTurn(game);
      sound.playTabletopSwordHit();
      setSelectedFromId(null);
      setGame(res.nextState);
      setBanner(`🤖 ${currentSeat.player.name} ${res.description}`);
    }, 800);
    return () => clearTimeout(t);
  }, [game, currentSeat]);

  const handleTerritoryClick = (tid: number) => {
    if (currentSeat?.isBot || game.phase === "turn_done" || game.phase === "game_over")
      return;
    const tState = game.territories[tid];

    if (game.phase === "reinforce") {
      if (tState.owner !== game.turnIndex) {
        sound.playInvalid();
        return;
      }
      sound.playTabletopWallBuild();
      setGame((prev) => applyDeployTroop(prev, tid, 1));
      return;
    }

    if (game.phase === "attack") {
      if (selectedFromId === null) {
        if (tState.owner === game.turnIndex && tState.troops >= 2) {
          sound.playClick();
          setSelectedFromId(tid);
        } else {
          sound.playInvalid();
        }
        return;
      }
      if (tid === selectedFromId) {
        setSelectedFromId(null);
        return;
      }
      if (
        tState.owner !== game.turnIndex &&
        TERRITORIES[selectedFromId].neighbors.includes(tid)
      ) {
        sound.playTabletopSwordHit();
        const next = applyRiskAttack(game, selectedFromId, tid);
        setGame(next);
        if (next.lastDiceResult?.conquered) {
          setBanner(
            `🏴 ${currentSeat.player.name}, ${next.lastDiceResult.toName} bölgesini fethetti!`
          );
          setSelectedFromId(null);
        } else if (next.territories[selectedFromId].troops < 2) {
          setSelectedFromId(null);
        }
        return;
      }
      if (tState.owner === game.turnIndex && tState.troops >= 2) {
        sound.playClick();
        setSelectedFromId(tid);
      }
      return;
    }

    if (game.phase === "fortify") {
      if (selectedFromId === null) {
        if (tState.owner === game.turnIndex && tState.troops >= 2) {
          sound.playClick();
          setSelectedFromId(tid);
        }
        return;
      }
      if (
        tid !== selectedFromId &&
        tState.owner === game.turnIndex &&
        TERRITORIES[selectedFromId].neighbors.includes(tid)
      ) {
        sound.playTabletopWallBuild();
        const amount = Math.max(1, Math.floor(game.territories[selectedFromId].troops / 2));
        setGame((prev) => applyRiskFortify(prev, selectedFromId, tid, amount));
        setBanner(
          `${currentSeat.player.name} ${amount} askeri ${TERRITORIES[tid].name} bölgesine kaydırdı.`
        );
        setSelectedFromId(null);
      } else {
        setSelectedFromId(tState.owner === game.turnIndex && tState.troops >= 2 ? tid : null);
      }
    }
  };

  const hudPlayers = seats.map((seat, idx) => {
    const owned = game.territories.filter((t) => t.owner === idx);
    const troops = owned.reduce((acc, t) => acc + t.troops, 0);
    return {
      seat,
      scoreLabel: `${owned.length} Bölge`,
      secondaryLabel: `🪖 ${troops} Asker`,
      eliminated: game.eliminated[idx],
    };
  });

  return (
    <TabletopGameShell
      gameKey="miniRisk"
      title="Mini Risk"
      icon="🗺️"
      subtitle={
        mode === "fast10"
          ? `10 Tur Modu (${game.round}/10)`
          : `Fetih Modu • Tur ${game.round}`
      }
      players={hudPlayers}
      activeIndex={game.turnIndex}
      turnNumber={game.round}
      statusText={
        game.phase === "reinforce"
          ? `TAKVIYE: Kalan ${game.reinforcementsLeft} askeri kendi bölgelerine dokunup dağıt.`
          : game.phase === "attack"
          ? selectedFromId !== null
            ? `${TERRITORIES[selectedFromId].name} seçili → saldırmak için komşu rakip bölgeye dokun!`
            : "SALDIRI: 2+ askerlik kendi bölgende tıklayıp komşuya saldır (veya aşamayı bitir)."
          : game.phase === "fortify"
          ? "TAHKİM: İstersen asker kaydır veya Sırayı Geç."
          : "Hamle bitti — sırayı geçebilirsiniz."
      }
      actionBanner={banner}
      pendingContinue={
        game.phase === "turn_done"
          ? {
              label: "➡️ Sırayı Geç",
              onContinue: () => {
                setBanner(null);
                setSelectedFromId(null);
                setGame((prev) => advanceMiniRiskTurn(prev));
              },
            }
          : null
      }
      onBackToHub={onBackToHub}
      onRestartWithGate={onRequestNewGameWithGate}
      finalStandings={finalStandings}
      centerContent={
        <div className="flex h-full w-full items-center justify-center p-1">
          <svg
            viewBox="0 0 980 600"
            className="h-full w-full max-h-[calc(100vh-8rem)] rounded-2xl border-3 border-slate-900 bg-[#C6E7F5] shadow-inner"
          >
            {/* Kıta Arka Plan Haleleri */}
            {TERRITORIES.map((t) =>
              t.neighbors
                .filter((n) => n > t.id)
                .map((nId) => {
                  const nb = TERRITORIES[nId];
                  return (
                    <line
                      key={`${t.id}-${nId}`}
                      x1={t.x}
                      y1={t.y}
                      x2={nb.x}
                      y2={nb.y}
                      stroke="#1E293B"
                      strokeOpacity="0.35"
                      strokeWidth="4"
                      strokeDasharray={t.continentId !== nb.continentId ? "8 6" : undefined}
                    />
                  );
                })
            )}

            {/* Bölge Düğümleri */}
            {TERRITORIES.map((t) => {
              const st = game.territories[t.id];
              const cont = CONTINENTS[t.continentId];
              const pal = TABLETOP_PALETTES[st.owner % 4];
              const isSelected = selectedFromId === t.id;
              const isAttackTarget =
                game.phase === "attack" &&
                selectedFromId !== null &&
                st.owner !== game.turnIndex &&
                TERRITORIES[selectedFromId].neighbors.includes(t.id);
              const isFortifyTarget =
                game.phase === "fortify" &&
                selectedFromId !== null &&
                t.id !== selectedFromId &&
                st.owner === game.turnIndex &&
                TERRITORIES[selectedFromId].neighbors.includes(t.id);

              return (
                <g
                  key={t.id}
                  transform={`translate(${t.x}, ${t.y})`}
                  onClick={() => handleTerritoryClick(t.id)}
                  className="cursor-pointer"
                >
                  {(isSelected || isAttackTarget || isFortifyTarget) && (
                    <circle
                      r="40"
                      fill="none"
                      stroke={isAttackTarget ? "#EF4444" : "#FACC15"}
                      strokeWidth="5"
                      strokeDasharray={isAttackTarget ? "6 4" : undefined}
                    />
                  )}
                  <circle
                    r="31"
                    fill={cont.fill}
                    stroke={cont.stroke}
                    strokeWidth="4"
                  />
                  <circle
                    r="23"
                    fill={pal.hex}
                    stroke="#0F172A"
                    strokeWidth="3"
                  />
                  <text
                    x="0"
                    y="6"
                    textAnchor="middle"
                    fill="#FFFFFF"
                    fontSize="20"
                    fontWeight="900"
                  >
                    {st.troops}
                  </text>
                  <rect
                    x="-52"
                    y="30"
                    width="104"
                    height="20"
                    rx="7"
                    fill="#FFFDF7"
                    stroke="#0F172A"
                    strokeWidth="2"
                  />
                  <text
                    x="0"
                    y="44"
                    textAnchor="middle"
                    fill="#0F172A"
                    fontSize="11"
                    fontWeight="800"
                  >
                    {t.name}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      }
      rightPanelContent={
        <div className="space-y-3">
          {game.phase === "reinforce" && !currentSeat?.isBot && (
            <div className="space-y-2 rounded-2xl border-2 border-slate-900 bg-emerald-100 p-3">
              <div className="font-monopoly-title text-lg font-black text-emerald-950">
                🪖 {game.reinforcementsLeft} Asker Dağıt
              </div>
              <p className="text-xs font-bold text-emerald-900">
                Haritadan kendi bölgelerine tıklayarak +1 asker koy.
              </p>
            </div>
          )}

          {game.phase === "attack" && !currentSeat?.isBot && (
            <button
              type="button"
              onClick={() => {
                sound.playClick();
                setSelectedFromId(null);
                setGame((prev) => ({ ...prev, phase: "fortify" }));
              }}
              className="font-monopoly-title w-full cursor-pointer rounded-xl border-2 border-slate-900 bg-amber-300 py-3 text-sm font-black text-slate-950 shadow-[0_3px_0_#0f172a]"
            >
              🛡️ Saldırıyı Bitir (Tahkime Geç)
            </button>
          )}

          {game.phase === "fortify" && !currentSeat?.isBot && (
            <button
              type="button"
              onClick={() => {
                sound.playClick();
                setSelectedFromId(null);
                setGame((prev) => ({ ...prev, phase: "turn_done" }));
              }}
              className="font-monopoly-title w-full cursor-pointer rounded-xl border-2 border-slate-900 bg-sky-300 py-3 text-sm font-black text-slate-950 shadow-[0_3px_0_#0f172a]"
            >
              ✅ Tahkimi Tamamla
            </button>
          )}

          {game.lastDiceResult && (
            <div className="rounded-2xl border-2 border-slate-900 bg-amber-50 p-3">
              <div className="mb-1 text-xs font-black uppercase text-amber-950">
                Son Savaş: {game.lastDiceResult.fromName} ⚔️{" "}
                {game.lastDiceResult.toName}
              </div>
              <div className="flex justify-between text-xs font-bold">
                <span>Saldıran: [{game.lastDiceResult.atkRolls.join(", ")}]</span>
                <span>Savunan: [{game.lastDiceResult.defRolls.join(", ")}]</span>
              </div>
              <div className="mt-1 text-xs font-black text-rose-700">
                Kayıplar — Saldıran: -{game.lastDiceResult.atkLoss} | Savunan: -
                {game.lastDiceResult.defLoss}
              </div>
            </div>
          )}

          <div className="rounded-2xl border-2 border-slate-900/15 bg-white p-3">
            <div className="mb-1 text-xs font-black uppercase text-slate-700">
              Kıta Bonusları (Tam Kontrol)
            </div>
            <div className="space-y-1 text-xs font-bold text-slate-600">
              {CONTINENTS.map((c) => (
                <div key={c.id} className="flex justify-between">
                  <span>{c.name}</span>
                  <span className="font-black text-slate-900">+{c.bonus} 🪖</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      }
    />
  );
}
