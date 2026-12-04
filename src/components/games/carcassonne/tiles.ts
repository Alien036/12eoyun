export type EdgeType = "field" | "road" | "city";

export interface CarcassonneTileDef {
  id: string;
  // [Top, Right, Bottom, Left] in rotation 0
  edges: [EdgeType, EdgeType, EdgeType, EdgeType];
  monastery?: boolean;
  shield?: boolean;
  // Şehir kenarları tek bir şehir olarak birleşik mi? (false = karşılıklı iki ayrı küçük kale)
  citiesConnected?: boolean;
  // Yol kenarları birleşik mi? (3-4 yönlü kavşaklarda ayrı yol segmentleri olarak biter)
  isCrossroad?: boolean;
  count: number;
}

export const CARCASSONNE_TILES: CarcassonneTileDef[] = [
  // Başlangıç karosu + Düz şehir + düz yol
  { id: "city_road_straight", edges: ["city", "road", "field", "road"], citiesConnected: true, count: 4 },
  { id: "monastery_field", edges: ["field", "field", "field", "field"], monastery: true, count: 3 },
  { id: "monastery_road", edges: ["field", "field", "road", "field"], monastery: true, count: 2 },
  { id: "road_straight", edges: ["road", "field", "road", "field"], count: 5 },
  { id: "road_curve", edges: ["field", "field", "road", "road"], count: 5 },
  { id: "road_t", edges: ["field", "road", "road", "road"], isCrossroad: true, count: 3 },
  { id: "city_one", edges: ["city", "field", "field", "field"], citiesConnected: true, count: 4 },
  { id: "city_corner", edges: ["city", "city", "field", "field"], citiesConnected: true, count: 3 },
  { id: "city_corner_shield", edges: ["city", "city", "field", "field"], shield: true, citiesConnected: true, count: 2 },
  { id: "city_bridge", edges: ["field", "city", "field", "city"], citiesConnected: true, count: 2 },
  { id: "city_bridge_shield", edges: ["field", "city", "field", "city"], shield: true, citiesConnected: true, count: 2 },
  { id: "city_three_road", edges: ["city", "city", "road", "city"], citiesConnected: true, count: 2 },
  { id: "city_full", edges: ["city", "city", "city", "city"], shield: true, citiesConnected: true, count: 1 },
  { id: "city_road_curve", edges: ["city", "road", "road", "field"], citiesConnected: true, count: 3 },
  { id: "city_two_sep", edges: ["city", "field", "city", "field"], citiesConnected: false, count: 2 },
];

export function getRotatedEdges(
  def: CarcassonneTileDef,
  rotation: number
): [EdgeType, EdgeType, EdgeType, EdgeType] {
  const r = ((rotation % 4) + 4) % 4;
  // saat yönünde r kez döndür: yeni Top = eski (4-r)%4
  return [
    def.edges[(4 - r) % 4],
    def.edges[(5 - r) % 4],
    def.edges[(6 - r) % 4],
    def.edges[(7 - r) % 4],
  ];
}
