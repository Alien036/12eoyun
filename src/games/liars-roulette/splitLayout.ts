/** Bölünmüş ekran hücresi — kesirli (0..1), sol-üst orijinli. HUD ve renderer aynı kaynağı kullanır. */
export interface CellRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export function computeLayout(n: number): CellRect[] {
  const cell = (x: number, y: number, w: number, h: number): CellRect => ({
    x,
    y,
    w,
    h,
  });
  switch (n) {
    case 1:
      return [cell(0, 0, 1, 1)];
    case 2:
      // Yan yana dikey iki ekran (50% x 100%)
      return [cell(0, 0, 0.5, 1), cell(0.5, 0, 0.5, 1)];
    case 3:
      // Üstte 2 (50% x 50%), altta tam genişlikte 1
      return [cell(0, 0, 0.5, 0.5), cell(0.5, 0, 0.5, 0.5), cell(0, 0.5, 1, 0.5)];
    case 4:
      return [
        cell(0, 0, 0.5, 0.5),
        cell(0.5, 0, 0.5, 0.5),
        cell(0, 0.5, 0.5, 0.5),
        cell(0.5, 0.5, 0.5, 0.5),
      ];
    case 5: {
      const t = 1 / 3;
      return [
        cell(0, 0, t, 0.5),
        cell(t, 0, t, 0.5),
        cell(2 * t, 0, t, 0.5),
        cell(t / 2, 0.5, t, 0.5),
        cell(t / 2 + t, 0.5, t, 0.5),
      ];
    }
    default: {
      // 3x2 ızgara (6 oyuncu)
      const t = 1 / 3;
      return Array.from({ length: Math.min(6, Math.max(1, n)) }, (_, i) =>
        cell((i % 3) * t, Math.floor(i / 3) * 0.5, t, 0.5)
      );
    }
  }
}
