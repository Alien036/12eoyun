"use client";

import { getSeatBotDifficulty } from "@/lib/aiDifficulty";

import React, { useEffect, useRef, useState } from "react";
import type { MultiplayerFinalStanding, MultiplayerSeat } from "@/lib/firestore";
import { sound } from "@/lib/sound";
import { TabletopGameShell } from "../shared/TabletopGameShell";
import { finalizeTabletopMatch } from "../shared/tabletopHelpers";
import {
  GEM_COLORS,
  GEM_META,
  advanceSplendorTurn,
  applyBuyCard,
  applyReserveCard,
  applyTakeGems,
  canAffordCard,
  createInitialSplendorState,
  runSplendorBotAction,
  totalTokens,
  type DevCard,
  type GemColor,
  type SplendorState,
} from "./engine";

interface SplendorViewProps {
  seats: MultiplayerSeat[];
  onBackToHub: () => void;
  onRequestNewGameWithGate: () => void;
}

export function SplendorView({
  seats,
  onBackToHub,
  onRequestNewGameWithGate,
}: SplendorViewProps) {
  const [game, setGame] = useState<SplendorState>(() =>
    createInitialSplendorState(seats.length)
  );
  const [stagedGems, setStagedGems] = useState<GemColor[]>([]);
  const [gemHint, setGemHint] = useState<string | null>(null);
  const [selectedCard, setSelectedCard] = useState<{
    source: "market" | "reserved";
    tier: 1 | 2 | 3;
    index: number;
    card: DevCard;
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
  const me = game.players[game.turnIndex];

  useEffect(() => {
    if (game.phase !== "game_over" || recordedRef.current) return;
    recordedRef.current = true;
    sound.playVictory();
    const rawScores = game.players.map((p) => p.points * 100 + p.cardsOwned);
    const summaries = game.players.map(
      (p) => `${p.points} Prestij • ${p.cardsOwned} Kart`
    );
    void finalizeTabletopMatch({
      game: "splendor",
      seats,
      rawScores,
      statSummaries: summaries,
      modeLabel: `${seats.length} Kişilik Mücevher`,
    }).then((res) => {
      if (!unmountedRef.current) setFinalStandings(res);
    });
  }, [game, seats]);

  useEffect(() => {
    if (game.phase !== "action" || !currentSeat?.isBot) return;
    const t = setTimeout(() => {
      if (unmountedRef.current) return;
      const res = runSplendorBotAction(game, getSeatBotDifficulty(currentSeat));
      sound.playTabletopGemCollect();
      setStagedGems([]);
      setSelectedCard(null);
      setGame(res.nextState);
      setBanner(`🤖 ${currentSeat.player.name} ${res.description}`);
    }, 750);
    return () => clearTimeout(t);
  }, [game, currentSeat]);

  const handleToggleBankGem = (gem: GemColor) => {
    if (game.phase !== "action" || currentSeat?.isBot) return;
    setSelectedCard(null);
    setGemHint(null);
    const space = 10 - totalTokens(me.tokens);
    if (stagedGems.length >= space) {
      sound.playInvalid();
      setGemHint("En fazla 10 taş taşıyabilirsin!");
      return;
    }

    const sameCount = stagedGems.filter((g) => g === gem).length;
    if (stagedGems.length === 0) {
      if (game.bank[gem] < 1) {
        sound.playInvalid();
        setGemHint("Bankada bu taştan kalmadı.");
        return;
      }
      sound.playTabletopGemCollect();
      setStagedGems([gem]);
      return;
    }
    if (stagedGems.length === 1 && stagedGems[0] === gem) {
      // Aynı taştan 2 alma kuralı: bankada >= 4 olmalı
      if (game.bank[gem] >= 4) {
        sound.playTabletopGemCollect();
        setStagedGems([gem, gem]);
      } else {
        sound.playInvalid();
        setGemHint("Aynı renkten 2 taş almak için bankada en az 4 taş olmalı!");
      }
      return;
    }
    if (stagedGems.length === 2 && stagedGems[0] === stagedGems[1]) {
      sound.playInvalid();
      setGemHint("Aynı renkten 2 taş seçtin — başka taş ekleyemezsin.");
      return;
    }
    if (stagedGems.length >= 3) {
      sound.playInvalid();
      setGemHint("En fazla 3 farklı taş seçebilirsin.");
      return;
    }
    if (sameCount > 0) {
      sound.playInvalid();
      setGemHint("Farklı renklerden seçerken aynı rengi tekrar alamazsın.");
      return;
    }
    if (game.bank[gem] < 1) {
      sound.playInvalid();
      setGemHint("Bankada bu taştan kalmadı.");
      return;
    }
    sound.playTabletopGemCollect();
    setStagedGems([...stagedGems, gem]);
  };

  const handleConfirmGems = () => {
    if (stagedGems.length === 0 || game.phase !== "action") return;
    sound.playTabletopTilePlace();
    setGemHint(null);
    setGame((prev) => applyTakeGems(prev, stagedGems));
    setBanner(
      `${currentSeat.player.name} ${stagedGems.map((g) => GEM_META[g].icon).join(" ")} taş aldı.`
    );
    setStagedGems([]);
  };

  const handleBuySelected = () => {
    if (!selectedCard || game.phase !== "action") return;
    const res = applyBuyCard(
      game,
      selectedCard.source,
      selectedCard.tier,
      selectedCard.index
    );
    if (!res.boughtCard) {
      sound.playInvalid();
      return;
    }
    sound.playTabletopScorePop();
    setSelectedCard(null);
    setGame(res.nextState);
    setBanner(
      `${currentSeat.player.name} ${GEM_META[res.boughtCard.bonus].label} kartı aldı (+${res.boughtCard.points}⭐)${
        res.gainedNoble ? ` ve ${res.gainedNoble.name} (+3⭐) kazandı!` : "!"
      }`
    );
  };

  const handleReserveSelected = () => {
    if (
      !selectedCard ||
      selectedCard.source !== "market" ||
      game.phase !== "action"
    )
      return;
    if (me.reserved.length >= 3) {
      sound.playInvalid();
      return;
    }
    sound.playTabletopGemCollect();
    setGame((prev) =>
      applyReserveCard(prev, selectedCard.tier, selectedCard.index)
    );
    setBanner(`${currentSeat.player.name} bir kartı Altın ile rezerve etti.`);
    setSelectedCard(null);
  };

  const hudPlayers = seats.map((seat, idx) => {
    const p = game.players[idx];
    return {
      seat,
      scoreLabel: `${p.points} ⭐`,
      secondaryLabel: `${totalTokens(p.tokens)}/10 Taş • ${p.cardsOwned} Kart`,
      badgeText: p.reserved.length > 0 ? `${p.reserved.length} Rezerv` : undefined,
      extraNode: (
        <div className="space-y-1">
          <div className="text-[9px] font-bold uppercase tracking-wide text-slate-500">
            Taş + İndirim
          </div>
          <div className="flex flex-wrap gap-1">
            {GEM_COLORS.map((g) => (
              <span
                key={g}
                className={`inline-flex items-center gap-0.5 rounded-md border border-slate-900/40 px-1.5 py-0.5 text-[10px] font-black ${GEM_META[g].bg} ${GEM_META[g].text}`}
              >
                {p.tokens[g]}
                {p.bonuses[g] > 0 && (
                  <span className="opacity-85">+{p.bonuses[g]}</span>
                )}
              </span>
            ))}
            {p.tokens.gold > 0 && (
              <span className="inline-flex items-center rounded-md border border-slate-900/40 bg-amber-300 px-1.5 py-0.5 text-[10px] font-black text-amber-950">
                🟡{p.tokens.gold}
              </span>
            )}
          </div>
        </div>
      ),
    };
  });

  const renderCard = (
    card: DevCard | null,
    source: "market" | "reserved",
    tier: 1 | 2 | 3,
    index: number
  ) => {
    if (!card) {
      return (
        <div
          key={`empty_${tier}_${index}`}
          className="flex h-24 items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-100/60 text-xs font-bold text-slate-400"
        >
          Boş
        </div>
      );
    }
    const affordable = canAffordCard(me, card);
    const isSel =
      selectedCard?.source === source &&
      selectedCard.tier === tier &&
      selectedCard.index === index;
    const bMeta = GEM_META[card.bonus];

    return (
      <button
        key={card.id}
        type="button"
        onClick={() => {
          if (game.phase !== "action" || currentSeat?.isBot) return;
          sound.playClick();
          setStagedGems([]);
          setGemHint(null);
          setSelectedCard({ source, tier, index, card });
        }}
        className={`relative flex h-24 cursor-pointer flex-col justify-between rounded-xl border-2 border-slate-900 bg-white p-2 text-left transition ${
          isSel
            ? "ring-4 ring-yellow-400 -translate-y-0.5 shadow-[0_5px_0_#0f172a]"
            : affordable
            ? "ring-2 ring-emerald-400 shadow-[0_3px_0_#0f172a] hover:-translate-y-0.5"
            : "shadow-[0_3px_0_#0f172a] hover:bg-slate-50"
        }`}
      >
        <div className="flex items-center justify-between">
          <span className="font-monopoly-title text-lg font-black text-slate-900">
            {card.points > 0 ? card.points : ""}
          </span>
          <span
            className={`flex h-6 w-6 items-center justify-center rounded-full border-2 border-slate-900 text-xs ${bMeta.bg}`}
          >
            {bMeta.icon}
          </span>
        </div>

        <div className="flex flex-wrap gap-1">
          {GEM_COLORS.map((g) => {
            const amt = card.cost[g];
            if (!amt) return null;
            return (
              <span
                key={g}
                className={`inline-flex h-5 min-w-[1.25rem] items-center justify-center rounded-full border border-slate-900 px-1 text-[11px] font-black ${GEM_META[g].bg} ${GEM_META[g].text}`}
              >
                {amt}
              </span>
            );
          })}
        </div>
      </button>
    );
  };

  return (
    <TabletopGameShell
      gameKey="splendor"
      title="Splendor"
      icon="💎"
      subtitle={
        game.finalRoundTriggered ? "Son Tur! (15+ ⭐)" : "Hedef: 15 Prestij ⭐"
      }
      players={hudPlayers}
      activeIndex={game.turnIndex}
      turnNumber={game.round}
      statusText={
        game.phase === "turn_done"
          ? "Hamle tamamlandı — sırayı geçebilirsiniz."
          : selectedCard
          ? "Seçilen kartı sağ panelden Satın Al veya Rezerve Et."
          : "Sağdan veya aşağıdan mücevher topla ya da bir karta tıkla."
      }
      actionBanner={banner}
      pendingContinue={
        game.phase === "turn_done"
          ? {
              label: "➡️ Sırayı Geç",
              detail: game.finalRoundTriggered
                ? "15+ Prestij barajı geçildi! Tur eşitleniyor."
                : undefined,
              onContinue: () => {
                setBanner(null);
                setGemHint(null);
                setGame((prev) => advanceSplendorTurn(prev));
              },
            }
          : null
      }
      onBackToHub={onBackToHub}
      onRestartWithGate={onRequestNewGameWithGate}
      finalStandings={finalStandings}
      centerContent={
        <div className="flex h-full w-full flex-col justify-between gap-2 p-1">
          {/* SOYLULAR */}
          <div className="flex flex-wrap items-center gap-2 rounded-2xl border-2 border-slate-900/20 bg-[#FBF6E9] px-3 py-1.5">
            <span className="text-xs font-black uppercase text-slate-700">
              Soylular (+3⭐):
            </span>
            {game.nobles.map((n) => (
              <div
                key={n.id}
                title={n.name}
                className="flex items-center gap-1 rounded-xl border-2 border-slate-900 bg-amber-100 px-2 py-1 text-xs font-black"
              >
                <span>👑</span>
                {GEM_COLORS.map((g) =>
                  n.req[g] ? (
                    <span
                      key={g}
                      className={`rounded px-1 text-[10px] ${GEM_META[g].bg} ${GEM_META[g].text}`}
                    >
                      {n.req[g]}
                    </span>
                  ) : null
                )}
              </div>
            ))}
          </div>

          {/* TAŞ BANKASI (AYRI, KOLAY TIKLANABİLİR ŞERİT) */}
          <div className="space-y-1.5 rounded-2xl border-2 border-slate-900/20 bg-white px-3 py-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-black uppercase text-slate-700">
                Taş Bankası:
              </span>
              <div className="flex flex-wrap items-center gap-2">
                {GEM_COLORS.map((g) => (
                  <button
                    key={g}
                    type="button"
                    disabled={
                      game.phase !== "action" ||
                      currentSeat?.isBot ||
                      game.bank[g] === 0
                    }
                    onClick={() => handleToggleBankGem(g)}
                    className={`flex cursor-pointer items-center gap-1.5 rounded-full border-2 border-slate-900 px-3 py-2 text-sm font-black shadow-[0_3px_0_#0f172a] transition hover:scale-105 active:translate-y-0.5 disabled:opacity-45 ${GEM_META[g].bg} ${GEM_META[g].text}`}
                  >
                    <span>{GEM_META[g].icon}</span>
                    <span>{game.bank[g]}</span>
                  </button>
                ))}
                <span className="flex items-center gap-1.5 rounded-full border-2 border-slate-900 bg-amber-300 px-3 py-2 text-sm font-black text-amber-950">
                  <span>🟡</span>
                  <span>{game.bank.gold}</span>
                </span>
              </div>
            </div>
            {gemHint && (
              <div className="rounded-xl border border-rose-300 bg-rose-50 px-2.5 py-1 text-center text-xs font-extrabold text-rose-800">
                ⚠️ {gemHint}
              </div>
            )}
          </div>

          {/* 3 SEVİYE KART MARKETİ */}
          <div className="flex flex-1 flex-col justify-center gap-2">
            {([3, 2, 1] as const).map((tier) => (
              <div key={tier} className="grid grid-cols-5 items-center gap-2">
                <div
                  className={`flex h-24 flex-col items-center justify-center rounded-xl border-2 border-slate-900 text-center text-white shadow-[0_3px_0_#0f172a] ${
                    tier === 3
                      ? "bg-indigo-600"
                      : tier === 2
                      ? "bg-amber-600"
                      : "bg-emerald-600"
                  }`}
                >
                  <span className="font-monopoly-title text-base font-black">
                    Seviye {tier}
                  </span>
                  <span className="text-xs font-bold opacity-90">
                    ({game.decks[tier].length} deste)
                  </span>
                </div>
                {game.market[tier].map((card, idx) =>
                  renderCard(card, "market", tier, idx)
                )}
              </div>
            ))}
          </div>

          {/* AKTİF OYUNCU REZERVE KARTLARI */}
          {me.reserved.length > 0 && (
            <div className="flex items-center gap-2 rounded-2xl border-2 border-slate-900/20 bg-amber-50 px-3 py-1.5">
              <span className="text-xs font-black text-amber-950">
                📌 {currentSeat.player.name} Rezerve Kartları:
              </span>
              <div className="grid flex-1 grid-cols-3 gap-2">
                {me.reserved.map((c, idx) =>
                  renderCard(c, "reserved", c.tier, idx)
                )}
              </div>
            </div>
          )}
        </div>
      }
      rightPanelContent={
        <div className="space-y-3">
          {stagedGems.length > 0 && (
            <div className="space-y-2 rounded-2xl border-2 border-slate-900 bg-sky-100 p-3">
              <div className="text-xs font-black uppercase text-sky-900">
                Seçilen Mücevherler ({stagedGems.length}/3)
              </div>
              <div className="flex gap-2">
                {stagedGems.map((g, i) => (
                  <span
                    key={i}
                    className={`rounded-full border-2 border-slate-900 px-2.5 py-1 text-sm font-black ${GEM_META[g].bg} ${GEM_META[g].text}`}
                  >
                    {GEM_META[g].icon} {GEM_META[g].label}
                  </span>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setStagedGems([]);
                    setGemHint(null);
                  }}
                  className="cursor-pointer rounded-xl border-2 border-slate-900 bg-white py-2 text-xs font-black"
                >
                  Temizle
                </button>
                <button
                  type="button"
                  onClick={handleConfirmGems}
                  className="cursor-pointer rounded-xl border-2 border-slate-900 bg-emerald-400 py-2 text-xs font-black text-slate-950 shadow-[0_3px_0_#0f172a]"
                >
                  ✅ Taşları Al
                </button>
              </div>
            </div>
          )}

          {selectedCard && (
            <div className="space-y-2.5 rounded-2xl border-2 border-slate-900 bg-amber-100 p-3">
              <div className="flex items-center justify-between">
                <span className="font-monopoly-title text-base font-black">
                  Seçili Kart ({selectedCard.card.points} ⭐)
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedCard(null)}
                  className="cursor-pointer rounded-lg border border-slate-900 bg-white px-2 py-0.5 text-xs font-bold"
                >
                  Kapat
                </button>
              </div>
              <div className="text-xs font-bold text-slate-700">
                Kalıcı İndirim:{" "}
                <b>
                  +1 {GEM_META[selectedCard.card.bonus].icon}{" "}
                  {GEM_META[selectedCard.card.bonus].label}
                </b>
              </div>
              <div className="flex flex-col gap-2">
                {canAffordCard(me, selectedCard.card) ? (
                  <button
                    type="button"
                    onClick={handleBuySelected}
                    className="font-monopoly-title cursor-pointer rounded-xl border-2 border-slate-900 bg-emerald-400 py-2.5 text-sm font-black text-slate-950 shadow-[0_3px_0_#0f172a]"
                  >
                    💎 Kartı Satın Al
                  </button>
                ) : (
                  (() => {
                    const missingGems = GEM_COLORS.map((g) => {
                      const need = Math.max(
                        0,
                        (selectedCard.card.cost[g] ?? 0) - me.bonuses[g]
                      );
                      const short = Math.max(0, need - me.tokens[g]);
                      return { gem: g, short };
                    }).filter((x) => x.short > 0);
                    const totalShort = missingGems.reduce(
                      (acc, x) => acc + x.short,
                      0
                    );
                    const netNeeded = Math.max(0, totalShort - me.tokens.gold);
                    return (
                      <div className="space-y-1.5 rounded-xl border border-rose-400 bg-rose-50 px-2.5 py-2 text-center text-xs font-extrabold text-rose-800">
                        <div>Eksik Taşlar:</div>
                        <div className="flex flex-wrap justify-center gap-1">
                          {missingGems.map(({ gem, short }) => (
                            <span
                              key={gem}
                              className={`inline-flex items-center gap-1 rounded-full border border-slate-900 px-2 py-0.5 text-[11px] font-black ${GEM_META[gem].bg} ${GEM_META[gem].text}`}
                            >
                              {GEM_META[gem].icon} {short}
                            </span>
                          ))}
                        </div>
                        {me.tokens.gold > 0 && (
                          <div className="text-[11px] font-bold text-rose-700">
                            (🟡 {me.tokens.gold} Altın ile toplam {netNeeded} taş
                            daha gerekli)
                          </div>
                        )}
                      </div>
                    );
                  })()
                )}

                {selectedCard.source === "market" && me.reserved.length < 3 && (
                  <button
                    type="button"
                    onClick={handleReserveSelected}
                    className="font-monopoly-title cursor-pointer rounded-xl border-2 border-slate-900 bg-amber-300 py-2 text-xs font-black text-slate-950 shadow-[0_3px_0_#0f172a]"
                  >
                    📌 Rezerve Et (+1 🟡 Altın)
                  </button>
                )}
              </div>
            </div>
          )}

          {!selectedCard && stagedGems.length === 0 && (
            <div className="rounded-2xl border-2 border-slate-900/20 bg-[#FBF6E9] p-3 text-xs font-bold leading-relaxed text-slate-700">
              • Üstteki taş bankasından <b>3 farklı taş</b> veya bankada en az 4
              tane varsa <b>aynı taştan 2 adet</b> seçebilirsin.
              <br />• Veya ortadaki bir geliştirme kartına tıklayıp{" "}
              <b>Satın Al / Rezerve Et</b> seç.
              <br />• Kalıcı taşların tutunca Soylular otomatik gelir (+3⭐)!
            </div>
          )}
        </div>
      }
    />
  );
}
