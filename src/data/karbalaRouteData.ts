// ═══════════════════════════════════════════════════════════
// 📍 بيانات مسار طريق ياحسين - كربلاء
// ═══════════════════════════════════════════════════════════
// القسم المعتمد: 1076 → 1082 (7 أعمدة)
// المفارز: مواقع مستقلة (مو مرتبطة بأرقام الأعمدة)
// ═══════════════════════════════════════════════════════════

export interface RoutePoint {
  lat: number;
  lng: number;
}

export interface Station {
  id: string;
  name: string;
  pillar: number;
  lat: number;
  lng: number;
  color: string;
  bgColor: string;
  type: "central" | "branch";
  icon: string;
}

export interface Pillar {
  number: number;
  lat: number;
  lng: number;
  distanceFromStart: number;
}

// ═══════════════════════════════════════════════════════════
// 🏛️ المفارز (مواقع حقيقية — مو مرتبطة بأرقام الأعمدة)
// ═══════════════════════════════════════════════════════════

export const STATIONS: Station[] = [
  {
    id: "m1",
    name: "مفرزة ١",
    pillar: 1218,
    lat: 32.925691,
    lng: 44.364510,
    color: "#3B82F6",
    bgColor: "rgba(59, 130, 246, 0.15)",
    type: "branch",
    icon: "🟢",
  },
  {
    id: "central",
    name: "وحدة السيطرة المركزية",
    pillar: 1129,
    lat: 32.896195,
    lng: 44.355938,
    color: "#C9A227",
    bgColor: "rgba(201, 162, 39, 0.15)",
    type: "central",
    icon: "🏛️",
  },
  {
    id: "m2",
    name: "مفرزة ٢",
    pillar: 1082,
    // ⚡ موقع المفرزة الحقيقي (من داخل المفرزة)
    lat: 32.882394,
    lng: 44.351358,
    color: "#F59E0B",
    bgColor: "rgba(245, 158, 11, 0.15)",
    type: "branch",
    icon: "🟢",
  },
  {
    id: "m3",
    name: "مفرزة ٣",
    pillar: 1077,
    // ⚡ موقع المفرزة الحقيقي (من داخل المفرزة)
    lat: 32.880291,
    lng: 44.350658,
    color: "#8B5CF6",
    bgColor: "rgba(139, 92, 246, 0.15)",
    type: "branch",
    icon: "🟢",
  },
];

// ═══════════════════════════════════════════════════════════
// 🛣️ الأعمدة (تسلسل مستقل عن المفارز)
// ═══════════════════════════════════════════════════════════

export const RECORDED_POINTS: { pillar: number; lat: number; lng: number }[] = [
  { pillar: 1082, lat: 32.882421, lng: 44.351421 },
  { pillar: 1081, lat: 32.882149, lng: 44.351371 },
  { pillar: 1080, lat: 32.881818, lng: 44.351226 },
  { pillar: 1079, lat: 32.881056, lng: 44.351014 },
  { pillar: 1078, lat: 32.880743, lng: 44.350924 },
  { pillar: 1077, lat: 32.880387, lng: 44.350832 },
  { pillar: 1076, lat: 32.880036, lng: 44.350711 },
];

// ═══════════════════════════════════════════════════════════
// 🛣️ ROUTE_COORDINATES — المسار للخريطة
// ═══════════════════════════════════════════════════════════

export const ROUTE_COORDINATES: RoutePoint[] = RECORDED_POINTS.map((p) => ({
  lat: p.lat,
  lng: p.lng,
}));

// ═══════════════════════════════════════════════════════════
// 📏 الثوابت
// ═══════════════════════════════════════════════════════════

export const FIRST_PILLAR = 1082;
export const LAST_PILLAR = 1076;
export const PILLAR_SPACING = 40;
export const TOTAL_PILLARS = FIRST_PILLAR - LAST_PILLAR + 1;

// ═══════════════════════════════════════════════════════════
// 🧮 دوال حسابية
// ═══════════════════════════════════════════════════════════

export function haversineDistance(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371000;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export function calculateRouteDistances(): number[] {
  const distances: number[] = [0];
  for (let i = 1; i < RECORDED_POINTS.length; i++) {
    const prev = RECORDED_POINTS[i - 1];
    const curr = RECORDED_POINTS[i];
    const d = haversineDistance(prev.lat, prev.lng, curr.lat, curr.lng);
    distances.push(distances[i - 1] + d);
  }
  return distances;
}

export function getTotalRouteLength(): number {
  const distances = calculateRouteDistances();
  return distances[distances.length - 1];
}

export function calculateAllPillars(): Pillar[] {
  const distances = calculateRouteDistances();
  return RECORDED_POINTS.map((p, i) => ({
    number: p.pillar,
    lat: p.lat,
    lng: p.lng,
    distanceFromStart: distances[i],
  })).sort((a, b) => b.number - a.number);
}