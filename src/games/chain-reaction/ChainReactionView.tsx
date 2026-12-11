"use client";

import { getSeatBotDifficulty, pickScoredCandidate } from "@/lib/aiDifficulty";
import { useChristmasTheme } from "@/lib/christmasTheme";

import React, { useState, useEffect, useRef, useCallback } from "react";
import { motion } from "framer-motion";
import confetti from "canvas-confetti";
import {
  SMARTBOARD_SLOTS,
  recordMultiplayerMatchResult,
  type MultiplayerFinalStanding,
  type MultiplayerSeat,
} from "@/lib/firestore";
import { sound } from "@/lib/sound";
import ComboFx, { COMBO_START, comboTier } from "@/components/christmas/ComboFx";
import FinishHim, { FINISH_HIM_MS, type FinishHimEvent } from "@/components/christmas/FinishHim";
import StudioGameFrame, {
  type StudioPlayerHudState,
} from "@/components/ui/StudioGameFrame";
import { PiAtomBold, PiSnowflakeBold, PiSnowflakeFill, PiLightningFill } from "react-icons/pi";

const ROWS = 6;
const COLS = 10;

export interface AtomCell {
  r: number;
  c: number;
  owner: number | null; // slotIndex 0..3
  count: number;
  capacity: number; // Köşe: 2, Kenar: 3, Orta: 4
}

interface FlyingOrb {
  id: string;
  fromR: number;
  fromC: number;
  toR: number;
  toC: number;
  colorHex: string;
  lightHex: string;
}

export function getCellCapacity(r: number, c: number): number {
  const isRowEdge = r === 0 || r === ROWS - 1;
  const isColEdge = c === 0 || c === COLS - 1;
  if (isRowEdge && isColEdge) return 2;
  if (isRowEdge || isColEdge) return 3;
  return 4;
}

function createInitialBoard(): AtomCell[][] {
  const grid: AtomCell[][] = [];
  for (let r = 0; r < ROWS; r++) {
    const row: AtomCell[] = [];
    for (let c = 0; c < COLS; c++) {
      row.push({
        r,
        c,
        owner: null,
        count: 0,
        capacity: getCellCapacity(r, c),
      });
    }
    grid.push(row);
  }
  return grid;
}

function cloneBoard(board: AtomCell[][]): AtomCell[][] {
  return board.map((row) => row.map((cell) => ({ ...cell })));
}

function getNeighbors(r: number, c: number): [number, number][] {
  const res: [number, number][] = [];
  if (r > 0) res.push([r - 1, c]);
  if (r < ROWS - 1) res.push([r + 1, c]);
  if (c > 0) res.push([r, c - 1]);
  if (c < COLS - 1) res.push([r, c + 1]);
  return res;
}

interface ChainReactionViewProps {
  seats: MultiplayerSeat[];
  onBackToHub: () => void;
  onRequestNewGameWithGate: () => void;
  onComboEnergyChange?: (level: number) => void;
}

export default function ChainReactionView({
  seats,
  onBackToHub,
  onRequestNewGameWithGate,
  onComboEnergyChange,
}: ChainReactionViewProps) {
  const [board, setBoard] = useState<AtomCell[][]>(() => createInitialBoard());
  const [turnIndex, setTurnIndex] = useState<number>(0); // index in `seats`
  const [movesMade, setMovesMade] = useState<number[]>(() =>
    seats.map(() => 0)
  );
  const [actionScores, setActionScores] = useState<number[]>(() =>
    seats.map(() => 0)
  );
  const [eliminatedSlots, setEliminatedSlots] = useState<number[]>([]);
  const [isAnimating, setIsAnimating] = useState<boolean>(false);
  const [flyingOrbs, setFlyingOrbs] = useState<FlyingOrb[]>([]);
  const [explodingCoords, setExplodingCoords] = useState<Set<string>>(
    () => new Set()
  );
  const [waveBanner, setWaveBanner] = useState<string>("");
  // Yalnızca görsel: zincir seviyesi (orta yazı + tahta sarsıntısı) ve son dokunulan kare (dalga efekti)
  const [waveLevel, setWaveLevel] = useState<number>(0);
  const [lastPlaced, setLastPlaced] = useState<{ key: string; n: number } | null>(null);
  // Yalnızca görsel: rakip elendiğinde "FINISH HIM!" anonsu
  const [finishEvent, setFinishEvent] = useState<FinishHimEvent | null>(null);
  const [finalStandings, setFinalStandings] = useState<
    MultiplayerFinalStanding[] | null
  >(null);

  const recordedRef = useRef(false);
  const unmountedRef = useRef(false);

  useEffect(() => {
    unmountedRef.current = false;
    return () => {
      unmountedRef.current = true;
    };
  }, []);

  const countOrbsPerSlot = useCallback(
    (grid: AtomCell[][]): number[] => {
      const counts = seats.map(() => 0);
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          const cell = grid[r][c];
          if (cell.owner !== null && cell.count > 0) {
            counts[cell.owner] = (counts[cell.owner] || 0) + cell.count;
          }
        }
      }
      return counts;
    },
    [seats]
  );

  const finishMatch = useCallback(
    async (
      winnerSlot: number,
      latestScores: number[],
      elimOrder: number[],
      finalGrid: AtomCell[][]
    ) => {
      if (recordedRef.current) return;
      recordedRef.current = true;

      sound.playVictory();
      confetti({
        particleCount: 110,
        spread: 80,
        origin: { y: 0.55 },
      });

      const orbCounts = countOrbsPerSlot(finalGrid);
      // Sıralama: 1. winnerSlot, diğerleri en son elenenden ilk elenene (veya aksiyon puanına) göre
      const others = seats
        .map((s) => s.slotIndex)
        .filter((idx) => idx !== winnerSlot);

      others.sort((a, b) => {
        const orbDiff = (orbCounts[b] || 0) - (orbCounts[a] || 0);
        if (orbDiff !== 0) return orbDiff;
        const idxA = elimOrder.indexOf(a);
        const idxB = elimOrder.indexOf(b);
        if (idxA !== -1 && idxB !== -1) return idxB - idxA; // Daha geç elenen üstte
        return (latestScores[b] || 0) - (latestScores[a] || 0);
      });

      const orderedSlots = [winnerSlot, ...others];
      const winnerMoves = Math.max(1, movesMade[winnerSlot] || 1);
      // Hamle verimliliği bonusu: Az hamlede tahtayı fethedene maksimum +600 bonus
      const moveEfficiencyBonus = Math.min(
        600,
        Math.max(0, Math.round(720 - winnerMoves * 18))
      );

      const standingInputs = orderedSlots.map((slotIdx, rankZero) => {
        const seat = seats[slotIdx];
        const rank = rankZero + 1;
        const myAction = latestScores[slotIdx] || 0;
        let customFinalScore = 0;

        if (rank === 1) {
          customFinalScore =
            2400 +
            seats.length * 250 +
            moveEfficiencyBonus +
            Math.min(1800, myAction);
        } else if (rank === 2) {
          customFinalScore = Math.min(
            1400,
            Math.max(850, 800 + Math.round(myAction * 0.45))
          );
        } else if (rank === 3) {
          customFinalScore = Math.min(
            950,
            Math.max(550, 520 + Math.round(myAction * 0.35))
          );
        } else {
          customFinalScore = Math.min(
            650,
            Math.max(400, 400 + Math.round(myAction * 0.25))
          );
        }

        return {
          slotIndex: slotIdx,
          player: seat.player,
          isBot: seat.isBot,
          rank,
          actionScore: myAction,
          customFinalScore,
          statSummary: `${orbCounts[slotIdx] || 0} Atom Küresi • Aksiyon: ${myAction.toLocaleString(
            "tr-TR"
          )} P`,
        };
      });

      const res = await recordMultiplayerMatchResult({
        game: "chainReaction",
        standings: standingInputs,
      });
      if (!unmountedRef.current) {
        setFinalStandings(res);
      }
    },
    [seats, countOrbsPerSlot, movesMade]
  );

  // Sıradaki hücreye küre bırak ve zincirleme reaksiyonu çalıştır (Sonsuz döngü korumalı!)
  const executeMove = useCallback(
    async (r: number, c: number) => {
      if (isAnimating || finalStandings) return;
      const activeSeat = seats[turnIndex];
      if (!activeSeat) return;
      const slotIdx = activeSeat.slotIndex;

      const currentCell = board[r][c];
      if (currentCell.owner !== null && currentCell.owner !== slotIdx) {
        sound.playInvalid();
        return;
      }

      setIsAnimating(true);
      sound.playChainOrbPlace();
      setLastPlaced((prev) => ({ key: `${r}-${c}`, n: (prev?.n ?? 0) + 1 }));

      const nextMoves = [...movesMade];
      nextMoves[slotIdx] = (nextMoves[slotIdx] || 0) + 1;
      setMovesMade(nextMoves);

      const everyoneHasPlayedOnce = nextMoves.every((m) => m >= 1);

      let workingGrid = cloneBoard(board);
      workingGrid[r][c].owner = slotIdx;
      workingGrid[r][c].count += 1;
      setBoard(cloneBoard(workingGrid));

      const workingScores = [...actionScores];
      // Hamle başına yerleştirme +10 puan; bir turdaki rakip hücre ele geçirme bonusu en fazla +150 ile sınırlı!
      workingScores[slotIdx] = (workingScores[slotIdx] || 0) + 10;
      setActionScores([...workingScores]);

      let capturedBonusThisTurn = 0;
      let workingEliminated = [...eliminatedSlots];
      let waveDepth = 0;
      const MAX_SAFE_WAVES = 55; // Sonsuz döngü emniyet kilidi
      const announceFinish = (victims: number[], winnerSlot?: number) => {
        if (victims.length === 0 && winnerSlot === undefined) return;
        setFinishEvent((prev) => ({
          id: (prev?.id ?? 0) + 1,
          victim: victims.map((v) => seats[v]?.player.name ?? "Rakip").join(", "),
          final: winnerSlot !== undefined,
          winner: winnerSlot !== undefined ? seats[winnerSlot]?.player.name : undefined,
        }));
      };

      while (waveDepth < MAX_SAFE_WAVES) {
        // Patlayacak hücreleri bul
        const unstable: AtomCell[] = [];
        for (let rr = 0; rr < ROWS; rr++) {
          for (let cc = 0; cc < COLS; cc++) {
            const cell = workingGrid[rr][cc];
            if (cell.count >= cell.capacity) {
              unstable.push(cell);
            }
          }
        }

        if (unstable.length === 0) break;

        waveDepth += 1;
        setWaveLevel(waveDepth);
        onComboEnergyChange?.(Math.min(6, waveDepth));
        setWaveBanner(
          waveDepth >= COMBO_START ? `Kombo ×${waveDepth}` : ""
        );
        sound.playChainExplosion(waveDepth);

        const expSet = new Set<string>();
        const projectiles: FlyingOrb[] = [];
        const theme = SMARTBOARD_SLOTS[slotIdx % SMARTBOARD_SLOTS.length];

        for (const u of unstable) {
          expSet.add(`${u.r}-${u.c}`);
          const neighbors = getNeighbors(u.r, u.c);
          for (const [nr, nc] of neighbors) {
            projectiles.push({
              id: `${waveDepth}-${u.r}-${u.c}->${nr}-${nc}`,
              fromR: u.r,
              fromC: u.c,
              toR: nr,
              toC: nc,
              colorHex: theme.hex,
              lightHex: theme.lightHex,
            });
          }
        }

        setExplodingCoords(expSet);
        setFlyingOrbs(projectiles);

        await new Promise((res) => window.setTimeout(res, 210));
        if (unmountedRef.current) return;

        // Patlamaları komşulara dağıt ve rakip hücreleri kendi rengine dönüştür
        let capturedEnemyCellsInWave = 0;
        for (const u of unstable) {
          const cell = workingGrid[u.r][u.c];
          cell.count -= cell.capacity;
          if (cell.count <= 0) {
            cell.count = 0;
            cell.owner = null;
          }
        }

        for (const u of unstable) {
          const neighbors = getNeighbors(u.r, u.c);
          for (const [nr, nc] of neighbors) {
            const target = workingGrid[nr][nc];
            if (target.owner !== null && target.owner !== slotIdx) {
              capturedEnemyCellsInWave += 1;
            }
            target.owner = slotIdx;
            target.count += 1;
          }
        }

        // Her hamlede ele geçirilen rakip hücrelerden kazanılan puan en fazla +150 ile sınırlı (çarpanlı küre puanı YOK)
        const remainingTurnCap = Math.max(0, 150 - capturedBonusThisTurn);
        const waveGain = Math.min(
          remainingTurnCap,
          capturedEnemyCellsInWave * 25
        );
        capturedBonusThisTurn += waveGain;
        workingScores[slotIdx] += waveGain;

        setFlyingOrbs([]);
        setExplodingCoords(new Set());
        setBoard(cloneBoard(workingGrid));
        setActionScores([...workingScores]);

        // KRİTİK KURAL: Herkes ilk hamlesini yaptıysa elenenleri kontrol et;
        // tahtada tek bir oyuncunun rengi kaldığı AN zincirleme döngüyü ANINDA durdur!
        if (everyoneHasPlayedOnce) {
          const orbCounts = countOrbsPerSlot(workingGrid);
          const aliveSlots: number[] = [];
          const newlyOut: number[] = [];

          for (let s = 0; s < seats.length; s++) {
            if (orbCounts[s] > 0) {
              aliveSlots.push(s);
            } else if (!workingEliminated.includes(s)) {
              workingEliminated.push(s);
              newlyOut.push(s);
            }
          }

          setEliminatedSlots([...workingEliminated]);

          if (aliveSlots.length === 1) {
            // Tek oyuncu kaldı -> Sonsuz döngüyü anında kes ve zafer ekranını aç!
            setWaveBanner("Tahta ele geçirildi");
            setWaveLevel(0);
            onComboEnergyChange?.(0);
            setFlyingOrbs([]);
            announceFinish(newlyOut, aliveSlots[0]);
            await new Promise((res) => window.setTimeout(res, FINISH_HIM_MS - 150));
            if (unmountedRef.current) return;
            setIsAnimating(false);
            await finishMatch(
              aliveSlots[0],
              workingScores,
              workingEliminated,
              workingGrid
            );
            return;
          }
          if (newlyOut.length > 0) announceFinish(newlyOut);
        }

        await new Promise((res) => window.setTimeout(res, 75));
        if (unmountedRef.current) return;
      }

      onComboEnergyChange?.(0);
      setWaveBanner("");
      setWaveLevel(0);

      // Hamle sonu elenme ve zafer kontrolü
      if (everyoneHasPlayedOnce) {
        const orbCounts = countOrbsPerSlot(workingGrid);
        const aliveSlots: number[] = [];
        const newlyOut: number[] = [];
        for (let s = 0; s < seats.length; s++) {
          if (orbCounts[s] > 0) {
            aliveSlots.push(s);
          } else if (!workingEliminated.includes(s)) {
            workingEliminated.push(s);
            newlyOut.push(s);
          }
        }
        setEliminatedSlots([...workingEliminated]);

        if (aliveSlots.length === 1) {
          announceFinish(newlyOut, aliveSlots[0]);
          await new Promise((res) => window.setTimeout(res, FINISH_HIM_MS - 150));
          if (unmountedRef.current) return;
          setIsAnimating(false);
          await finishMatch(
            aliveSlots[0],
            workingScores,
            workingEliminated,
            workingGrid
          );
          return;
        }
        if (newlyOut.length > 0) announceFinish(newlyOut);
      }

      // Sırayı hayatta olan bir sonraki oyuncuya geçir
      let nextTurn = (turnIndex + 1) % seats.length;
      if (everyoneHasPlayedOnce) {
        const orbCounts = countOrbsPerSlot(workingGrid);
        for (let step = 0; step < seats.length; step++) {
          const candidateIdx = (turnIndex + 1 + step) % seats.length;
          if (
            orbCounts[candidateIdx] > 0 &&
            !workingEliminated.includes(candidateIdx)
          ) {
            nextTurn = candidateIdx;
            break;
          }
        }
      }

      sound.playTurnChange();
      setTurnIndex(nextTurn);
      setIsAnimating(false);
    },
    [
      isAnimating,
      finalStandings,
      seats,
      turnIndex,
      board,
      movesMade,
      actionScores,
      eliminatedSlots,
      countOrbsPerSlot,
      finishMatch,
      onComboEnergyChange,
    ]
  );

  // Yapay Zeka Bot Sırası Geldiğinde Otomatik Hamle Yap
  useEffect(() => {
    if (isAnimating || finalStandings) return;
    const activeSeat = seats[turnIndex];
    if (!activeSeat || !activeSeat.isBot) return;

    const timer = window.setTimeout(() => {
      const slotIdx = activeSeat.slotIndex;
      // Geçerli hücreleri topla ve stratejik puanla
      const candidates: { r: number; c: number; weight: number }[] = [];

      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          const cell = board[r][c];
          if (cell.owner === null || cell.owner === slotIdx) {
            let weight = Math.random() * 10;
            // Kapasiteye 1 kalmış kendi hücresi + komşuda rakip varsa çok yüksek öncelik
            if (cell.owner === slotIdx && cell.count === cell.capacity - 1) {
              weight += 45;
              for (const [nr, nc] of getNeighbors(r, c)) {
                const nb = board[nr][nc];
                if (nb.owner !== null && nb.owner !== slotIdx) {
                  weight += nb.count * 25;
                }
              }
            } else if (cell.owner === null && cell.capacity === 2) {
              weight += 22; // Köşeler değerli
            } else if (cell.owner === slotIdx) {
              weight += 14;
            }
            candidates.push({ r, c, weight });
          }
        }
      }

      if (candidates.length > 0) {
        const botDiff = getSeatBotDifficulty(activeSeat);
        const pick =
          pickScoredCandidate(
            candidates.map((c) => ({ item: c, score: c.weight })),
            botDiff
          ) ?? candidates[0];
        void executeMove(pick.r, pick.c);
      }
    }, 580);

    return () => window.clearTimeout(timer);
  }, [turnIndex, isAnimating, finalStandings, seats, board, executeMove]);

  const orbCountsNow = countOrbsPerSlot(board);
  const allPlayedOnce = movesMade.every((m) => m >= 1);

  const totalOrbs = orbCountsNow.reduce((a, b) => a + (b || 0), 0);
  const playersHud: StudioPlayerHudState[] = seats.map((seat, idx) => ({
    seat,
    actionScore: actionScores[idx] || 0,
    statLabel: `${orbCountsNow[idx] || 0} küre`,
    share: totalOrbs > 0 ? (orbCountsNow[idx] || 0) / totalOrbs : 0,
    eliminated: allPlayedOnce && eliminatedSlots.includes(idx),
  }));

  const { christmasEnabled } = useChristmasTheme();
  const activeSeat = seats[turnIndex] ?? seats[0];
  const activeTheme =
    SMARTBOARD_SLOTS[activeSeat.slotIndex % SMARTBOARD_SLOTS.length];

  return (
    <StudioGameFrame
      gameKey="chainReaction"
      gameTitle={christmasEnabled ? "Chain Reaction · Kış" : "Chain Reaction"}
      GameIcon={christmasEnabled ? PiSnowflakeBold : PiAtomBold}
      modeSubtitle={`${seats.length} oyuncu · 10×6`}
      playersHud={playersHud}
      activeSlotIndex={activeSeat.slotIndex}
      isAnimating={isAnimating}
      hintText={
        isAnimating
          ? "Zincirleme reaksiyon sürüyor…"
          : "Boş ya da kendi rengindeki kareye dokun. Kapasite dolunca kare patlar ve komşularını ele geçirir."
      }
      finalStandings={finalStandings}
      onBackToHub={onBackToHub}
      onRestartWithGate={onRequestNewGameWithGate}
      bottomBarContent={
        <div className="cr-legend">
          <span><i className="cr-legend-dots" data-n="2" /> Köşe 2</span>
          <span><i className="cr-legend-dots" data-n="3" /> Kenar 3</span>
          <span><i className="cr-legend-dots" data-n="4" /> Orta 4</span>
        </div>
      }
    >
      <div className="relative flex h-full w-full items-center justify-center p-1 sm:p-2">
        <div
          className="cr-board"
          data-xmas={christmasEnabled}
          data-busy={isAnimating}
          data-wave={comboTier(waveLevel)}
          style={
            {
              "--turn": activeTheme.hex,
              "--turn-l": activeTheme.lightHex,
            } as React.CSSProperties
          }
        >
          <div
            className="cr-grid"
            style={{
              gridTemplateColumns: `repeat(${COLS}, minmax(0, 1fr))`,
              gridTemplateRows: `repeat(${ROWS}, minmax(0, 1fr))`,
            }}
          >
            {board.map((row) =>
              row.map((cell) => {
                const key = `${cell.r}-${cell.c}`;
                const isCritical =
                  cell.count > 0 && cell.count === cell.capacity - 1;
                const isExploding = explodingCoords.has(key);
                const cellTheme =
                  cell.owner !== null
                    ? SMARTBOARD_SLOTS[cell.owner % SMARTBOARD_SLOTS.length]
                    : null;
                const canTap =
                  !isAnimating &&
                  !activeSeat.isBot &&
                  (cell.owner === null || cell.owner === activeSeat.slotIndex);
                const shown = Math.min(cell.count, 3);

                return (
                  <button
                    key={key}
                    type="button"
                    disabled={!canTap}
                    aria-label={`Satır ${cell.r + 1}, sütun ${cell.c + 1}: ${cell.count}/${cell.capacity}`}
                    onPointerDown={(e) => {
                      e.preventDefault();
                      if (canTap) void executeMove(cell.r, cell.c);
                    }}
                    className="cr-cell"
                    data-owned={cellTheme ? "true" : "false"}
                    data-tap={canTap}
                    data-critical={isCritical}
                    data-boom={isExploding}
                    style={
                      cellTheme
                        ? ({
                            "--c": cellTheme.hex,
                            "--cl": cellTheme.lightHex,
                            "--cd": cellTheme.darkHex,
                          } as React.CSSProperties)
                        : undefined
                    }
                  >
                    {/* Kapasite göstergesi: dolu noktalar = küre sayısı */}
                    <span className="cr-cap" aria-hidden>
                      {Array.from({ length: cell.capacity }).map((_, i) => (
                        <i key={i} data-on={i < cell.count} />
                      ))}
                    </span>

                    {cell.count > 0 && cellTheme && (
                      <span className="cr-orbs" data-n={shown} aria-hidden>
                        {Array.from({ length: shown }).map((_, i) => (
                          <span key={i} className="cr-orb" data-i={i} />
                        ))}
                      </span>
                    )}

                    {lastPlaced?.key === key && (
                      <span key={lastPlaced.n} className="cr-tap" aria-hidden />
                    )}

                    {isExploding && (
                      <>
                        <span className="cr-ring" aria-hidden />
                        <span className="cr-burst" aria-hidden>
                          {Array.from({ length: 8 }).map((_, i) => (
                            <i key={i} style={{ "--a": `${i * 45}deg` } as React.CSSProperties}>
                              {christmasEnabled && <PiSnowflakeFill />}
                            </i>
                          ))}
                        </span>
                      </>
                    )}
                  </button>
                );
              })
            )}

            {/* Patlamada komşu karelere fırlayan küreler */}
            {flyingOrbs.map((proj) => {
              const leftPct = ((proj.fromC + 0.5) / COLS) * 100;
              const topPct = ((proj.fromR + 0.5) / ROWS) * 100;
              const dxPct = ((proj.toC - proj.fromC) / COLS) * 100;
              const dyPct = ((proj.toR - proj.fromR) / ROWS) * 100;
              return (
                <motion.span
                  key={proj.id}
                  initial={{ left: `${leftPct}%`, top: `${topPct}%`, scale: 1.1, opacity: 1 }}
                  animate={{ left: `${leftPct + dxPct}%`, top: `${topPct + dyPct}%`, scale: 0.85, opacity: 0.9 }}
                  transition={{ duration: 0.19, ease: [0.2, 0.8, 0.3, 1] }}
                  className="cr-fly"
                  style={{ "--c": proj.colorHex, "--cl": proj.lightHex } as React.CSSProperties}
                />
              );
            })}
          </div>
        </div>
      </div>
      <ComboFx level={waveLevel} xmas={christmasEnabled} />
      <FinishHim event={finishEvent} xmas={christmasEnabled} />
    </StudioGameFrame>
  );
}
