export interface TerritoryDef {
  id: number;
  name: string;
  continentId: number;
  x: number; // 0..1000 SVG koordinatı
  y: number; // 0..600 SVG koordinatı
  neighbors: number[];
}

export interface ContinentDef {
  id: number;
  name: string;
  bonus: number;
  fill: string;
  stroke: string;
}

export const CONTINENTS: ContinentDef[] = [
  { id: 0, name: "Kuzey Kaleleri", bonus: 2, fill: "#DBEAFE", stroke: "#2563EB" },
  { id: 1, name: "Zümrüt Orman", bonus: 3, fill: "#D1FAE5", stroke: "#059669" },
  { id: 2, name: "Altın Çöl", bonus: 2, fill: "#FEF3C7", stroke: "#D97706" },
  { id: 3, name: "Demir Dağlar", bonus: 2, fill: "#FCE7F3", stroke: "#DB2777" },
  { id: 4, name: "Kristal Adalar", bonus: 3, fill: "#EDE9FE", stroke: "#7C3AED" },
];

// 20 dengeli stratejik bölge (4 kıta/5 kıta haritası)
export const TERRITORIES: TerritoryDef[] = [
  // Kıta 0: Kuzey Kaleleri (0..3)
  { id: 0, name: "Buz Kalesi", continentId: 0, x: 130, y: 120, neighbors: [1, 2, 4] },
  { id: 1, name: "Kuzey Limanı", continentId: 0, x: 280, y: 95, neighbors: [0, 2, 3] },
  { id: 2, name: "Kurt Tepesi", continentId: 0, x: 215, y: 215, neighbors: [0, 1, 3, 5] },
  { id: 3, name: "Gümüş Geçit", continentId: 0, x: 350, y: 195, neighbors: [1, 2, 8, 9] },

  // Kıta 1: Zümrüt Orman (4..7)
  { id: 4, name: "Yeşil Vadi", continentId: 1, x: 115, y: 310, neighbors: [0, 5, 6] },
  { id: 5, name: "Meşe Köyü", continentId: 1, x: 245, y: 335, neighbors: [2, 4, 6, 7] },
  { id: 6, name: "Yosun Kıyısı", continentId: 1, x: 145, y: 455, neighbors: [4, 5, 7, 12] },
  { id: 7, name: "Orman Kalbi", continentId: 1, x: 295, y: 435, neighbors: [5, 6, 10, 12] },

  // Kıta 2: Altın Çöl (8..11)
  { id: 8, name: "Kum Kapısı", continentId: 2, x: 475, y: 145, neighbors: [3, 9, 14] },
  { id: 9, name: "Güneş Vahası", continentId: 2, x: 455, y: 265, neighbors: [3, 8, 10, 11, 14] },
  { id: 10, name: "Sıcak Kanyon", continentId: 2, x: 440, y: 390, neighbors: [7, 9, 11, 13] },
  { id: 11, name: "Kervan Yolu", continentId: 2, x: 575, y: 325, neighbors: [9, 10, 15, 16] },

  // Kıta 3: Demir Dağlar (12..15)
  { id: 12, name: "Güney Feneri", continentId: 3, x: 315, y: 530, neighbors: [6, 7, 13] },
  { id: 13, name: "Kızıl Boğaz", continentId: 3, x: 505, y: 505, neighbors: [10, 12, 16] },
  { id: 14, name: "Kartal Zirvesi", continentId: 3, x: 645, y: 155, neighbors: [8, 9, 15, 17] },
  { id: 15, name: "Demir Ocak", continentId: 3, x: 675, y: 270, neighbors: [11, 14, 16, 18] },

  // Kıta 4: Kristal Adalar (16..19)
  { id: 16, name: "Mercan Koyu", continentId: 4, x: 695, y: 455, neighbors: [11, 13, 15, 19] },
  { id: 17, name: "Ejder Kayası", continentId: 4, x: 830, y: 145, neighbors: [14, 18] },
  { id: 18, name: "Safir Şehir", continentId: 4, x: 855, y: 295, neighbors: [15, 17, 19] },
  { id: 19, name: "Kraliyet Adası", continentId: 4, x: 845, y: 470, neighbors: [16, 18] },
];
