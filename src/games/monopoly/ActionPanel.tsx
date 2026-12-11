"use client";

import React from "react";
import {
  Dices,
  Home,
  ArrowLeftRight,
  Landmark,
  KeyRound,
  AlertTriangle,
  Building2,
  MousePointerClick,
} from "lucide-react";
import { COLOR_GROUP_META, MONOPOLY_BOARD_TILES } from "@/data/monopolyBoard";
import {
  canBuildHouseOnTile,
  canMortgageTile,
  canSellHouseOnTile,
  canUnmortgageTile,
  isBuyableTile,
} from "@/lib/monopolyEngine";
import type {
  MonopolyPendingDebt,
  MonopolyPlayerState,
  MonopolyTurnPhase,
  PropertyOwnership,
} from "@/types/monopoly";

interface ActionPanelProps {
  phase: MonopolyTurnPhase;
  activePlayer: MonopolyPlayerState;
  players: MonopolyPlayerState[];
  ownerships: Record<number, PropertyOwnership>;
  selectedTileIndex: number | null;
  pendingDebt: MonopolyPendingDebt | null;
  hasExtraRoll: boolean;
  botWaitingForNextTurn: boolean;
  onRollDice: () => void;
  onPayJailBail: () => void;
  onUseJailFreeCard: () => void;
  onBuyProperty: () => void;
  onStartAuction: () => void;
  onBuildHouse: (tileIndex: number) => void;
  onSellHouse: (tileIndex: number) => void;
  onToggleMortgage: (tileIndex: number) => void;
  onOpenTradeModal: () => void;
  onEndTurn: () => void;
  onDeclareBankruptcy: () => void;
}

export default function ActionPanel({
  phase,
  activePlayer,
  players,
  ownerships,
  selectedTileIndex,
  pendingDebt,
  hasExtraRoll,
  botWaitingForNextTurn,
  onRollDice,
  onPayJailBail,
  onUseJailFreeCard,
  onBuyProperty,
  onStartAuction,
  onBuildHouse,
  onSellHouse,
  onToggleMortgage,
  onOpenTradeModal,
  onEndTurn,
  onDeclareBankruptcy,
}: ActionPanelProps) {
  const isHumanTurn = !activePlayer.isBot && !activePlayer.bankrupt;
  const currentTile = MONOPOLY_BOARD_TILES[activePlayer.position];

  const inspectedTile =
    selectedTileIndex !== null
      ? MONOPOLY_BOARD_TILES[selectedTileIndex] ?? null
      : currentTile && isBuyableTile(currentTile)
      ? currentTile
      : null;

  const inspectedOwn = inspectedTile
    ? ownerships[inspectedTile.index]
    : undefined;
  const inspectedOwner =
    inspectedOwn && inspectedOwn.ownerSlot !== null
      ? players.find((p) => p.slotIndex === inspectedOwn.ownerSlot)
      : undefined;

  const isOwnedByActiveHuman =
    isHumanTurn && inspectedOwn?.ownerSlot === activePlayer.slotIndex;

  const canBuildCheck = inspectedTile
    ? canBuildHouseOnTile(inspectedTile.index, activePlayer, ownerships)
    : { ok: false, cost: 0 };
  const canSellCheck = inspectedTile
    ? canSellHouseOnTile(inspectedTile.index, activePlayer, ownerships)
    : { ok: false, refund: 0 };
  const canMortgageCheck = inspectedTile
    ? canMortgageTile(inspectedTile.index, activePlayer, ownerships)
    : { ok: false, value: 0 };
  const canUnmortgageCheck = inspectedTile
    ? canUnmortgageTile(inspectedTile.index, activePlayer, ownerships)
    : { ok: false, cost: 0 };

  const canActOnProperties =
    isHumanTurn &&
    (phase === "pre_roll" ||
      phase === "post_roll" ||
      phase === "debt_crisis");

  return (
    <aside className="font-monopoly-body flex w-full h-auto lg:h-[calc(100dvh-1.5rem)] lg:w-[22%] lg:min-w-[245px] lg:max-w-[340px] shrink-0 flex-col justify-between gap-2 rounded-2xl sm:rounded-3xl border-[3px] border-slate-900 bg-[#FBF6E9] p-2.5 sm:p-3 text-slate-900 shadow-[0_6px_0_#0f172a] lg:shadow-[0_8px_0_#0f172a] select-none">
      {/* 1. ÜST BÖLÜM: BÜYÜK VE KONTRASTLI AKTİF OYUNCU KARTI + TEK ANA AKSİYON BUTONU */}
      <div className="space-y-2.5 shrink-0">
        <div
          className="rounded-2xl border-2 border-slate-900 p-3 shadow-[0_4px_0_#0f172a]"
          style={{ backgroundColor: "#FFF3B0" }}
        >
          <div className="text-[11px] font-black uppercase tracking-wider text-slate-700">
            🎯 AKTİF OYUNCU
          </div>
          <div className="mt-1 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 border-slate-900 text-lg shadow-sm"
                style={{ backgroundColor: activePlayer.colorHex }}
              >
                {activePlayer.tokenEmoji}
              </span>
              <span className="font-monopoly-title truncate text-lg sm:text-xl font-extrabold text-slate-950">
                {activePlayer.playerDoc.name}
              </span>
            </div>
            <span className="font-monopoly-title shrink-0 rounded-xl border-2 border-slate-900 bg-white px-2.5 py-0.5 text-base font-black text-emerald-800 tabular-nums">
              ₺{activePlayer.cash.toLocaleString("tr-TR")}
            </span>
          </div>
        </div>

        {/* DURUM A: Bot Hamlesini Tamamladıysa -> BÜYÜK "➡️ Sırayı Geç (Devam Et)" BUTONU */}
        {activePlayer.isBot && botWaitingForNextTurn && (
          <button
            type="button"
            onClick={onEndTurn}
            className="font-monopoly-title w-full min-h-[62px] flex items-center justify-center gap-2 rounded-2xl border-2 border-slate-800 bg-emerald-400 hover:bg-emerald-300 text-base sm:text-lg font-black text-slate-950 shadow-[0_5px_0_#1e293b] active:translate-y-1 active:shadow-none transition cursor-pointer animate-pulse"
          >
            <span>➡️ Sırayı Geç (Devam Et)</span>
          </button>
        )}

        {/* DURUM A2: Bot Henüz Zar Atıyor / Yürüyor İse */}
        {activePlayer.isBot && !botWaitingForNextTurn && (
          <div className="rounded-2xl border-2 border-slate-900 bg-sky-100 p-3 text-center shadow-[0_3px_0_#0f172a]">
            <div className="font-monopoly-title text-sm sm:text-base font-black text-slate-950">
              🤖 {activePlayer.playerDoc.name} Hamle Yapıyor...
            </div>
          </div>
        )}

        {/* DURUM B: Zar Atma Sırası -> SADECE TEK BÜYÜK "🎲 Salla Zarları!" BUTONU */}
        {isHumanTurn &&
          ((phase === "pre_roll" && !activePlayer.inJail) ||
            (phase === "post_roll" && hasExtraRoll)) && (
            <button
              type="button"
              onClick={onRollDice}
              className="font-monopoly-title w-full min-h-[62px] flex items-center justify-center gap-2.5 rounded-2xl border-2 border-slate-800 bg-amber-300 hover:bg-amber-200 text-base sm:text-lg font-black text-slate-950 shadow-[0_5px_0_#1e293b] active:translate-y-1 active:shadow-none transition cursor-pointer"
            >
              <Dices className="h-6 w-6 text-rose-600" />
              <span>
                {phase === "post_roll" && hasExtraRoll
                  ? "🎲 Çift Attın! Tekrar Salla!"
                  : "🎲 Salla Zarları!"}
              </span>
            </button>
          )}

        {/* DURUM C: Kodesteyken (Hapiste) Çıkış Seçenekleri */}
        {isHumanTurn && phase === "pre_roll" && activePlayer.inJail && (
          <div className="space-y-2 rounded-2xl border-2 border-slate-900 bg-orange-100 p-2.5 shadow-[0_3px_0_#0f172a]">
            <div className="font-monopoly-title text-xs font-black text-orange-900">
              🚔 Kodese Düştün! ({activePlayer.jailTurns}/3)
            </div>
            <button
              type="button"
              onClick={onRollDice}
              className="font-monopoly-title w-full flex min-h-[48px] items-center justify-center gap-1.5 rounded-2xl border-2 border-slate-800 bg-amber-300 hover:bg-amber-200 text-sm font-black text-slate-950 shadow-[0_4px_0_#1e293b] active:translate-y-1 active:shadow-none transition cursor-pointer"
            >
              <Dices className="h-4 w-4" /> 🎲 Çift Zar Dene!
            </button>
            {activePlayer.cash >= 50 && (
              <button
                type="button"
                onClick={onPayJailBail}
                className="font-monopoly-title w-full flex min-h-[44px] items-center justify-center gap-1.5 rounded-2xl border-2 border-slate-800 bg-emerald-300 hover:bg-emerald-200 text-xs font-black text-slate-950 shadow-[0_4px_0_#1e293b] active:translate-y-1 active:shadow-none transition cursor-pointer"
              >
                💸 ₺50 Kefaret Ver & Çık
              </button>
            )}
            {activePlayer.jailFreeCards > 0 && (
              <button
                type="button"
                onClick={onUseJailFreeCard}
                className="font-monopoly-title w-full flex min-h-[44px] items-center justify-center gap-1.5 rounded-2xl border-2 border-slate-800 bg-sky-300 hover:bg-sky-200 text-xs font-black text-slate-950 shadow-[0_4px_0_#1e293b] active:translate-y-1 active:shadow-none transition cursor-pointer"
              >
                <KeyRound className="h-4 w-4" /> 🗝️ Beleş Çıkış Kartını Kullan
              </button>
            )}
          </div>
        )}

        {/* DURUM D: Boş Mülke Gelince -> SADECE "🏠 Satın Al (₺XXX)" ve "🔨 İhale / Geç" */}
        {isHumanTurn && phase === "buy_or_auction" && currentTile && (
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={activePlayer.cash < (currentTile.price ?? 0)}
              onClick={onBuyProperty}
              className="font-monopoly-title flex min-h-[58px] flex-col items-center justify-center rounded-2xl border-2 border-slate-800 bg-emerald-400 hover:bg-emerald-300 disabled:opacity-40 px-2 py-1.5 text-slate-950 font-black shadow-[0_4px_0_#1e293b] active:translate-y-1 active:shadow-none transition cursor-pointer"
            >
              <span className="text-xs sm:text-sm">🏠 Satın Al</span>
              <span className="text-xs font-extrabold">
                (₺{currentTile.price})
              </span>
            </button>

            <button
              type="button"
              onClick={onStartAuction}
              className="font-monopoly-title flex min-h-[58px] flex-col items-center justify-center rounded-2xl border-2 border-slate-800 bg-orange-300 hover:bg-orange-200 px-2 py-1.5 text-slate-950 font-black shadow-[0_4px_0_#1e293b] active:translate-y-1 active:shadow-none transition cursor-pointer"
            >
              <span className="text-xs sm:text-sm">🔨 İhale / Geç</span>
              <span className="text-[10px] font-bold">Açık Artırma</span>
            </button>
          </div>
        )}

        {/* DURUM E: Gerçek Oyuncu Hamlesini Bitirdiğinde -> SADECE BÜYÜK "✅ Sırayı Sal" BUTONU */}
        {isHumanTurn && phase === "post_roll" && !hasExtraRoll && (
          <button
            type="button"
            onClick={onEndTurn}
            className="font-monopoly-title w-full min-h-[60px] flex items-center justify-center gap-2 rounded-2xl border-2 border-slate-800 bg-sky-300 hover:bg-sky-200 text-base sm:text-lg font-black text-slate-950 shadow-[0_5px_0_#1e293b] active:translate-y-1 active:shadow-none transition cursor-pointer"
          >
            <span>✅ Sırayı Sal</span>
          </button>
        )}

        {/* DURUM F: Borç / İflas Krizi */}
        {phase === "debt_crisis" && pendingDebt && (
          <div className="rounded-2xl border-2 border-slate-900 bg-rose-100 p-2.5 text-xs text-slate-900 space-y-2 shadow-[0_3px_0_#0f172a]">
            <div className="font-monopoly-title flex items-center gap-1.5 font-black text-rose-700">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>💸 Nakit Ekside! (₺{activePlayer.cash})</span>
            </div>
            <p className="text-[11px] font-bold leading-snug text-slate-800">
              Kendi mülküne dokunup aşağıdan <strong>İpotekle</strong> veya{" "}
              <strong>Bina Sat</strong>.
            </p>
            {isHumanTurn && (
              <button
                type="button"
                onClick={onDeclareBankruptcy}
                className="font-monopoly-title w-full min-h-[44px] rounded-2xl border-2 border-slate-800 bg-rose-500 hover:bg-rose-400 text-xs font-bold text-white shadow-[0_4px_0_#1e293b] active:translate-y-1 active:shadow-none transition cursor-pointer"
              >
                🏳️ İflas Bayrağını Çek
              </button>
            )}
          </div>
        )}
      </div>

      {/* 2. ORTA BÖLÜM: TAPU KARTI ÖNİZLEMESİ VE KENDİ MÜLKÜNE TIKLANDIĞINDA ÇIKAN EV/İPOTEK AKSİYONLARI */}
      <div className="my-2.5 flex-1 flex flex-col justify-between overflow-y-auto rounded-2xl border-[3px] border-slate-900 bg-[#FFFDF7] p-3.5 shadow-[0_5px_0_#0f172a] min-h-0">
        {inspectedTile ? (
          <>
            <div>
              {/* Tapu Üst Renk Başlığı */}
              <div
                className="rounded-xl border-2 border-slate-900 px-3 py-2.5 text-center shadow-[0_3px_0_#0f172a]"
                style={{
                  backgroundColor:
                    inspectedTile.colorHex ??
                    (inspectedTile.type === "station"
                      ? "#FDE047"
                      : inspectedTile.type === "utility"
                      ? "#7DD3FC"
                      : "#CDE6D0"),
                }}
              >
                <div className="font-monopoly-title text-[10px] font-black uppercase tracking-wider text-slate-950 bg-white/85 rounded-full px-2.5 py-0.5 inline-block border border-slate-900">
                  {inspectedTile.colorGroup
                    ? COLOR_GROUP_META[inspectedTile.colorGroup].label
                    : inspectedTile.type === "station"
                    ? "🚂 İSTASYON TAPUSU"
                    : inspectedTile.type === "utility"
                    ? "⚡ KAMU İDARESİ"
                    : "🎲 TAHTA KARESİ"}
                </div>
                <div className="font-monopoly-title mt-1 flex items-center justify-center gap-1.5 text-lg sm:text-xl font-black text-white drop-shadow-[1px_2px_0_#0f172a]">
                  <span>{inspectedTile.icon}</span>
                  <span>{inspectedTile.name}</span>
                </div>
              </div>

              {/* Sahip Durumu */}
              <div className="mt-2.5 flex items-center justify-between rounded-xl bg-amber-100/80 border-2 border-slate-900 px-3 py-2 text-xs">
                <span className="font-extrabold text-slate-700">Sahibi:</span>
                {inspectedOwner ? (
                  <span className="font-monopoly-title inline-flex items-center gap-1 font-black text-slate-950">
                    <span>{inspectedOwner.tokenEmoji}</span>
                    <span>{inspectedOwner.playerDoc.name}</span>
                    {inspectedOwn?.mortgaged && (
                      <span className="rounded bg-rose-600 px-1.5 py-0.2 text-[9px] text-white">
                        İPOTEKLİ
                      </span>
                    )}
                  </span>
                ) : isBuyableTile(inspectedTile) ? (
                  <span className="font-monopoly-title font-black text-emerald-700">
                    Sahipsiz • ₺{inspectedTile.price}
                  </span>
                ) : (
                  <span className="font-extrabold text-slate-700">
                    Masa Karesi
                  </span>
                )}
              </div>

              {/* Kira Tablosu */}
              {inspectedTile.type === "street" && inspectedTile.rents ? (
                <div className="mt-2.5 space-y-1.5 text-xs sm:text-sm text-slate-800">
                  <div className="flex justify-between font-bold">
                    <span>Arsa Kirası:</span>
                    <strong className="text-slate-950">
                      ₺{inspectedTile.rents[0]}
                    </strong>
                  </div>
                  <div className="flex justify-between font-extrabold text-amber-800">
                    <span>Tam Renk Seti (2x):</span>
                    <strong>₺{inspectedTile.rents[0] * 2}</strong>
                  </div>
                  {[1, 2, 3, 4].map((hCount) => (
                    <div
                      key={hCount}
                      className={`flex justify-between rounded-lg px-2 py-0.5 ${
                        inspectedOwn?.houses === hCount
                          ? "bg-emerald-200 border border-slate-900 text-slate-950 font-black"
                          : "font-semibold"
                      }`}
                    >
                      <span>🏠 {hCount} Ev:</span>
                      <strong>₺{inspectedTile.rents![hCount]}</strong>
                    </div>
                  ))}
                  <div
                    className={`flex justify-between rounded-lg px-2 py-0.5 ${
                      inspectedOwn?.houses === 5
                        ? "bg-rose-200 border border-slate-900 text-rose-950 font-black"
                        : "font-extrabold text-rose-700"
                    }`}
                  >
                    <span>🏨 OTEL:</span>
                    <strong>₺{inspectedTile.rents[5]}</strong>
                  </div>

                  <div className="mt-2 pt-2 border-t-2 border-dashed border-slate-900/20 flex justify-between text-xs font-bold text-slate-600">
                    <span>Ev Maliyeti: ₺{inspectedTile.houseCost}</span>
                    <span>İpotek: ₺{inspectedTile.mortgageValue}</span>
                  </div>
                </div>
              ) : inspectedTile.type === "station" ? (
                <div className="mt-2.5 space-y-1.5 text-xs sm:text-sm font-bold text-slate-800">
                  <div className="flex justify-between">
                    <span>1 İstasyon:</span>
                    <strong>₺25</strong>
                  </div>
                  <div className="flex justify-between">
                    <span>2 İstasyon:</span>
                    <strong>₺50</strong>
                  </div>
                  <div className="flex justify-between">
                    <span>3 İstasyon:</span>
                    <strong>₺100</strong>
                  </div>
                  <div className="flex justify-between text-rose-700 font-black">
                    <span>4 İstasyon:</span>
                    <strong>₺200</strong>
                  </div>
                </div>
              ) : inspectedTile.type === "utility" ? (
                <div className="mt-2.5 space-y-2 text-xs sm:text-sm font-bold text-slate-800">
                  <p>
                    • 1 İdare varsa kira: Zar toplamı{" "}
                    <strong className="text-rose-700">x4</strong>
                  </p>
                  <p>
                    • 2 İdare varsa kira: Zar toplamı{" "}
                    <strong className="text-emerald-700">x10</strong>
                  </p>
                </div>
              ) : (
                <div className="mt-3 rounded-xl bg-[#CDE6D0]/50 border border-slate-900/20 p-3 text-center text-xs font-bold text-slate-800">
                  {inspectedTile.subtitle || "Özel oyun karesi."}
                </div>
              )}
            </div>

            {/* SADECE OYUNCUNUN KENDİ MÜLKÜ SEÇİLİYKEN GÖRÜNEN KÜÇÜK BAĞLAMSAL AKSİYONLAR */}
            {canActOnProperties && isOwnedByActiveHuman && (
              <div className="mt-3 pt-2.5 border-t-2 border-slate-900/15 space-y-1.5">
                {canBuildCheck.ok && (
                  <button
                    type="button"
                    onClick={() => onBuildHouse(inspectedTile.index)}
                    className="font-monopoly-title w-full min-h-[42px] flex items-center justify-center gap-1.5 rounded-xl border-2 border-slate-800 bg-emerald-300 hover:bg-emerald-200 text-xs font-black text-slate-950 shadow-[0_3px_0_#1e293b] active:translate-y-0.5 active:shadow-none transition cursor-pointer"
                  >
                    <Home className="h-4 w-4" />
                    <span>
                      {inspectedOwn?.houses === 4 ? "🏨 Otel Dik" : "🏠 Ev Dik"}{" "}
                      (₺{inspectedTile.houseCost})
                    </span>
                  </button>
                )}

                {canSellCheck.ok && (
                  <button
                    type="button"
                    onClick={() => onSellHouse(inspectedTile.index)}
                    className="font-monopoly-title w-full min-h-[40px] flex items-center justify-center gap-1.5 rounded-xl border-2 border-slate-800 bg-rose-300 hover:bg-rose-200 text-xs font-bold text-slate-950 shadow-[0_3px_0_#1e293b] active:translate-y-0.5 active:shadow-none transition cursor-pointer"
                  >
                    <Building2 className="h-3.5 w-3.5" />
                    <span>🏚️ 1 Bina Sat (+₺{canSellCheck.refund})</span>
                  </button>
                )}

                {(canMortgageCheck.ok || canUnmortgageCheck.ok) && (
                  <button
                    type="button"
                    onClick={() => onToggleMortgage(inspectedTile.index)}
                    className="font-monopoly-title w-full min-h-[40px] flex items-center justify-center gap-1.5 rounded-xl border-2 border-slate-800 bg-amber-200 hover:bg-amber-300 text-xs font-bold text-slate-950 shadow-[0_3px_0_#1e293b] active:translate-y-0.5 active:shadow-none transition cursor-pointer"
                  >
                    <Landmark className="h-3.5 w-3.5" />
                    <span>
                      {inspectedOwn?.mortgaged
                        ? `🏦 İpoteği Kaldır (-₺${canUnmortgageCheck.cost})`
                        : `🏦 Tapuyu İpotekle (+₺${canMortgageCheck.value})`}
                    </span>
                  </button>
                )}
              </div>
            )}
          </>
        ) : (
          <div className="my-auto flex flex-col items-center justify-center text-center p-4 space-y-2.5">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl border-2 border-slate-900 bg-[#CDE6D0] text-slate-900 shadow-[0_3px_0_#0f172a]">
              <MousePointerClick className="h-7 w-7" />
            </div>
            <div className="font-monopoly-title text-sm sm:text-base font-black text-slate-900">
              İncelemek İçin Bir Kareye Dokun
            </div>
            <p className="text-xs font-bold text-slate-500 leading-relaxed">
              Tahtadaki herhangi bir caddeye veya kendi mülküne dokunarak kira
              tablosunu açabilir, ev kurabilir ya da ipotek yapabilirsin.
            </p>
          </div>
        )}
      </div>

      {/* 3. EN ALT: SADECE KÜÇÜK İKİNCİL PAZARLIK (TAKAS) BUTONU */}
      {canActOnProperties && (
        <button
          type="button"
          onClick={onOpenTradeModal}
          className="font-monopoly-title w-full min-h-[42px] flex items-center justify-center gap-1.5 rounded-2xl border-2 border-slate-800 bg-fuchsia-200 hover:bg-fuchsia-300 text-xs font-bold text-slate-950 shadow-[0_3px_0_#1e293b] active:translate-y-0.5 active:shadow-none transition cursor-pointer shrink-0"
        >
          <ArrowLeftRight className="h-3.5 w-3.5" />
          <span>🤝 Komşuyla Pazarlık (Takas)</span>
        </button>
      )}
    </aside>
  );
}
