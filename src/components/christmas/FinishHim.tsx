"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { PiSkullFill, PiSnowflakeFill, PiCrownFill } from "react-icons/pi";
import { sound } from "@/lib/sound";

export interface FinishHimEvent {
  /** Her yeni olayda artan kimlik (aynı metin tekrar gelse de efekt yeniden oynar) */
  id: number;
  /** Elenen oyuncu adı */
  victim: string;
  /** Maçı bitiren son eleme mi? */
  final: boolean;
  /** final=true ise kazanan adı */
  winner?: string;
}

export const FINISH_HIM_MS = 1900;

/**
 * Rakip elendiğinde ekrana çakılan dev "FINISH HIM!" yazısı + gong ve ses sentezi.
 * Sarsılan çerçevelerden etkilenmemesi için body'ye portallanır.
 */
export default function FinishHim({
  event,
  xmas,
}: {
  event: FinishHimEvent | null;
  xmas: boolean;
}) {
  const [mounted, setMounted] = useState(false);
  const [shown, setShown] = useState<FinishHimEvent | null>(null);

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!event) return;
    setShown(event);
    sound.playFinishHim();
    const root = document.documentElement;
    root.setAttribute("data-finish", "on");
    const t = window.setTimeout(() => {
      setShown((cur) => (cur?.id === event.id ? null : cur));
      root.removeAttribute("data-finish");
    }, FINISH_HIM_MS);
    return () => {
      window.clearTimeout(t);
      root.removeAttribute("data-finish");
    };
  }, [event]);

  if (!mounted || !shown) return null;

  const Icon = xmas ? PiSnowflakeFill : PiSkullFill;

  return createPortal(
    <div
      key={shown.id}
      className="fh-root"
      data-xmas={xmas ? "true" : "false"}
      aria-live="assertive"
      role="alert"
    >
      <div className="fh-flash" />
      <div className="fh-bars" />
      <div className="fh-stage">
        <div className="fh-icons" aria-hidden>
          <Icon className="fh-ico fh-ico-l" />
          <Icon className="fh-ico fh-ico-r" />
        </div>
        <div className="fh-title" data-text="FINISH HIM!">
          FINISH HIM!
        </div>
        <div className="fh-sub">
          {shown.final && shown.winner ? (
            <>
              <PiCrownFill className="fh-crown" />
              <span>
                <b>{shown.winner}</b> tahtayı ele geçirdi
              </span>
            </>
          ) : (
            <span>
              <b>{shown.victim}</b> elendi
            </span>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
