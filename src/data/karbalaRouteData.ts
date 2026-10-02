// ═══════════════════════════════════════════════════════════
// 📍 بيانات مسار طريق ياحسين - كربلاء
// ═══════════════════════════════════════════════════════════
//
// المصدر: BRouter (مسار حقيقي من OpenStreetMap)
// نظام التوزيع: Anchor-Based (كل مفرزة مربوطة بعمودها)
//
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
// 🏛️ المفارز الأربعة (إحداثيات حقيقية GPS)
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
    pillar: 1081,
    lat: 32.882392,
    lng: 44.351356,
    color: "#F59E0B",
    bgColor: "rgba(245, 158, 11, 0.15)",
    type: "branch",
    icon: "🟢",
  },
  {
    id: "m3",
    name: "مفرزة ٣",
    pillar: 1076,
    lat: 32.880282,
    lng: 44.350733,
    color: "#8B5CF6",
    bgColor: "rgba(139, 92, 246, 0.15)",
    type: "branch",
    icon: "🟢",
  },
];

// ═══════════════════════════════════════════════════════════
// 🛣️ مسار طريق ياحسين الحقيقي (48 نقطة)
// ═══════════════════════════════════════════════════════════

export const ROUTE_COORDINATES: RoutePoint[] = [
  { lat: 32.926040, lng: 44.364519 },
  { lat: 32.926064, lng: 44.364568 },
  { lat: 32.925167, lng: 44.364979 },
  { lat: 32.925003, lng: 44.364988 },
  { lat: 32.924358, lng: 44.365024 },
  { lat: 32.924337, lng: 44.365026 },
  { lat: 32.923740, lng: 44.365140 },
  { lat: 32.923738, lng: 44.365141 },
  { lat: 32.920940, lng: 44.366412 },
  { lat: 32.920939, lng: 44.366412 },
  { lat: 32.920617, lng: 44.366462 },
  { lat: 32.920388, lng: 44.366483 },
  { lat: 32.920383, lng: 44.366484 },
  { lat: 32.920227, lng: 44.366427 },
  { lat: 32.920149, lng: 44.366398 },
  { lat: 32.916109, lng: 44.364358 },
  { lat: 32.907585, lng: 44.360054 },
  { lat: 32.905360, lng: 44.358930 },
  { lat: 32.903928, lng: 44.358222 },
  { lat: 32.903477, lng: 44.358029 },
  { lat: 32.902307, lng: 44.357666 },
  { lat: 32.900983, lng: 44.357257 },
  { lat: 32.900081, lng: 44.356978 },
  { lat: 32.896541, lng: 44.356098 },
  { lat: 32.895185, lng: 44.355722 },
  { lat: 32.895169, lng: 44.355716 },
  { lat: 32.895157, lng: 44.355713 },
  { lat: 32.894649, lng: 44.355540 },
  { lat: 32.894636, lng: 44.355533 },
  { lat: 32.894443, lng: 44.355443 },
  { lat: 32.894338, lng: 44.355394 },
  { lat: 32.894194, lng: 44.355327 },
  { lat: 32.894145, lng: 44.355304 },
  { lat: 32.894102, lng: 44.355273 },
  { lat: 32.893929, lng: 44.355153 },
  { lat: 32.893839, lng: 44.355090 },
  { lat: 32.893398, lng: 44.354914 },
  { lat: 32.892751, lng: 44.354658 },
  { lat: 32.892733, lng: 44.354652 },
  { lat: 32.891882, lng: 44.354380 },
  { lat: 32.888967, lng: 44.353452 },
  { lat: 32.888857, lng: 44.353418 },
  { lat: 32.885687, lng: 44.352442 },
  { lat: 32.882094, lng: 44.351336 },
  { lat: 32.882008, lng: 44.351310 },
  { lat: 32.881750, lng: 44.351230 },
  { lat: 32.881703, lng: 44.351216 },
  { lat: 32.881097, lng: 44.351007 },
  { lat: 32.880222, lng: 44.350741 },
];

// ═══════════════════════════════════════════════════════════
// 🎯 Anchor Points (نقاط الربط)
// ═══════════════════════════════════════════════════════════

export interface AnchorPoint {
  pillar: number;
  stationId: string;
  lat: number;
  lng: number;
  routeDistance: number;
  routePercent: number;
}

export const ANCHOR_POINTS: Omit<AnchorPoint, "routeDistance" | "routePercent">[] = [
  { pillar: 1218, stationId: "m1", lat: 32.925691, lng: 44.364510 },
  { pillar: 1129, stationId: "central", lat: 32.896195, lng: 44.355938 },
  { pillar: 1081, stationId: "m2", lat: 32.882392, lng: 44.351356 },
  { pillar: 1076, stationId: "m3", lat: 32.880282, lng: 44.350733 },
];

// ═══════════════════════════════════════════════════════════
// 📏 الثوابت
// ═══════════════════════════════════════════════════════════

export const FIRST_PILLAR = 1218;
export const LAST_PILLAR = 1076;
export const TOTAL_PILLARS = FIRST_PILLAR - LAST_PILLAR + 1; // 143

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
  for (let i = 1; i < ROUTE_COORDINATES.length; i++) {
    const prev = ROUTE_COORDINATES[i - 1];
    const curr = ROUTE_COORDINATES[i];
    const d = haversineDistance(prev.lat, prev.lng, curr.lat, curr.lng);
    distances.push(distances[i - 1] + d);
  }
  return distances;
}

export function getPointAtDistance(distance: number): RoutePoint | null {
  const distances = calculateRouteDistances();
  const totalLength = distances[distances.length - 1];

  if (distance < 0 || distance > totalLength) return null;

  for (let i = 0; i < distances.length - 1; i++) {
    if (distance >= distances[i] && distance <= distances[i + 1]) {
      const segmentLength = distances[i + 1] - distances[i];
      const t = segmentLength === 0 ? 0 : (distance - distances[i]) / segmentLength;

      const p1 = ROUTE_COORDINATES[i];
      const p2 = ROUTE_COORDINATES[i + 1];

      return {
        lat: p1.lat + (p2.lat - p1.lat) * t,
        lng: p1.lng + (p2.lng - p1.lng) * t,
      };
    }
  }

  return ROUTE_COORDINATES[ROUTE_COORDINATES.length - 1];
}

/**
 * ⚡ البحث عن أقرب نقطة على المسار (طريقة دقيقة: نمر على كل القطاعات)
 */
export function findClosestPointOnRoute(
  lat: number,
  lng: number
): { distance: number; percent: number } {
  const distances = calculateRouteDistances();
  const totalLength = distances[distances.length - 1];

  let minDist = Infinity;
  let bestDistance = 0;

  // نمر على كل الأزواج (n-1) ونختبر نقاط داخل كل قطاع
  for (let i = 0; i < ROUTE_COORDINATES.length - 1; i++) {
    const p1 = ROUTE_COORDINATES[i];
    const p2 = ROUTE_COORDINATES[i + 1];
    const segLen = distances[i + 1] - distances[i];

    // نقاط الاختبار داخل القطاع (21 نقطة)
    const STEPS = 20;
    for (let s = 0; s <= STEPS; s++) {
      const t = s / STEPS;
      const testLat = p1.lat + (p2.lat - p1.lat) * t;
      const testLng = p1.lng + (p2.lng - p1.lng) * t;
      const d = haversineDistance(lat, lng, testLat, testLng);
      if (d < minDist) {
        minDist = d;
        bestDistance = distances[i] + segLen * t;
      }
    }
  }

  return {
    distance: bestDistance,
    percent: totalLength === 0 ? 0 : bestDistance / totalLength,
  };
}

export function calculateAnchors(): AnchorPoint[] {
  return ANCHOR_POINTS.map((anchor) => {
    const { distance, percent } = findClosestPointOnRoute(anchor.lat, anchor.lng);
    return {
      ...anchor,
      routeDistance: distance,
      routePercent: percent,
    };
  });
}

/**
 * 🎯 توزيع الأعمدة بنظام Anchor-Based
 * 
 * كل مفرزة مربوطة بعمودها الصحيح
 * الأعمدة بين كل مفرزتين موزعة بالتساوي
 */
export function calculateAllPillars(): Pillar[] {
  const anchors = calculateAnchors();
  const pillars: Pillar[] = [];

  // ترتيب: من عمود 1218 إلى 1076
  const sortedAnchors = [...anchors].sort((a, b) => b.pillar - a.pillar);

  for (let i = 0; i < sortedAnchors.length - 1; i++) {
    const startAnchor = sortedAnchors[i];
    const endAnchor = sortedAnchors[i + 1];

    const pillarCount = startAnchor.pillar - endAnchor.pillar;
    const startDist = startAnchor.routeDistance;
    const endDist = endAnchor.routeDistance;

    // نضيف كل عمود في القطاع (بدون النهاية، عشان ما يتكرر)
    for (let j = 0; j < pillarCount; j++) {
      const t = pillarCount === 0 ? 0 : j / pillarCount;
      const dist = startDist + (endDist - startDist) * t;
      const point = getPointAtDistance(dist);
      if (!point) continue;

      const pillarNumber = startAnchor.pillar - j;

      pillars.push({
        number: pillarNumber,
        lat: point.lat,
        lng: point.lng,
        distanceFromStart: dist,
      });
    }
  }

  // نضيف آخر عمود (1076)
  const lastAnchor = sortedAnchors[sortedAnchors.length - 1];
  const lastPoint = getPointAtDistance(lastAnchor.routeDistance);
  if (lastPoint) {
    pillars.push({
      number: lastAnchor.pillar,
      lat: lastPoint.lat,
      lng: lastPoint.lng,
      distanceFromStart: lastAnchor.routeDistance,
    });
  }

  return pillars.sort((a, b) => b.number - a.number);
}

export function findNearestPillar(lat: number, lng: number): Pillar | null {
  const pillars = calculateAllPillars();
  if (pillars.length === 0) return null;

  let nearest = pillars[0];
  let minDist = haversineDistance(lat, lng, nearest.lat, nearest.lng);

  for (const p of pillars) {
    const d = haversineDistance(lat, lng, p.lat, p.lng);
    if (d < minDist) {
      minDist = d;
      nearest = p;
    }
  }

  return nearest;
}

export function getTotalRouteLength(): number {
  const distances = calculateRouteDistances();
  return distances[distances.length - 1];
}