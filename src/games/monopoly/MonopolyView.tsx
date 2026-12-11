"use client";

import {
  getEffectiveBotDifficulty,
  getSeatBotDifficulty,
} from "@/lib/aiDifficulty";

import React, { useState, useEffect, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import confetti from "canvas-confetti";
import { Trophy, Sparkles, ArrowLeft, RotateCcw, Check } from "lucide-react";
import {
  MONOPOLY_BOARD_TILES,
  MONOPOLY_PLAYER_COLORS,
  MONOPOLY_TOKENS,
} from "@/data/monopolyBoard";
import {
  calculatePlayerNetWorth,
  calculateRent,
  canBuildHouseOnTile,
  canMortgageTile,
  canSellHouseOnTile,
  canUnmortgageTile,
  createInitialOwnershipMap,
  createInitialPlayers,
  createShuffledDecks,
  decideBotAuctionBid,
  decideBotBuildOrUnmortgageStep,
  decideBotBuyProperty,
  decideBotJailAction,
  decideBotLiquidationStep,
  distributeFastModeProperties,
  evaluateTradeOfferForBot,
  isBuyableTile,
  normalizeMonopolyScore,
} from "@/lib/monopolyEngine";
import {
  recordMultiplayerMatchResult,
  type MultiplayerFinalStanding,
  type MultiplayerSeat,
  type MultiplayerStandingInput,
} from "@/lib/firestore";
import { sound } from "@/lib/sound";
import type {
  MonopolyAuctionState,
  MonopolyDeckCard,
  MonopolyGameMode,
  MonopolyLogEntry,
  MonopolyPendingDebt,
  MonopolyPlayerState,
  MonopolyTokenKey,
  MonopolyTradeOffer,
  MonopolyTurnPhase,
  PropertyOwnership,
} from "@/types/monopoly";
import MonopolyBoard from "./MonopolyBoard";
import PlayerPanel from "./PlayerPanel";
import ActionPanel from "./ActionPanel";
import AuctionModal from "./AuctionModal";
import TradeModal from "./TradeModal";
import CardModal from "./CardModal";

interface MonopolyViewProps {
  seats: MultiplayerSeat[];
  initialSubMode?: string; // "fast15" | "classic"
  onBackToHub: () => void;
  onRequestNewGameWithGate: () => void;
  onComboEnergyChange?: (level: number) => void;
}

const FAST_MODE_MAX_ROUNDS = 15;
// Sakinleştirilmiş Masa Oyunu Zamanlamaları
const DICE_ROLL_DURATION_MS = 1200; // 1.2 saniye zar yuvarlanması
const DICE_SETTLE_VIEW_MS = 900; // Sonucu 900ms boyunca netçe ekranda tut
const PAWN_STEP_INTERVAL_MS = 480; // Her kare arası 480ms (450ms-500ms) sakin yürüyüş
const LANDING_BREATH_MS = 650; // Hedef kareye iniş sonrası 650ms nefes payı

export default function MonopolyView({
  seats,
  initialSubMode = "fast15",
  onBackToHub,
  onRequestNewGameWithGate,
  onComboEnergyChange,
}: MonopolyViewProps) {
  const mode: MonopolyGameMode =
    initialSubMode === "classic" ? "classic" : "fast15";

  const [players, setPlayers] = useState<MonopolyPlayerState[]>(() =>
    createInitialPlayers(seats, mode)
  );
  const [ownerships, setOwnerships] = useState<
    Record<number, PropertyOwnership>
  >(() => {
    const base = createInitialOwnershipMap();
    const initPlayers = createInitialPlayers(seats, mode);
    return mode === "fast15"
      ? distributeFastModeProperties(base, initPlayers)
      : base;
  });

  const [decks, setDecks] = useState(() => createShuffledDecks());
  const [turnOrderIdx, setTurnOrderIdx] = useState<number>(0);
  const [currentRound, setCurrentRound] = useState<number>(1);
  const [phase, setPhase] = useState<MonopolyTurnPhase>("pre_roll");
  const [selectedTileIndex, setSelectedTileIndex] = useState<number | null>(
    null
  );
  const [steppingTileIndex, setSteppingTileIndex] = useState<number | null>(
    null
  );
  const [trailTileIndices, setTrailTileIndices] = useState<number[]>([]);
  const [movingSlotIndex, setMovingSlotIndex] = useState<number | null>(null);

  const [dice, setDice] = useState<[number, number]>([6, 4]);
  const [diceRollKey, setDiceRollKey] = useState<number>(0);
  const [isRolling, setIsRolling] = useState<boolean>(false);
  const [showDiceOverlay, setShowDiceOverlay] = useState<boolean>(false);
  const [hasExtraRoll, setHasExtraRoll] = useState<boolean>(false);

  const [botAnnouncement, setBotAnnouncement] = useState<string | null>(null);
  const [turnTransitionName, setTurnTransitionName] = useState<string | null>(
    null
  );
  const [botTurnWarmupDone, setBotTurnWarmupDone] = useState<boolean>(false);
  const [botWaitingForNextTurn, setBotWaitingForNextTurn] =
    useState<boolean>(false);

  const [statusBanner, setStatusBanner] = useState<string>(
    mode === "fast15"
      ? "🎉 Teneffüs Modu: Herkese ₺1.000 + 3 sürpriz tapu verildi! Zarları salla!"
      : "🎲 Klasik Mod: Herkese ₺1.500 dağıtıldı! Zarları salla!"
  );
  const [logs, setLogs] = useState<MonopolyLogEntry[]>([
    {
      id: "init_log",
      turn: 1,
      text:
        mode === "fast15"
          ? "15 turluk Hızlı Teneffüs maçı başladı! Her oyuncu 3 tapuyla oyuna girdi."
          : "Klasik Monopoly masası kuruldu! Herkes ₺1.500 ile başlıyor.",
      tone: "info",
    },
  ]);

  const [auction, setAuction] = useState<MonopolyAuctionState | null>(null);
  const [activeCard, setActiveCard] = useState<MonopolyDeckCard | null>(null);
  const [tradeModalOpen, setTradeModalOpen] = useState<boolean>(false);
  const [tokenModalOpen, setTokenModalOpen] = useState<boolean>(true);
  const [pendingDebt, setPendingDebt] = useState<MonopolyPendingDebt | null>(
    null
  );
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

  const activePlayer = players[turnOrderIdx] ?? players[0];

  const appendLog = useCallback(
    (
      text: string,
      tone: MonopolyLogEntry["tone"] = "info",
      roundNum: number = currentRound
    ) => {
      setLogs((prev) => [
        {
          id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          turn: roundNum,
          text,
          tone,
        },
        ...prev.slice(0, 29),
      ]);
    },
    [currentRound]
  );

  // Maçı Bitir ve Firestore `players` & `activityFeed`'e Kaydet
  const finishMonopolyMatch = useCallback(
    async (
      latestPlayers: MonopolyPlayerState[],
      latestOwnerships: Record<number, PropertyOwnership>,
      reasonText: string
    ) => {
      if (recordedRef.current) return;
      recordedRef.current = true;
      setPhase("game_over");
      setStatusBanner(reasonText);
      appendLog(reasonText, "win");

      sound.playVictory();
      confetti({
        particleCount: 130,
        spread: 85,
        origin: { y: 0.55 },
      });

      const metrics = latestPlayers.map((p) => {
        const w = calculatePlayerNetWorth(p, latestOwnerships);
        return {
          playerState: p,
          wealth: w,
        };
      });

      metrics.sort((a, b) => {
        if (a.playerState.bankrupt !== b.playerState.bankrupt) {
          return a.playerState.bankrupt ? 1 : -1;
        }
        return b.wealth.totalNetWorth - a.wealth.totalNetWorth;
      });

      const standingsInput: MultiplayerStandingInput[] = metrics.map(
        (m, idx) => {
          const rank = idx + 1;
          const normScore = normalizeMonopolyScore(
            m.wealth.totalNetWorth,
            rank,
            latestPlayers.length,
            m.playerState.bankrupt
          );
          return {
            slotIndex: m.playerState.slotIndex,
            player: m.playerState.playerDoc,
            isBot: m.playerState.isBot,
            rank,
            actionScore: m.wealth.totalNetWorth,
            customFinalScore: normScore,
            statSummary: `Servet: ₺${m.wealth.totalNetWorth.toLocaleString(
              "tr-TR"
            )} (Nakit ₺${m.wealth.cash} • ${m.wealth.propertyCount} Tapu • 🏠${
              m.wealth.houseCount
            } 🏨${m.wealth.hotelCount})`,
          };
        }
      );

      const champ = metrics[0];
      const feedMsg = `${latestPlayers.length} kişilik Monopoly (${
        mode === "fast15" ? "Hızlı Teneffüs" : "Klasik"
      }) maçını ₺${champ.wealth.totalNetWorth.toLocaleString(
        "tr-TR"
      )} net servetle ${champ.playerState.playerDoc.name} kazandı!`;

      const res = await recordMultiplayerMatchResult({
        game: "monopoly",
        standings: standingsInput,
        modeLabel: mode === "fast15" ? "Teneffüs Modu" : "Klasik Mod",
        customFeedMessage: feedMsg,
      });

      if (!unmountedRef.current) {
        setFinalStandings(res);
      }
    },
    [appendLog, mode]
  );

  // Ödeme / Tahsilat Yardımcısı
  const applyCashPayment = useCallback(
    (
      payerSlot: number,
      creditorSlot: number | null,
      amount: number,
      reason: string,
      nextPhaseIfSolvent: MonopolyTurnPhase
    ) => {
      setPlayers((prev) => {
        const next = prev.map((p) => {
          if (p.slotIndex === payerSlot) {
            return { ...p, cash: p.cash - amount };
          }
          if (creditorSlot !== null && p.slotIndex === creditorSlot) {
            return { ...p, cash: p.cash + amount };
          }
          return p;
        });

        const updatedPayer = next.find((p) => p.slotIndex === payerSlot);
        if (updatedPayer && updatedPayer.cash < 0) {
          setPendingDebt({
            debtorSlot: payerSlot,
            creditorSlot,
            amount,
            reason,
          });
          setPhase("debt_crisis");
          setStatusBanner(
            `💸 Eyvah! ${updatedPayer.playerDoc.name} ekside (₺${updatedPayer.cash})! İpotek veya bina satışı lazım.`
          );
        } else {
          setPendingDebt(null);
          setPhase(nextPhaseIfSolvent);
        }
        return next;
      });
    },
    []
  );

  // Oyuncunun vardığı kareyi çözümle
  const resolveLandedTile = useCallback(
    (
      landedTileIndex: number,
      diceTotal: number,
      currentPlayer: MonopolyPlayerState,
      currentOwnerships: Record<number, PropertyOwnership>,
      allowExtraRoll: boolean
    ) => {
      const tile = MONOPOLY_BOARD_TILES[landedTileIndex];
      setSelectedTileIndex(isBuyableTile(tile) ? landedTileIndex : null);
      if (!tile) {
        setPhase("post_roll");
        return;
      }

      if (tile.type === "goToJail") {
        sound.playMonopolyJail();
        setHasExtraRoll(false);
        setPlayers((prev) =>
          prev.map((p) =>
            p.slotIndex === currentPlayer.slotIndex
              ? {
                  ...p,
                  position: 10,
                  inJail: true,
                  jailTurns: 0,
                  consecutiveDoubles: 0,
                }
              : p
          )
        );
        const msg = `🚔 Eyvah! ${currentPlayer.playerDoc.name} Kodese Düştü!`;
        setStatusBanner(msg);
        if (currentPlayer.isBot) setBotAnnouncement(msg);
        appendLog(msg, "jail");
        setPhase("post_roll");
        return;
      }

      if (tile.type === "tax") {
        const tax = tile.taxAmount ?? 100;
        sound.playMonopolyCash(false);
        const msg = `💸 ${currentPlayer.playerDoc.name}, ${tile.name} için kasaya ₺${tax} bayıldı!`;
        setStatusBanner(msg);
        if (currentPlayer.isBot) setBotAnnouncement(msg);
        appendLog(msg, "rent");
        applyCashPayment(
          currentPlayer.slotIndex,
          null,
          tax,
          tile.name,
          "post_roll"
        );
        return;
      }

      if (tile.type === "chance" || tile.type === "community") {
        sound.playMonopolyCardDraw();
        const isChance = tile.type === "chance";
        const deckList = isChance ? decks.chanceDeck : decks.communityDeck;
        const drawn = deckList[0];
        const rotated = [...deckList.slice(1), drawn];
        setDecks((prev) =>
          isChance
            ? { ...prev, chanceDeck: rotated }
            : { ...prev, communityDeck: rotated }
        );
        setActiveCard(drawn);
        setPhase("card_modal");
        const msg = `🃏 ${currentPlayer.playerDoc.name} şansına güvendi, ${
          isChance ? "Şans" : "Kamu Fonu"
        } kartı çekti!`;
        setStatusBanner(msg);
        appendLog(msg, "card");
        return;
      }

      if (isBuyableTile(tile)) {
        const own = currentOwnerships[landedTileIndex];
        if (!own || own.ownerSlot === null) {
          setPhase("buy_or_auction");
          setStatusBanner(
            `🏠 ${tile.name} boşta (₺${tile.price})! Kapacak mısın, ihaleye mi salacaksın?`
          );
          return;
        }

        if (own.ownerSlot !== currentPlayer.slotIndex && !own.mortgaged) {
          const rent = calculateRent(
            landedTileIndex,
            currentOwnerships,
            diceTotal
          );
          const ownerP = players.find((p) => p.slotIndex === own.ownerSlot);
          if (rent > 0 && ownerP) {
            sound.playMonopolyCash(false);
            onComboEnergyChange?.(2);
            const msg = `💸 Kira Zamanı! ${currentPlayer.playerDoc.name}, ${tile.name} için ${ownerP.playerDoc.name} arkadaşına ₺${rent} ödedi!`;
            setStatusBanner(msg);
            if (currentPlayer.isBot) setBotAnnouncement(msg);
            appendLog(msg, "rent");
            applyCashPayment(
              currentPlayer.slotIndex,
              ownerP.slotIndex,
              rent,
              `${tile.name} Kirası`,
              "post_roll"
            );
            return;
          }
        }
      }

      setStatusBanner(
        allowExtraRoll
          ? `🎉 ${currentPlayer.playerDoc.name} ${tile.name} karesinde. Çift attığı için bir daha sallayacak!`
          : `📍 ${currentPlayer.playerDoc.name}, ${tile.name} karesinde keyif yapıyor.`
      );
      setPhase("post_roll");
    },
    [appendLog, applyCashPayment, decks, onComboEnergyChange, players]
  );

  // Piyonu her bir karede 480ms zıplatarak ve sarı çerçeve izi bırakarak tek tek yürüt
  const animateStepsAndResolve = useCallback(
    (
      startPos: number,
      steps: number,
      diceTotal: number,
      currentPlayer: MonopolyPlayerState,
      currentOwnerships: Record<number, PropertyOwnership>,
      allowExtraRoll: boolean
    ) => {
      setPhase("moving");
      setMovingSlotIndex(currentPlayer.slotIndex);
      setSteppingTileIndex(startPos);
      setTrailTileIndices([startPos]);
      let stepCounter = 0;
      let passedStart = false;

      const stepInterval = window.setInterval(() => {
        if (unmountedRef.current) {
          window.clearInterval(stepInterval);
          return;
        }
        stepCounter += 1;
        const nextPos = (startPos + stepCounter) % 40;
        sound.playMonopolyStep(stepCounter);

        setSteppingTileIndex(nextPos);
        setTrailTileIndices((prev) => [...prev.slice(-3), nextPos]);

        if (nextPos === 0) {
          passedStart = true;
        }

        setPlayers((prev) =>
          prev.map((p) =>
            p.slotIndex === currentPlayer.slotIndex
              ? {
                  ...p,
                  position: nextPos,
                  cash: nextPos === 0 ? p.cash + 200 : p.cash,
                }
              : p
          )
        );

        if (nextPos === 0) {
          sound.playMonopolyCash(true);
          appendLog(
            `🏁 ${currentPlayer.playerDoc.name} Başlangıçtan geçti, +₺200 maaşı cebe indirdi!`,
            "buy"
          );
        }

        if (stepCounter >= steps) {
          window.clearInterval(stepInterval);
          setMovingSlotIndex(null);
          const updatedPlayer: MonopolyPlayerState = {
            ...currentPlayer,
            position: nextPos,
            cash: passedStart ? currentPlayer.cash + 200 : currentPlayer.cash,
          };
          const targetTileName =
            MONOPOLY_BOARD_TILES[nextPos]?.name ?? "hedef kare";
          setStatusBanner(
            `📍 ${currentPlayer.playerDoc.name}, ${targetTileName} karesine indi!`
          );

          // 650ms İniş Beklemesi (Nefes Payı)
          window.setTimeout(() => {
            if (!unmountedRef.current) {
              setSteppingTileIndex(null);
              setTrailTileIndices([]);
              resolveLandedTile(
                nextPos,
                diceTotal,
                updatedPlayer,
                currentOwnerships,
                allowExtraRoll
              );
            }
          }, LANDING_BREATH_MS);
        }
      }, PAWN_STEP_INTERVAL_MS);
    },
    [appendLog, resolveLandedTile]
  );

  // Zar Atma İşlemi (1.2sn yuvarlanma + 600ms sonuç gösterimi)
  const handleRollDice = useCallback(() => {
    if (
      isRolling ||
      (phase !== "pre_roll" && !(phase === "post_roll" && hasExtraRoll))
    ) {
      return;
    }

    sound.playMonopolyDiceRoll();
    setIsRolling(true);
    setShowDiceOverlay(true);
    setPhase("rolling");
    setDiceRollKey((k) => k + 1);
    setStatusBanner(`🎲 ${activePlayer.playerDoc.name} zarları sallıyor...`);

    const finalD1 = Math.floor(Math.random() * 6) + 1;
    const finalD2 = Math.floor(Math.random() * 6) + 1;
    const isDoubles = finalD1 === finalD2;
    const total = finalD1 + finalD2;

    // Zarlar yuvarlanırken yüzleri hızlıca değişsin
    const faceTicker = window.setInterval(() => {
      if (unmountedRef.current) return;
      setDice([
        Math.floor(Math.random() * 6) + 1,
        Math.floor(Math.random() * 6) + 1,
      ]);
    }, 125);

    window.setTimeout(() => {
      window.clearInterval(faceTicker);
      if (unmountedRef.current) return;

      setDice([finalD1, finalD2]);
      setIsRolling(false);
      setStatusBanner(
        `🎲 ${activePlayer.playerDoc.name} zarları patlattı: ${finalD1} + ${finalD2} = ${total}!`
      );

      // Sonucu 600ms boyunca ekranda netçe göster, sonra piyon yürüyüşüne geç
      window.setTimeout(() => {
        if (unmountedRef.current) return;
        setShowDiceOverlay(false);

        // 1. Oyuncu Kodesteyse (Hapiste)
        if (activePlayer.inJail) {
          if (isDoubles) {
            const msg = `🔓 Helal! ${activePlayer.playerDoc.name} (${finalD1}-${finalD2}) çift atıp Kodesten firar etti!`;
            setStatusBanner(msg);
            appendLog(msg, "jail");
            setHasExtraRoll(false);
            setPlayers((prev) =>
              prev.map((p) =>
                p.slotIndex === activePlayer.slotIndex
                  ? { ...p, inJail: false, jailTurns: 0, consecutiveDoubles: 0 }
                  : p
              )
            );
            animateStepsAndResolve(
              10,
              total,
              total,
              { ...activePlayer, inJail: false, jailTurns: 0 },
              ownerships,
              false
            );
          } else {
            const nextJailTurns = activePlayer.jailTurns + 1;
            if (nextJailTurns >= 3) {
              sound.playMonopolyCash(false);
              const msg = `🚔 ${activePlayer.playerDoc.name} 3. turda da çift atamadı; ₺50 kefareti bayılıp çıktı!`;
              setStatusBanner(msg);
              appendLog(msg, "jail");
              const updatedCash = activePlayer.cash - 50;
              setPlayers((prev) =>
                prev.map((p) =>
                  p.slotIndex === activePlayer.slotIndex
                    ? {
                        ...p,
                        inJail: false,
                        jailTurns: 0,
                        cash: updatedCash,
                      }
                    : p
                )
              );
              animateStepsAndResolve(
                10,
                total,
                total,
                {
                  ...activePlayer,
                  inJail: false,
                  jailTurns: 0,
                  cash: updatedCash,
                },
                ownerships,
                false
              );
            } else {
              const msg = `🚔 ${activePlayer.playerDoc.name} (${finalD1}-${finalD2}) çift tutturamadı, Kodeste kaldı (${nextJailTurns}/3).`;
              setStatusBanner(msg);
              appendLog(msg, "jail");
              setHasExtraRoll(false);
              setPlayers((prev) =>
                prev.map((p) =>
                  p.slotIndex === activePlayer.slotIndex
                    ? { ...p, jailTurns: nextJailTurns }
                    : p
                )
              );
              setPhase("post_roll");
            }
          }
          return;
        }

        // 2. Normal Zar Atışı: Üst üste 3 çift zar kontrolü
        const nextDoublesCount = isDoubles
          ? activePlayer.consecutiveDoubles + 1
          : 0;

        if (nextDoublesCount >= 3) {
          sound.playMonopolyJail();
          const msg = `🚔 Hız sınırını aştın! ${activePlayer.playerDoc.name} 3 kez üst üste çift attığı için Kodese Düştü!`;
          setStatusBanner(msg);
          appendLog(msg, "jail");
          setHasExtraRoll(false);
          setPlayers((prev) =>
            prev.map((p) =>
              p.slotIndex === activePlayer.slotIndex
                ? {
                    ...p,
                    position: 10,
                    inJail: true,
                    jailTurns: 0,
                    consecutiveDoubles: 0,
                  }
                : p
            )
          );
          setPhase("post_roll");
          return;
        }

        setHasExtraRoll(isDoubles);
        setPlayers((prev) =>
          prev.map((p) =>
            p.slotIndex === activePlayer.slotIndex
              ? { ...p, consecutiveDoubles: nextDoublesCount }
              : p
          )
        );

        appendLog(
          `🎲 ${activePlayer.playerDoc.name} zarları patlattı: ${finalD1} + ${finalD2} = ${total}${
            isDoubles ? " (ÇİFT ZAR!)" : ""
          }!`,
          "info"
        );

        animateStepsAndResolve(
          activePlayer.position,
          total,
          total,
          { ...activePlayer, consecutiveDoubles: nextDoublesCount },
          ownerships,
          isDoubles
        );
      }, DICE_SETTLE_VIEW_MS);
    }, DICE_ROLL_DURATION_MS);
  }, [
    activePlayer,
    animateStepsAndResolve,
    appendLog,
    hasExtraRoll,
    isRolling,
    ownerships,
    phase,
  ]);

  // Hapiste ₺50 Kefaret Ödeme
  const handlePayJailBail = useCallback(() => {
    if (!activePlayer.inJail || activePlayer.cash < 50) return;
    sound.playMonopolyCash(false);
    setPlayers((prev) =>
      prev.map((p) =>
        p.slotIndex === activePlayer.slotIndex
          ? { ...p, cash: p.cash - 50, inJail: false, jailTurns: 0 }
          : p
      )
    );
    const msg = `🔓 ${activePlayer.playerDoc.name} ₺50 kefaret verdi ve Kodesten çıktı! Şimdi zarları sallayabilir.`;
    setStatusBanner(msg);
    appendLog(msg, "jail");
  }, [activePlayer, appendLog]);

  // Hapisten Ücretsiz Çık Kartı Kullanma
  const handleUseJailFreeCard = useCallback(() => {
    if (!activePlayer.inJail || activePlayer.jailFreeCards <= 0) return;
    sound.playClick();
    setPlayers((prev) =>
      prev.map((p) =>
        p.slotIndex === activePlayer.slotIndex
          ? {
              ...p,
              jailFreeCards: p.jailFreeCards - 1,
              inJail: false,
              jailTurns: 0,
            }
          : p
      )
    );
    const msg = `🗝️ ${activePlayer.playerDoc.name} beleş çıkış kartını kullandı ve özgür kaldı!`;
    setStatusBanner(msg);
    appendLog(msg, "jail");
  }, [activePlayer, appendLog]);

  // Sahipsiz Mülkü Satın Alma ("🏠 Kap Bunu!")
  const handleBuyProperty = useCallback(() => {
    if (phase !== "buy_or_auction") return;
    const tile = MONOPOLY_BOARD_TILES[activePlayer.position];
    if (!tile || !tile.price || activePlayer.cash < tile.price) return;

    sound.playMonopolyCash(true);
    onComboEnergyChange?.(2);
    const price = tile.price;

    setPlayers((prev) =>
      prev.map((p) =>
        p.slotIndex === activePlayer.slotIndex
          ? { ...p, cash: p.cash - price }
          : p
      )
    );
    setOwnerships((prev) => ({
      ...prev,
      [tile.index]: {
        tileIndex: tile.index,
        ownerSlot: activePlayer.slotIndex,
        houses: 0,
        mortgaged: false,
      },
    }));

    const msg = `🏠 ${activePlayer.playerDoc.name}, ${tile.name} tapusunu ₺${price}'ye kaptı!`;
    setStatusBanner(msg);
    appendLog(msg, "buy");
    setPhase("post_roll");
  }, [activePlayer, appendLog, onComboEnergyChange, phase]);

  // Açık Artırmayı (İhaleyi) Başlatma ("🔨 İhaleye Sal!")
  const handleStartAuction = useCallback(() => {
    if (phase !== "buy_or_auction") return;
    const tile = MONOPOLY_BOARD_TILES[activePlayer.position];
    if (!tile) return;

    sound.playMonopolyGavel();
    const startBid = Math.max(10, Math.floor((tile.price ?? 100) * 0.4));
    setAuction({
      tileIndex: tile.index,
      currentBid: startBid,
      highestBidderSlot: null,
      activeBidderSlot: activePlayer.slotIndex,
      passedSlots: [],
    });
    setPhase("auction");
    const msg = `🔨 ${tile.name} ihaleye salındı! Açılış: ₺${startBid}.`;
    setStatusBanner(msg);
    appendLog(msg, "info");
  }, [activePlayer, appendLog, phase]);

  const advanceOrFinishAuction = useCallback(
    (nextAuction: MonopolyAuctionState) => {
      const alivePlayers = players.filter((p) => !p.bankrupt);
      const remaining = alivePlayers.filter(
        (p) => !nextAuction.passedSlots.includes(p.slotIndex)
      );

      const tile = MONOPOLY_BOARD_TILES[nextAuction.tileIndex];

      if (
        remaining.length === 0 ||
        (remaining.length === 1 &&
          nextAuction.highestBidderSlot === remaining[0].slotIndex)
      ) {
        if (nextAuction.highestBidderSlot !== null && tile) {
          const winner = players.find(
            (p) => p.slotIndex === nextAuction.highestBidderSlot
          );
          if (winner) {
            sound.playMonopolyCash(true);
            setPlayers((prev) =>
              prev.map((p) =>
                p.slotIndex === winner.slotIndex
                  ? { ...p, cash: p.cash - nextAuction.currentBid }
                  : p
              )
            );
            setOwnerships((prev) => ({
              ...prev,
              [tile.index]: {
                tileIndex: tile.index,
                ownerSlot: winner.slotIndex,
                houses: 0,
                mortgaged: false,
              },
            }));
            const msg = `🔨 ${winner.playerDoc.name}, ihalede ₺${nextAuction.currentBid} ile ${tile.name} tapusunu kaptı!`;
            setStatusBanner(msg);
            appendLog(msg, "buy");
          }
        } else {
          const msg = `🔨 ${tile?.name} ihalesine kimse girmedi, tapu bankada kaldı.`;
          setStatusBanner(msg);
          appendLog(msg, "info");
        }
        setAuction(null);
        setPhase("post_roll");
        return;
      }

      const currentIdx = alivePlayers.findIndex(
        (p) => p.slotIndex === nextAuction.activeBidderSlot
      );
      for (let offset = 1; offset <= alivePlayers.length; offset++) {
        const candidate =
          alivePlayers[(currentIdx + offset) % alivePlayers.length];
        if (!nextAuction.passedSlots.includes(candidate.slotIndex)) {
          setAuction({
            ...nextAuction,
            activeBidderSlot: candidate.slotIndex,
          });
          return;
        }
      }
    },
    [appendLog, players]
  );

  const handleRaiseAuctionBid = useCallback(
    (amountToAdd: number) => {
      if (!auction) return;
      const bidder = players.find(
        (p) => p.slotIndex === auction.activeBidderSlot
      );
      const newBid = auction.currentBid + amountToAdd;
      if (!bidder || bidder.cash < newBid) return;

      sound.playMonopolyGavel();
      const updated: MonopolyAuctionState = {
        ...auction,
        currentBid: newBid,
        highestBidderSlot: bidder.slotIndex,
      };
      advanceOrFinishAuction(updated);
    },
    [advanceOrFinishAuction, auction, players]
  );

  const handlePassAuction = useCallback(() => {
    if (!auction) return;
    sound.playClick();
    const updated: MonopolyAuctionState = {
      ...auction,
      passedSlots: [...auction.passedSlots, auction.activeBidderSlot],
    };
    advanceOrFinishAuction(updated);
  }, [advanceOrFinishAuction, auction]);

  // Çekilen Şans / Kamu Fonu Kartını Uygula
  const handleApplyCard = useCallback(() => {
    if (!activeCard) return;
    const card = activeCard;
    setActiveCard(null);
    appendLog(
      `🃏 ${activePlayer.playerDoc.name} [${
        card.deck === "chance" ? "Şans" : "Kamu Fonu"
      }]: ${card.title}`,
      "card"
    );

    const act = card.action;
    if (act.kind === "money") {
      if (act.amount >= 0) {
        sound.playMonopolyCash(true);
        setPlayers((prev) =>
          prev.map((p) =>
            p.slotIndex === activePlayer.slotIndex
              ? { ...p, cash: p.cash + act.amount }
              : p
          )
        );
        setStatusBanner(
          `🎉 ${activePlayer.playerDoc.name} kasadan +₺${act.amount} kaptı!`
        );
        setPhase("post_roll");
      } else {
        sound.playMonopolyCash(false);
        applyCashPayment(
          activePlayer.slotIndex,
          null,
          Math.abs(act.amount),
          card.title,
          "post_roll"
        );
      }
      return;
    }

    if (act.kind === "getOutOfJailFree") {
      sound.playMonopolyCash(true);
      setPlayers((prev) =>
        prev.map((p) =>
          p.slotIndex === activePlayer.slotIndex
            ? { ...p, jailFreeCards: p.jailFreeCards + 1 }
            : p
        )
      );
      setStatusBanner(
        `🗝️ ${activePlayer.playerDoc.name} "Kodesten Beleş Çık" kartını cebine attı!`
      );
      setPhase("post_roll");
      return;
    }

    if (act.kind === "goToJail") {
      sound.playMonopolyJail();
      setHasExtraRoll(false);
      setPlayers((prev) =>
        prev.map((p) =>
          p.slotIndex === activePlayer.slotIndex
            ? {
                ...p,
                position: 10,
                inJail: true,
                jailTurns: 0,
                consecutiveDoubles: 0,
              }
            : p
        )
      );
      setStatusBanner(
        `🚔 ${activePlayer.playerDoc.name} kart yüzünden Kodese Düştü!`
      );
      setPhase("post_roll");
      return;
    }

    if (act.kind === "moveTo") {
      const currentPos = activePlayer.position;
      const steps = (act.tileIndex - currentPos + 40) % 40;
      if (steps === 0) {
        resolveLandedTile(
          act.tileIndex,
          dice[0] + dice[1],
          activePlayer,
          ownerships,
          hasExtraRoll
        );
      } else {
        animateStepsAndResolve(
          currentPos,
          steps,
          dice[0] + dice[1],
          activePlayer,
          ownerships,
          hasExtraRoll
        );
      }
      return;
    }

    if (act.kind === "moveSteps") {
      const targetPos = (activePlayer.position + act.steps + 40) % 40;
      sound.playMonopolyStep(1);
      setPlayers((prev) =>
        prev.map((p) =>
          p.slotIndex === activePlayer.slotIndex
            ? { ...p, position: targetPos }
            : p
        )
      );
      window.setTimeout(() => {
        if (!unmountedRef.current) {
          resolveLandedTile(
            targetPos,
            dice[0] + dice[1],
            { ...activePlayer, position: targetPos },
            ownerships,
            hasExtraRoll
          );
        }
      }, LANDING_BREATH_MS);
      return;
    }

    if (act.kind === "repairs") {
      let totalRepair = 0;
      for (const own of Object.values(ownerships)) {
        if (own.ownerSlot !== activePlayer.slotIndex) continue;
        if (own.houses === 5) totalRepair += act.perHotel;
        else if (own.houses > 0) totalRepair += own.houses * act.perHouse;
      }
      if (totalRepair === 0) {
        setStatusBanner(
          `✨ ${activePlayer.playerDoc.name} henüz bina dikmediği için tamirat parasındanırttı!`
        );
        setPhase("post_roll");
      } else {
        sound.playMonopolyCash(false);
        applyCashPayment(
          activePlayer.slotIndex,
          null,
          totalRepair,
          `Bina Tamiratı (₺${totalRepair})`,
          "post_roll"
        );
      }
      return;
    }

    if (act.kind === "eachPlayer") {
      const otherAlive = players.filter(
        (p) => !p.bankrupt && p.slotIndex !== activePlayer.slotIndex
      );
      const count = otherAlive.length;
      if (act.amountPerPlayer > 0) {
        const gain = act.amountPerPlayer;
        sound.playMonopolyCash(true);
        setPlayers((prev) =>
          prev.map((p) => {
            if (p.bankrupt) return p;
            if (p.slotIndex === activePlayer.slotIndex) {
              return { ...p, cash: p.cash + gain * count };
            }
            return { ...p, cash: Math.max(0, p.cash - gain) };
          })
        );
        setStatusBanner(
          `🎂 ${activePlayer.playerDoc.name} herkesten ₺${gain} harçlık topladı (+₺${
            gain * count
          })!`
        );
        setPhase("post_roll");
      } else {
        const payEach = Math.abs(act.amountPerPlayer);
        const totalPay = payEach * count;
        sound.playMonopolyCash(false);
        setPlayers((prev) =>
          prev.map((p) => {
            if (p.bankrupt || p.slotIndex === activePlayer.slotIndex) return p;
            return { ...p, cash: p.cash + payEach };
          })
        );
        applyCashPayment(
          activePlayer.slotIndex,
          null,
          totalPay,
          card.title,
          "post_roll"
        );
      }
    }
  }, [
    activeCard,
    activePlayer,
    animateStepsAndResolve,
    appendLog,
    applyCashPayment,
    dice,
    hasExtraRoll,
    ownerships,
    players,
    resolveLandedTile,
  ]);

  // Ev / Otel Dikme
  const handleBuildHouse = useCallback(
    (tileIndex: number) => {
      const check = canBuildHouseOnTile(tileIndex, activePlayer, ownerships);
      if (!check.ok) return;
      const tile = MONOPOLY_BOARD_TILES[tileIndex];
      const nextHouses = (ownerships[tileIndex]?.houses ?? 0) + 1;

      sound.playMonopolyCash(true);
      onComboEnergyChange?.(3);
      setPlayers((prev) =>
        prev.map((p) =>
          p.slotIndex === activePlayer.slotIndex
            ? { ...p, cash: p.cash - check.cost }
            : p
        )
      );
      setOwnerships((prev) => ({
        ...prev,
        [tileIndex]: {
          ...prev[tileIndex],
          houses: nextHouses,
        },
      }));

      const label = nextHouses === 5 ? "🏨 Kırmızı Otel" : `🏠 ${nextHouses}. Yeşil Ev`;
      const msg = `${activePlayer.playerDoc.name}, ${tile.name} caddesine ${label} dikti (-₺${check.cost})!`;
      setStatusBanner(msg);
      appendLog(msg, "buy");
    },
    [activePlayer, appendLog, onComboEnergyChange, ownerships]
  );

  // Ev / Otel Satma
  const handleSellHouse = useCallback(
    (tileIndex: number) => {
      const check = canSellHouseOnTile(tileIndex, activePlayer, ownerships);
      if (!check.ok) return;
      const tile = MONOPOLY_BOARD_TILES[tileIndex];
      const nextHouses = Math.max(0, (ownerships[tileIndex]?.houses ?? 1) - 1);

      sound.playMonopolyCash(true);
      const nextCash = activePlayer.cash + check.refund;
      setPlayers((prev) =>
        prev.map((p) =>
          p.slotIndex === activePlayer.slotIndex ? { ...p, cash: nextCash } : p
        )
      );
      setOwnerships((prev) => ({
        ...prev,
        [tileIndex]: {
          ...prev[tileIndex],
          houses: nextHouses,
        },
      }));

      const msg = `${activePlayer.playerDoc.name}, ${tile.name} üzerindeki 1 binayı nakde çevirdi (+₺${check.refund}).`;
      setStatusBanner(msg);
      appendLog(msg, "info");

      if (phase === "debt_crisis" && nextCash >= 0) {
        setPendingDebt(null);
        setPhase("post_roll");
        setStatusBanner(
          `✨ ${activePlayer.playerDoc.name} borcunu kapattı, rahat bir nefes aldı!`
        );
      }
    },
    [activePlayer, appendLog, ownerships, phase]
  );

  // İpotek Etme / İpotek Kaldırma
  const handleToggleMortgage = useCallback(
    (tileIndex: number) => {
      const own = ownerships[tileIndex];
      const tile = MONOPOLY_BOARD_TILES[tileIndex];
      if (!own || !tile) return;

      if (!own.mortgaged) {
        const check = canMortgageTile(tileIndex, activePlayer, ownerships);
        if (!check.ok) return;
        sound.playMonopolyCash(true);
        const nextCash = activePlayer.cash + check.value;
        setPlayers((prev) =>
          prev.map((p) =>
            p.slotIndex === activePlayer.slotIndex
              ? { ...p, cash: nextCash }
              : p
          )
        );
        setOwnerships((prev) => ({
          ...prev,
          [tileIndex]: {
            ...prev[tileIndex],
            mortgaged: true,
          },
        }));
        const msg = `🏦 ${activePlayer.playerDoc.name}, ${tile.name} tapusunu ipotekledi (+₺${check.value}).`;
        setStatusBanner(msg);
        appendLog(msg, "info");

        if (phase === "debt_crisis" && nextCash >= 0) {
          setPendingDebt(null);
          setPhase("post_roll");
          setStatusBanner(
            `✨ ${activePlayer.playerDoc.name} ipotekle durumu kurtardı!`
          );
        }
      } else {
        const check = canUnmortgageTile(tileIndex, activePlayer, ownerships);
        if (!check.ok) return;
        sound.playMonopolyCash(false);
        setPlayers((prev) =>
          prev.map((p) =>
            p.slotIndex === activePlayer.slotIndex
              ? { ...p, cash: p.cash - check.cost }
              : p
          )
        );
        setOwnerships((prev) => ({
          ...prev,
          [tileIndex]: {
            ...prev[tileIndex],
            mortgaged: false,
          },
        }));
        const msg = `🏦 ${activePlayer.playerDoc.name}, ₺${check.cost} ödeyip ${tile.name} ipoteğini kaldırdı!`;
        setStatusBanner(msg);
        appendLog(msg, "buy");
      }
    },
    [activePlayer, appendLog, ownerships, phase]
  );

  // Takas Teklifini Gerçekleştirme
  const handleExecuteTrade = useCallback(
    (offer: MonopolyTradeOffer) => {
      const target = players.find((p) => p.slotIndex === offer.toSlot);
      if (!target) return;

      if (target.isBot) {
        const evalRes = evaluateTradeOfferForBot(offer, target, ownerships);
        if (!evalRes.accepted) {
          sound.playClick();
          const msg = `🤖 ${target.playerDoc.name} teklifi beğenmedi: ${evalRes.reason}`;
          setStatusBanner(msg);
          appendLog(msg, "trade");
          setTradeModalOpen(false);
          return;
        }
      }

      sound.playMonopolyCash(true);
      setPlayers((prev) =>
        prev.map((p) => {
          if (p.slotIndex === offer.fromSlot) {
            return {
              ...p,
              cash: p.cash - offer.offeredCash + offer.requestedCash,
            };
          }
          if (p.slotIndex === offer.toSlot) {
            return {
              ...p,
              cash: p.cash - offer.requestedCash + offer.offeredCash,
            };
          }
          return p;
        })
      );

      setOwnerships((prev) => {
        const next = { ...prev };
        for (const tIdx of offer.offeredTileIndices) {
          if (next[tIdx]) {
            next[tIdx] = { ...next[tIdx], ownerSlot: offer.toSlot };
          }
        }
        for (const tIdx of offer.requestedTileIndices) {
          if (next[tIdx]) {
            next[tIdx] = { ...next[tIdx], ownerSlot: offer.fromSlot };
          }
        }
        return next;
      });

      const msg = `🤝 ${activePlayer.playerDoc.name} ile ${target.playerDoc.name} el sıkıştı, tapular el değiştirdi!`;
      setStatusBanner(msg);
      appendLog(msg, "trade");
      setTradeModalOpen(false);
    },
    [activePlayer, appendLog, ownerships, players]
  );

  // Sıradaki Oyuncuya Geçiş & Tatlı "Sıra Sende" Geçiş Efekti
  const handleEndTurn = useCallback(() => {
    if (phase === "game_over") return;
    sound.playClick();
    setHasExtraRoll(false);
    setBotAnnouncement(null);
    setBotTurnWarmupDone(false);
    setBotWaitingForNextTurn(false);
    setSteppingTileIndex(null);
    setTrailTileIndices([]);

    const alivePlayers = players.filter((p) => !p.bankrupt);
    if (alivePlayers.length <= 1) {
      void finishMonopolyMatch(
        players,
        ownerships,
        `🏆 Masada tek kalan ${
          alivePlayers[0]?.playerDoc.name ?? activePlayer.playerDoc.name
        } Monopoly şampiyonu oldu!`
      );
      return;
    }

    let nextOrder = turnOrderIdx;
    let wrappedAround = false;
    for (let step = 1; step <= players.length; step++) {
      const candidateIdx = (turnOrderIdx + step) % players.length;
      if (candidateIdx <= turnOrderIdx) {
        wrappedAround = true;
      }
      if (!players[candidateIdx].bankrupt) {
        nextOrder = candidateIdx;
        break;
      }
    }

    const nextRound = wrappedAround ? currentRound + 1 : currentRound;

    if (mode === "fast15" && nextRound > FAST_MODE_MAX_ROUNDS) {
      void finishMonopolyMatch(
        players,
        ownerships,
        `⚡ 15 Turluk Teneffüs Modu bitti! En zengin emlak kralı belli oldu!`
      );
      return;
    }

    const nextP = players[nextOrder];
    setCurrentRound(nextRound);
    setTurnOrderIdx(nextOrder);
    setPhase("pre_roll");
    setSelectedTileIndex(null);
    setStatusBanner(
      `🎯 Sıra ${nextP.playerDoc.name}'da — Zarları salla!`
    );

    // 950ms boyunca "Sıra Sende: [İsim]!" geçiş balonunu göster
    setTurnTransitionName(`${nextP.tokenEmoji} ${nextP.playerDoc.name}`);
    window.setTimeout(() => {
      if (!unmountedRef.current) {
        setTurnTransitionName(null);
      }
    }, 950);
  }, [
    activePlayer,
    currentRound,
    finishMonopolyMatch,
    mode,
    ownerships,
    phase,
    players,
    turnOrderIdx,
  ]);

  // İflas İlan Etme
  const handleDeclareBankruptcy = useCallback(() => {
    sound.playMonopolyBankrupt();
    const creditorSlot = pendingDebt?.creditorSlot ?? null;

    const nextPlayers = players.map((p) =>
      p.slotIndex === activePlayer.slotIndex
        ? { ...p, bankrupt: true, cash: 0, inJail: false }
        : p
    );

    const nextOwnerships: Record<number, PropertyOwnership> = {};
    for (const [k, own] of Object.entries(ownerships)) {
      const idx = Number(k);
      if (own.ownerSlot === activePlayer.slotIndex) {
        nextOwnerships[idx] = {
          tileIndex: idx,
          ownerSlot: creditorSlot,
          houses: 0,
          mortgaged: creditorSlot !== null ? own.mortgaged : false,
        };
      } else {
        nextOwnerships[idx] = own;
      }
    }

    setPlayers(nextPlayers);
    setOwnerships(nextOwnerships);
    setPendingDebt(null);

    const msg = `💥 ${activePlayer.playerDoc.name} iflas bayrağını çekti!`;
    appendLog(msg, "danger");

    const remainingAlive = nextPlayers.filter((p) => !p.bankrupt);
    if (mode === "fast15" || remainingAlive.length <= 1) {
      void finishMonopolyMatch(
        nextPlayers,
        nextOwnerships,
        mode === "fast15"
          ? `⚡ ${activePlayer.playerDoc.name} iflas etti! Teneffüs Modu kurallarıyla en zengin oyuncu kazandı!`
          : `🏆 Rakipleri iflas eden ${
              remainingAlive[0]?.playerDoc.name ?? "Şampiyon"
            } masanın kralı oldu!`
      );
      return;
    }

    let nextOrder = turnOrderIdx;
    for (let step = 1; step <= nextPlayers.length; step++) {
      const candidateIdx = (turnOrderIdx + step) % nextPlayers.length;
      if (!nextPlayers[candidateIdx].bankrupt) {
        nextOrder = candidateIdx;
        break;
      }
    }
    setTurnOrderIdx(nextOrder);
    setBotTurnWarmupDone(false);
    setPhase("pre_roll");
  }, [
    activePlayer,
    appendLog,
    finishMonopolyMatch,
    mode,
    ownerships,
    pendingDebt,
    players,
    turnOrderIdx,
  ]);

  // ============================================================================
  // SAKİNLEŞTİRİLMİŞ YAPAY ZEKA (BOT AI) HAMLE DÖNGÜSÜ
  // ============================================================================
  useEffect(() => {
    if (phase === "game_over" || tokenModalOpen || turnTransitionName) return;

    // 1. İhalede sıra bir Bottaysa (1.1sn düşünüp teklif verir veya pas geçer)
    if (phase === "auction" && auction) {
      const bidder = players.find(
        (p) => p.slotIndex === auction.activeBidderSlot
      );
      if (bidder && bidder.isBot) {
        const timer = window.setTimeout(() => {
          if (unmountedRef.current) return;
          const inc = decideBotAuctionBid(
            bidder,
            auction.tileIndex,
            auction.currentBid,
            ownerships
          );
          if (inc !== null) {
            handleRaiseAuctionBid(inc);
          } else {
            handlePassAuction();
          }
        }, 1100);
        return () => window.clearTimeout(timer);
      }
      return;
    }

    if (!activePlayer || !activePlayer.isBot || activePlayer.bankrupt) return;

    // Aşama A: Bot sırası geldiğinde önce 1.0 saniye "Zarlara üflüyor..." / "Düşünüyor..." göster
    if (phase === "pre_roll" && !botTurnWarmupDone) {
      const phrases = [
        `🤖 ${activePlayer.playerDoc.name} zarlara üflüyor... 🎲`,
        `🤖 ${activePlayer.playerDoc.name} plan yapıyor... 🤔`,
        `🤖 ${activePlayer.playerDoc.name} şansını deniyor... ✨`,
      ];
      const picked = phrases[(currentRound + activePlayer.slotIndex) % phrases.length];
      setBotAnnouncement(picked);
      setStatusBanner(picked);

      const warmTimer = window.setTimeout(() => {
        if (unmountedRef.current) return;
        setBotAnnouncement(null);
        setBotTurnWarmupDone(true);
      }, 1050);
      return () => window.clearTimeout(warmTimer);
    }

    // Aşama B: 1.0sn hazırlık bittikten sonra zarı at
    if (phase === "pre_roll" && botTurnWarmupDone) {
      const rollTimer = window.setTimeout(() => {
        if (unmountedRef.current) return;
        if (activePlayer.inJail) {
          const jAct = decideBotJailAction(activePlayer);
          if (jAct === "use_card") {
            handleUseJailFreeCard();
            return;
          }
          if (jAct === "pay_50") {
            handlePayJailBail();
            return;
          }
        }
        handleRollDice();
      }, 250);
      return () => window.clearTimeout(rollTimer);
    }

    // Aşama C: Piyon indikten sonra 1.2 saniye bekleyip satın alma / ihale kararını versin
    if (phase === "buy_or_auction") {
      const tile = MONOPOLY_BOARD_TILES[activePlayer.position];
      const botDiff = getEffectiveBotDifficulty(
        getSeatBotDifficulty(
          seats.find((s) => s.slotIndex === activePlayer.slotIndex)
        )
      );
      const buyTimer = window.setTimeout(() => {
        if (unmountedRef.current) return;
        const baseWantBuy = decideBotBuyProperty(
          activePlayer,
          activePlayer.position,
          ownerships
        );
        const wantBuy =
          botDiff === "hard"
            ? baseWantBuy ||
              (tile?.price !== undefined && activePlayer.cash >= tile.price + 80)
            : botDiff === "easy"
            ? baseWantBuy && Math.random() < 0.62
            : baseWantBuy;
        if (wantBuy) {
          handleBuyProperty();
          setBotAnnouncement(
            `🤖 ${activePlayer.playerDoc.name}, ${
              tile?.name ?? "burayı"
            } ₺${tile?.price}'ye kaptı! 🏠`
          );
        } else {
          setBotAnnouncement(
            `🤖 ${activePlayer.playerDoc.name}, ${
              tile?.name ?? "burayı"
            } ihaleye saldı! 🔨`
          );
          handleStartAuction();
        }
      }, 1200);
      return () => window.clearTimeout(buyTimer);
    }

    // Aşama D: Kart çektiyse 1.3 saniye kartı ekranda okutup uygulasın
    if (phase === "card_modal" && activeCard) {
      const cardTimer = window.setTimeout(() => {
        if (unmountedRef.current) return;
        handleApplyCard();
      }, 1350);
      return () => window.clearTimeout(cardTimer);
    }

    // Aşama E: Borç krizindeyse 1.2 saniye bekleyip ipotek/bina satışı yapsın
    if (phase === "debt_crisis") {
      const debtTimer = window.setTimeout(() => {
        if (unmountedRef.current) return;
        const liq = decideBotLiquidationStep(activePlayer, ownerships);
        if (liq) {
          if (liq.action === "sell_house") {
            handleSellHouse(liq.tileIndex);
          } else {
            handleToggleMortgage(liq.tileIndex);
          }
        } else {
          handleDeclareBankruptcy();
        }
      }, 1200);
      return () => window.clearTimeout(debtTimer);
    }

    // Aşama F: Hamle sonu (post_roll) — Bot bina dikme kararını verir, ardından OTOMATİK SIRA GEÇMEZ!
    // Yaptığı hamle ekranda büyük özetle durur ve sağ panelde "➡️ Sırayı Geç (Devam Et)" butonu onay bekler!
    if (phase === "post_roll" && !botWaitingForNextTurn) {
      const botDiff = getEffectiveBotDifficulty(
        getSeatBotDifficulty(
          seats.find((s) => s.slotIndex === activePlayer.slotIndex)
        )
      );
      const postTimer = window.setTimeout(() => {
        if (unmountedRef.current) return;
        const rawBuildStep = decideBotBuildOrUnmortgageStep(
          activePlayer,
          ownerships
        );
        const buildStep =
          botDiff === "easy" && Math.random() < 0.5 ? null : rawBuildStep;
        if (buildStep) {
          const bTile = MONOPOLY_BOARD_TILES[buildStep.tileIndex];
          if (buildStep.action === "build") {
            handleBuildHouse(buildStep.tileIndex);
            setBotAnnouncement(
              `🤖 ${activePlayer.playerDoc.name}, ${bTile?.name} üstüne bina dikti! 🏠`
            );
          } else {
            handleToggleMortgage(buildStep.tileIndex);
            setBotAnnouncement(
              `🤖 ${activePlayer.playerDoc.name}, ${bTile?.name} ipoteğini açtı! 🏦`
            );
          }
          return;
        }

        if (hasExtraRoll) {
          setBotAnnouncement(
            `🎲 ${activePlayer.playerDoc.name} çift zar attığı için tekrar sallıyor!`
          );
          setBotTurnWarmupDone(false);
          handleRollDice();
        } else {
          // Otomatik sıra değişimi kapalı: Botun hamle özeti ekranda kalır ve butonla onay beklenir!
          setBotWaitingForNextTurn(true);
          setBotAnnouncement((prev) =>
            prev
              ? prev
              : `✅ ${activePlayer.playerDoc.name} hamlesini tamamladı! Sağdaki "Sırayı Geç" butonuna dokun.`
          );
        }
      }, 1100);
      return () => window.clearTimeout(postTimer);
    }
  }, [
    activeCard,
    activePlayer,
    auction,
    botTurnWarmupDone,
    botWaitingForNextTurn,
    currentRound,
    handleApplyCard,
    handleBuildHouse,
    handleBuyProperty,
    handleDeclareBankruptcy,
    handlePassAuction,
    handlePayJailBail,
    handleRaiseAuctionBid,
    handleRollDice,
    handleSellHouse,
    handleStartAuction,
    handleToggleMortgage,
    handleUseJailFreeCard,
    hasExtraRoll,
    ownerships,
    phase,
    players,
    tokenModalOpen,
    turnTransitionName,
  ]);

  const canHumanRollNow =
    !activePlayer.isBot &&
    !activePlayer.bankrupt &&
    !isRolling &&
    !turnTransitionName &&
    (phase === "pre_roll" || (phase === "post_roll" && hasExtraRoll));

  return (
    <div className="font-monopoly-body relative flex h-full w-full flex-col lg:flex-row items-stretch lg:items-center justify-start lg:justify-between gap-2.5 overflow-y-auto lg:overflow-hidden rounded-2xl sm:rounded-3xl bg-[#E8DFC8] p-1.5 select-none touch-pan-y lg:touch-none">
      {/* 1. SOL PANEL (~22%): Oyuncu Kartları */}
      <PlayerPanel
        players={players}
        activeSlotIndex={activePlayer.slotIndex}
        ownerships={ownerships}
        mode={mode}
        currentRound={currentRound}
        maxRounds={FAST_MODE_MAX_ROUNDS}
        onBackToHub={onBackToHub}
        onRestartWithGate={onRequestNewGameWithGate}
        onOpenTokenCustomize={() => setTokenModalOpen(true)}
        onSelectTile={(idx) => {
          sound.playClick();
          setSelectedTileIndex(idx);
        }}
      />

      {/* 2. ORTA PANEL (Klasik Açık Nane Yeşili #CDE6D0 Monopoly Tahtası) */}
      <div className="flex flex-1 min-h-[360px] sm:min-h-[480px] lg:min-h-0 lg:h-full items-center justify-center min-w-0 overflow-auto lg:overflow-hidden">
        <MonopolyBoard
          mode={mode}
          currentRound={currentRound}
          maxRounds={FAST_MODE_MAX_ROUNDS}
          players={players}
          activePlayer={activePlayer}
          ownerships={ownerships}
          selectedTileIndex={selectedTileIndex}
          steppingTileIndex={steppingTileIndex}
          trailTileIndices={trailTileIndices}
          movingSlotIndex={movingSlotIndex}
          dice={dice}
          diceRollKey={diceRollKey}
          isRolling={isRolling}
          showDiceOverlay={showDiceOverlay}
          botAnnouncement={botAnnouncement}
          turnTransitionName={turnTransitionName}
          statusBanner={statusBanner}
          onSelectTile={(idx) => {
            sound.playClick();
            setSelectedTileIndex(idx);
          }}
        />
      </div>

      {/* 3. SAĞ PANEL (~22%): Eğlenceli Aksiyon Butonları ve Tapu Kartı */}
      <ActionPanel
        phase={phase}
        activePlayer={activePlayer}
        players={players}
        ownerships={ownerships}
        selectedTileIndex={selectedTileIndex}
        pendingDebt={pendingDebt}
        hasExtraRoll={hasExtraRoll}
        botWaitingForNextTurn={botWaitingForNextTurn}
        onRollDice={handleRollDice}
        onPayJailBail={handlePayJailBail}
        onUseJailFreeCard={handleUseJailFreeCard}
        onBuyProperty={handleBuyProperty}
        onStartAuction={handleStartAuction}
        onBuildHouse={handleBuildHouse}
        onSellHouse={handleSellHouse}
        onToggleMortgage={handleToggleMortgage}
        onOpenTradeModal={() => {
          sound.playClick();
          setTradeModalOpen(true);
        }}
        onEndTurn={handleEndTurn}
        onDeclareBankruptcy={handleDeclareBankruptcy}
      />

      {/* AÇIK ARTIRMA (İHALE) MODALI */}
      <AuctionModal
        auction={auction}
        players={players}
        onRaiseBid={handleRaiseAuctionBid}
        onPassAuction={handlePassAuction}
      />

      {/* DOKUNMATİK TAKAS (PAZARLIK) MODALI */}
      <TradeModal
        isOpen={tradeModalOpen}
        activePlayer={activePlayer}
        players={players}
        ownerships={ownerships}
        onClose={() => setTradeModalOpen(false)}
        onExecuteTrade={handleExecuteTrade}
      />

      {/* ŞANS & KAMU FONU KARTI MODALI */}
      <CardModal
        card={activeCard}
        activePlayer={activePlayer}
        onApplyCard={handleApplyCard}
      />

      {/* PİYON & RENK SEÇİM MODALI */}
      <AnimatePresence>
        {tokenModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-sm p-4 select-none"
          >
            <motion.div
              initial={{ scale: 0.92, opacity: 0, y: 14 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.92, opacity: 0, y: 14 }}
              className="w-full max-w-2xl rounded-3xl border-4 border-slate-900 bg-[#FFFDF7] p-5 shadow-[0_10px_0_#0f172a] text-slate-900 space-y-4"
            >
              <div className="flex items-center justify-between border-b-2 border-slate-900/15 pb-3">
                <div>
                  <h3 className="font-monopoly-title text-lg font-black text-slate-950">
                    🎩 Piyonunu ve Rengini Seç!
                  </h3>
                  <p className="text-xs font-bold text-slate-600">
                    Masadaki şanslı piyonunu ve tapu bayrağı rengini belirle.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    sound.playClick();
                    setTokenModalOpen(false);
                  }}
                  className="font-monopoly-title flex min-h-[48px] items-center gap-1.5 rounded-2xl border-2 border-slate-800 bg-emerald-400 hover:bg-emerald-300 px-5 text-xs sm:text-sm font-black text-slate-950 shadow-[0_4px_0_#1e293b] active:translate-y-1 active:shadow-none transition cursor-pointer"
                >
                  <Check className="h-4 w-4" /> 🎲 Hazırız, Başlat!
                </button>
              </div>

              <div className="space-y-3 max-h-[68vh] overflow-y-auto pr-1">
                {players.map((p) => (
                  <div
                    key={p.slotIndex}
                    className="rounded-2xl border-2 border-slate-900 bg-[#CDE6D0]/55 p-3 space-y-2.5"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="text-xl">{p.playerDoc.avatar}</span>
                        <span className="font-monopoly-title text-sm font-black text-slate-950">
                          {p.playerDoc.name}
                        </span>
                      </div>
                      <span
                        className="font-monopoly-title rounded-full border-2 border-slate-900 px-3 py-0.5 text-xs font-black text-slate-950 shadow-[0_2px_0_#0f172a]"
                        style={{ backgroundColor: p.colorHex }}
                      >
                        {p.tokenEmoji} {p.tokenLabel} • {p.colorName}
                      </span>
                    </div>

                    {/* Piyon Seçenekleri */}
                    <div className="flex flex-wrap gap-1.5">
                      {MONOPOLY_TOKENS.map((tk) => {
                        const active = p.tokenKey === tk.key;
                        return (
                          <button
                            key={tk.key}
                            type="button"
                            onClick={() => {
                              sound.playClick();
                              setPlayers((prev) =>
                                prev.map((pl) =>
                                  pl.slotIndex === p.slotIndex
                                    ? {
                                        ...pl,
                                        tokenKey: tk.key as MonopolyTokenKey,
                                        tokenEmoji: tk.emoji,
                                        tokenLabel: tk.label,
                                      }
                                    : pl
                                )
                              );
                            }}
                            className={`font-monopoly-title flex items-center gap-1 rounded-xl border-2 border-slate-900 px-2.5 py-1.5 text-xs font-bold transition cursor-pointer ${
                              active
                                ? "bg-amber-300 text-slate-950 shadow-[0_2px_0_#0f172a]"
                                : "bg-white text-slate-700"
                            }`}
                          >
                            <span>{tk.emoji}</span>
                            <span>{tk.label}</span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Renk Seçenekleri */}
                    <div className="flex flex-wrap gap-2">
                      {MONOPOLY_PLAYER_COLORS.map((col) => {
                        const active = p.colorKey === col.key;
                        return (
                          <button
                            key={col.key}
                            type="button"
                            onClick={() => {
                              sound.playClick();
                              setPlayers((prev) =>
                                prev.map((pl) =>
                                  pl.slotIndex === p.slotIndex
                                    ? {
                                        ...pl,
                                        colorKey: col.key,
                                        colorName: col.name,
                                        colorHex: col.hex,
                                      }
                                    : pl
                                )
                              );
                            }}
                            className={`font-monopoly-title flex items-center gap-1.5 rounded-xl border-2 border-slate-900 px-2.5 py-1 text-xs font-bold cursor-pointer ${
                              active
                                ? "bg-slate-900 text-white scale-105"
                                : "bg-white text-slate-800"
                            }`}
                          >
                            <span
                              className="h-3.5 w-3.5 rounded-full border border-slate-900"
                              style={{ backgroundColor: col.hex }}
                            />
                            <span>{col.name}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* MAÇ SONU ZAFER & NET SERVET EKRANI */}
      <AnimatePresence>
        {finalStandings && finalStandings.length > 0 && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-4"
          >
            <motion.div
              initial={{ scale: 0.9, y: 20, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              className="w-full max-w-xl rounded-3xl border-4 border-slate-900 bg-[#FFFDF7] p-5 sm:p-6 shadow-[0_12px_0_#0f172a] text-center text-slate-900"
            >
              <div className="font-monopoly-title inline-flex items-center gap-1.5 rounded-full border-2 border-slate-900 bg-amber-300 px-3.5 py-1 text-xs font-black uppercase text-slate-950 shadow-[0_2px_0_#0f172a]">
                <Trophy className="h-4 w-4" /> 🎩 MONOPOLY 12-E • MAÇ BİTTİ!
              </div>

              {(() => {
                const champ =
                  finalStandings.find((s) => s.rank === 1) ?? finalStandings[0];
                return (
                  <div className="mt-3">
                    <div className="text-4xl">{champ.player.avatar}</div>
                    <h2 className="font-monopoly-title mt-1 text-xl sm:text-2xl font-black text-slate-950">
                      🏆 Emlak Kralı: {champ.player.name}!
                    </h2>
                    <p className="text-xs font-extrabold text-emerald-700">
                      Toplam Servet: ₺
                      {champ.actionScore.toLocaleString("tr-TR")} • +
                      {champ.finalScore.toLocaleString("tr-TR")} Sınıf Puanı
                    </p>
                  </div>
                );
              })()}

              <div className="mt-4 space-y-2 text-left">
                {finalStandings
                  .slice()
                  .sort((a, b) => a.rank - b.rank)
                  .map((st) => (
                    <div
                      key={st.slotIndex}
                      className={`flex items-center justify-between rounded-2xl border-2 border-slate-900 px-3.5 py-2.5 ${
                        st.rank === 1
                          ? "bg-amber-200 shadow-[0_3px_0_#0f172a]"
                          : "bg-white"
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="font-monopoly-title text-base font-black text-slate-900 w-7">
                          {st.rank === 1
                            ? "🥇"
                            : st.rank === 2
                            ? "🥈"
                            : st.rank === 3
                            ? "🥉"
                            : `#${st.rank}`}
                        </span>
                        <span className="text-2xl">{st.player.avatar}</span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="font-monopoly-title truncate text-sm font-black text-slate-950">
                              {st.player.name}
                            </span>
                            {st.isNewPersonalBest && (
                              <span className="inline-flex items-center gap-0.5 rounded-full bg-fuchsia-300 border border-slate-900 px-2 py-0.5 text-[9px] font-black text-slate-950">
                                <Sparkles className="h-2.5 w-2.5" /> YENİ REKOR!
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] font-bold text-slate-700">
                            {st.statSummary}
                          </div>
                        </div>
                      </div>

                      <div className="text-right shrink-0 pl-2">
                        <div className="font-monopoly-title text-base font-black text-emerald-700 tabular-nums">
                          +{st.finalScore.toLocaleString("tr-TR")} P
                        </div>
                        <div className="text-[10px] font-bold text-slate-500">
                          Sınıf Puanı
                        </div>
                      </div>
                    </div>
                  ))}
              </div>

              <div className="mt-5 grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={onBackToHub}
                  className="font-monopoly-title min-h-[52px] flex items-center justify-center gap-2 rounded-2xl border-2 border-slate-800 bg-white hover:bg-slate-100 text-xs sm:text-sm font-bold text-slate-900 shadow-[0_4px_0_#1e293b] active:translate-y-1 active:shadow-none transition cursor-pointer"
                >
                  <ArrowLeft className="h-4 w-4" /> Ana Menüye Dön
                </button>
                <button
                  type="button"
                  onClick={onRequestNewGameWithGate}
                  className="font-monopoly-title min-h-[52px] flex items-center justify-center gap-2 rounded-2xl border-2 border-slate-800 bg-amber-300 hover:bg-amber-200 text-xs sm:text-sm font-black text-slate-950 shadow-[0_4px_0_#1e293b] active:translate-y-1 active:shadow-none transition cursor-pointer"
                >
                  <RotateCcw className="h-4 w-4" /> Yeni Maç Başlat
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
