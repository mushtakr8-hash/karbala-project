import { useState, useEffect, useMemo, useRef } from "react";
import AdminLayout from "../../components/admin/AdminLayout";
import toast from "react-hot-toast";
import {
  MapContainer,
  TileLayer,
  Marker,
  Polyline,
  Tooltip,
  useMap,
} from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import {
  addPoint,
  getAllPoints,
  deletePoint,
  clearAllPoints,
  updatePoint,
  saveRecorderSetting,
  getRecorderSetting,
  type RecordedPoint,
} from "../../data/routeRecorderDB";
import {
  Crosshair,
  Save,
  Trash2,
  RotateCcw,
  MapPin,
  Navigation,
  Settings as SettingsIcon,
  CheckCircle2,
  AlertCircle,
  FileCode,
  FileJson,
  Zap,
  LocateFixed,
  Move,
  X,
  ArrowDown,
  ArrowUp,
  Ruler,
  Edit3,
  Menu,
  ChevronDown,
} from "lucide-react";

const C = {
  bgCard: "var(--bg-card)",
  bgInput: "var(--bg-input)",
  bgSecondary: "var(--bg-secondary)",
  gold: "var(--gold)",
  goldLight: "var(--gold-light)",
  textPrimary: "var(--text-primary)",
  textSecondary: "var(--text-secondary)",
  textMuted: "var(--text-muted)",
  border: "var(--border)",
  borderLight: "var(--border-light)",
  success: "var(--success)",
  danger: "var(--danger)",
  info: "var(--info)",
  warning: "var(--warning)",
};

const DEFAULT_START_PILLAR = 1218;
const DEFAULT_END_PILLAR = 1076;
const DEFAULT_MAX_DISTANCE = 45;
const DEFAULT_SAMPLES = 100;
const DEFAULT_EXPECTED_GAP = 40;
const SAMPLING_INTERVAL_MS = 100;
const MAX_ACCURACY = 3;

const SETTINGS_KEY = "route-recorder-settings";

type Direction = "descending" | "ascending";

interface RecorderSettings {
  startPillar: number;
  endPillar: number;
  maxDistance: number;
  samplesPerPoint: number;
  expectedGap: number;
  direction: Direction;
}

function haversineDistance(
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

function getMyLocationIcon(): L.DivIcon {
  return L.divIcon({
    className: "my-location-marker",
    html: `
      <div style="position: relative; width: 40px; height: 40px;">
        <div style="
          position: absolute; inset: 0; border-radius: 50%;
          background: rgba(59, 130, 246, 0.3);
          animation: pulse 1.5s ease-out infinite;
        "></div>
        <div style="
          position: absolute; top: 50%; left: 50%;
          transform: translate(-50%, -50%);
          width: 18px; height: 18px;
          background: #3B82F6;
          border: 3px solid white; border-radius: 50%;
          box-shadow: 0 2px 8px rgba(59, 130, 246, 0.6), 0 0 12px rgba(59, 130, 246, 0.8);
        "></div>
      </div>
      <style>
        @keyframes pulse {
          0% { transform: scale(1); opacity: 0.7; }
          100% { transform: scale(2.5); opacity: 0; }
        }
      </style>
    `,
    iconSize: [40, 40],
    iconAnchor: [20, 20],
  });
}

function getDraggablePinIcon(): L.DivIcon {
  return L.divIcon({
    className: "draggable-pin",
    html: `
      <div style="position: relative; width: 40px; height: 50px;">
        <div style="
          position: absolute; top: 0; left: 50%;
          transform: translateX(-50%) rotate(-45deg);
          width: 32px; height: 32px;
          background: #DC2626;
          border: 3px solid white;
          border-radius: 50% 50% 50% 0;
          box-shadow: 0 3px 10px rgba(220, 38, 38, 0.5);
        "></div>
        <div style="
          position: absolute; top: 8px; left: 50%;
          transform: translateX(-50%);
          width: 12px; height: 12px;
          background: white; border-radius: 50%; z-index: 2;
        "></div>
      </div>
    `,
    iconSize: [40, 50],
    iconAnchor: [20, 50],
  });
}

function MapController({ onReady }: { onReady: (map: L.Map) => void }) {
  const map = useMap();
  useEffect(() => {
    onReady(map);
  }, [map, onReady]);
  return null;
}

interface SampleResult {
  lat: number;
  lng: number;
  accuracy: number;
  stdDev: number;
  samplesCollected: number;
  samplesUsed: number;
  valid: boolean;
}

async function collectSamples(
  count: number,
  onProgress: (collected: number) => void
): Promise<SampleResult> {
  const samples: { lat: number; lng: number; accuracy: number }[] = [];

  return new Promise((resolve) => {
    let collected = 0;
    const timeoutId = setTimeout(
      () => finish(),
      count * SAMPLING_INTERVAL_MS + 5000
    );

    const interval = setInterval(() => {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          samples.push({
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            accuracy: pos.coords.accuracy,
          });
          collected++;
          onProgress(collected);
          if (collected >= count) {
            clearInterval(interval);
            clearTimeout(timeoutId);
            finish();
          }
        },
        () => {},
        { enableHighAccuracy: true, timeout: 2000, maximumAge: 0 }
      );
    }, SAMPLING_INTERVAL_MS);

    function finish() {
      clearInterval(interval);
      clearTimeout(timeoutId);

      if (samples.length === 0) {
        resolve({
          lat: 0,
          lng: 0,
          accuracy: 0,
          stdDev: 999,
          samplesCollected: 0,
          samplesUsed: 0,
          valid: false,
        });
        return;
      }

      const goodSamples = samples.filter((s) => s.accuracy <= MAX_ACCURACY);
      const samplesToUse = goodSamples.length >= 5 ? goodSamples : samples;

      const avgLat =
        samplesToUse.reduce((s, p) => s + p.lat, 0) / samplesToUse.length;
      const avgLng =
        samplesToUse.reduce((s, p) => s + p.lng, 0) / samplesToUse.length;
      const avgAcc =
        samplesToUse.reduce((s, p) => s + p.accuracy, 0) /
        samplesToUse.length;

      const distances = samplesToUse.map((p) =>
        haversineDistance(avgLat, avgLng, p.lat, p.lng)
      );
      const variance =
        distances.reduce((s, d) => s + d * d, 0) / distances.length;
      const stdDev = Math.sqrt(variance);

      resolve({
        lat: avgLat,
        lng: avgLng,
        accuracy: avgAcc,
        stdDev,
        samplesCollected: samples.length,
        samplesUsed: samplesToUse.length,
        valid: samplesToUse.length >= 5,
      });
    }
  });
}

export default function RouteRecorder() {
  const [points, setPoints] = useState<RecordedPoint[]>([]);
  const [loading, setLoading] = useState(true);
  const [capturing, setCapturing] = useState(false);
  const [capturingProgress, setCapturingProgress] = useState(0);
  const [lastStdDev, setLastStdDev] = useState<number | null>(null);
  const [gpsAccuracy, setGpsAccuracy] = useState<number | null>(null);
  const [liveCoords, setLiveCoords] = useState<{
    lat: number;
    lng: number;
  } | null>(null);

  const [manualPillar, setManualPillar] = useState<number>(DEFAULT_START_PILLAR);

  const [placingPin, setPlacingPin] = useState(false);
  const [pinCoords, setPinCoords] = useState<{
    lat: number;
    lng: number;
  } | null>(null);

  const [settings, setSettings] = useState<RecorderSettings>({
    startPillar: DEFAULT_START_PILLAR,
    endPillar: DEFAULT_END_PILLAR,
    maxDistance: DEFAULT_MAX_DISTANCE,
    samplesPerPoint: DEFAULT_SAMPLES,
    expectedGap: DEFAULT_EXPECTED_GAP,
    direction: "descending",
  });

  const [showSettings, setShowSettings] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showToolsMenu, setShowToolsMenu] = useState(false);

  const [editingPoint, setEditingPoint] = useState<RecordedPoint | null>(null);
  const [editNote, setEditNote] = useState("");

  const mapRef = useRef<L.Map | null>(null);
  const watchIdRef = useRef<number | null>(null);

  useEffect(() => {
    const load = async () => {
      try {
        const [allPoints, savedSettings] = await Promise.all([
          getAllPoints(),
          getRecorderSetting<RecorderSettings>(SETTINGS_KEY),
        ]);
        setPoints(allPoints);
        if (savedSettings) {
          setSettings(savedSettings);
          setManualPillar(savedSettings.startPillar);
        }
      } catch (err) {
        console.error("Load error:", err);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  useEffect(() => {
    if (!navigator.geolocation) return;
    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        setLiveCoords({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        });
        setGpsAccuracy(pos.coords.accuracy);
      },
      () => {},
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
    );
    return () => {
      if (watchIdRef.current !== null) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
    };
  }, []);

  const lastPoint = points.length > 0 ? points[0] : null;

  const liveDistance = useMemo(() => {
    if (!liveCoords || !lastPoint) return null;
    return haversineDistance(
      lastPoint.lat,
      lastPoint.lng,
      liveCoords.lat,
      liveCoords.lng
    );
  }, [liveCoords, lastPoint]);

  const gapDifference = useMemo(() => {
    if (liveDistance === null) return null;
    return liveDistance - settings.expectedGap;
  }, [liveDistance, settings.expectedGap]);

  const handleLocateMe = () => {
    if (!liveCoords) {
      toast.error("GPS غير جاهز");
      return;
    }
    if (mapRef.current) {
      mapRef.current.flyTo([liveCoords.lat, liveCoords.lng], 19, {
        duration: 1.2,
      });
    }
  };

  const startPinPlacement = () => {
    if (!liveCoords) {
      toast.error("GPS غير جاهز");
      return;
    }
    setPinCoords({ ...liveCoords });
    setPlacingPin(true);
    if (mapRef.current) {
      mapRef.current.flyTo([liveCoords.lat, liveCoords.lng], 20, {
        duration: 1.2,
      });
    }
  };

  const confirmPin = async () => {
    if (!pinCoords) return;
    const dist = lastPoint
      ? haversineDistance(
          lastPoint.lat,
          lastPoint.lng,
          pinCoords.lat,
          pinCoords.lng
        )
      : 0;

    if (lastPoint && dist < 5) {
      toast.error("قريب جداً من النقطة السابقة");
      return;
    }

    try {
      await addPoint({
        pillar: manualPillar,
        lat: pinCoords.lat,
        lng: pinCoords.lng,
        accuracy: 0,
        timestamp: Date.now(),
        distanceFromPrev: dist,
        note: "تثبيت يدوي",
      });
      const updated = await getAllPoints();
      setPoints(updated);
      setPlacingPin(false);
      setPinCoords(null);

      const nextPillar =
        settings.direction === "descending"
          ? manualPillar - 1
          : manualPillar + 1;
      setManualPillar(nextPillar);
      toast.success(`✓ عمود ${manualPillar} — تثبيت يدوي`);
    } catch (err) {
      console.error(err);
      toast.error("فشل الحفظ");
    }
  };

  const cancelPin = () => {
    setPlacingPin(false);
    setPinCoords(null);
  };

  const handleCapture = async () => {
    if (!liveCoords) {
      toast.error("GPS غير جاهز");
      return;
    }

    if (gpsAccuracy && gpsAccuracy > 30) {
      toast.error(`دقة GPS ضعيفة (${Math.round(gpsAccuracy)}م)`);
      return;
    }

    setCapturing(true);
    setCapturingProgress(0);
    toast.loading(`جمع ${settings.samplesPerPoint} قراءة...`, {
      id: "capture",
    });

    try {
      const result = await collectSamples(
        settings.samplesPerPoint,
        (collected) => setCapturingProgress(collected)
      );

      if (!result.valid) {
        toast.error("فشل جمع القراءات", { id: "capture" });
        setCapturing(false);
        return;
      }

      const dist = lastPoint
        ? haversineDistance(
            lastPoint.lat,
            lastPoint.lng,
            result.lat,
            result.lng
          )
        : 0;

      if (lastPoint && dist < 5) {
        toast.error("قريب جداً من النقطة السابقة", { id: "capture" });
        setCapturing(false);
        return;
      }

      await addPoint({
        pillar: manualPillar,
        lat: result.lat,
        lng: result.lng,
        accuracy: result.accuracy,
        timestamp: Date.now(),
        distanceFromPrev: dist,
      });

      const updated = await getAllPoints();
      setPoints(updated);
      setLastStdDev(result.stdDev);

      const nextPillar =
        settings.direction === "descending"
          ? manualPillar - 1
          : manualPillar + 1;
      setManualPillar(nextPillar);

      const usedInfo =
        result.samplesUsed < result.samplesCollected
          ? ` (${result.samplesUsed}/${result.samplesCollected} جيدة)`
          : "";

      toast.success(
        `✓ عمود ${manualPillar} — ${Math.round(dist)}م${usedInfo}`,
        { id: "capture" }
      );
    } catch (err) {
      console.error(err);
      toast.error("فشل الحفظ", { id: "capture" });
    } finally {
      setCapturing(false);
      setCapturingProgress(0);
    }
  };

  const handleDelete = async (id: number, pillar: number) => {
    if (!confirm(`حذف عمود ${pillar}؟`)) return;
    try {
      await deletePoint(id);
      const updated = await getAllPoints();
      setPoints(updated);
      toast.success("تم الحذف");
    } catch (err) {
      toast.error("فشل الحذف");
    }
  };

  const openEdit = (point: RecordedPoint) => {
    setEditingPoint(point);
    setEditNote(point.note || "");
  };

  const saveEdit = async () => {
    if (!editingPoint) return;
    try {
      const updated: RecordedPoint = {
        ...editingPoint,
        note: editNote.trim() || undefined,
      };
      await updatePoint(updated);
      const refreshed = await getAllPoints();
      setPoints(refreshed);
      setEditingPoint(null);
      setEditNote("");
      toast.success("تم التعديل");
    } catch (err) {
      console.error(err);
      toast.error("فشل التعديل");
    }
  };

  const handleClearAll = async () => {
    if (!confirm("مسح كل النقاط؟")) return;
    try {
      await clearAllPoints();
      setPoints([]);
      setManualPillar(settings.startPillar);
      toast.success("تم المسح");
    } catch (err) {
      toast.error("فشل المسح");
    }
  };

  const handleSaveSettings = async () => {
    try {
      await saveRecorderSetting(SETTINGS_KEY, settings);
      toast.success("تم حفظ الإعدادات");
      setShowSettings(false);
    } catch (err) {
      toast.error("فشل الحفظ");
    }
  };

  const handleExportGeoJSON = () => {
    if (points.length === 0) {
      toast.error("ما فيه نقاط");
      return;
    }
    const geojson = {
      type: "FeatureCollection",
      features: [
        {
          type: "Feature",
          properties: {
            name: "karbala-route",
            count: points.length,
            recordedAt: new Date().toISOString(),
          },
          geometry: {
            type: "LineString",
            coordinates: [...points]
              .sort((a, b) => a.pillar - b.pillar)
              .map((p) => [p.lng, p.lat]),
          },
        },
      ],
    };
    const blob = new Blob([JSON.stringify(geojson, null, 2)], {
      type: "application/geo+json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `karbala-route-${Date.now()}.geojson`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("تم تصدير GeoJSON");
  };

  const handleExportTS = () => {
    if (points.length === 0) {
      toast.error("ما فيه نقاط");
      return;
    }
    const sorted = [...points].sort((a, b) => a.pillar - b.pillar);

    const content = `// ═══════════════════════════════════════════════════════════
// 📍 بيانات مسار طريق ياحسين - كربلاء
// ═══════════════════════════════════════════════════════════
// تم التسجيل: ${new Date().toISOString()}
// عدد النقاط: ${sorted.length}
// نطاق الأعمدة: ${sorted[0].pillar} → ${sorted[sorted.length - 1].pillar}
// ═══════════════════════════════════════════════════════════

export const RECORDED_POINTS: { pillar: number; lat: number; lng: number }[] = [
${sorted
  .map(
    (p) =>
      `  { pillar: ${p.pillar}, lat: ${p.lat.toFixed(6)}, lng: ${p.lng.toFixed(6)} },`
  )
  .join("\n")}
];
`;
    const blob = new Blob([content], { type: "text/typescript" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `karbalaRouteData-new-${Date.now()}.ts`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("تم تصدير TS");
  };

  const routePositions: [number, number][] = useMemo(() => {
    return [...points]
      .sort((a, b) => a.pillar - b.pillar)
      .map((p) => [p.lat, p.lng]);
  }, [points]);

  const progressPercent =
    settings.samplesPerPoint > 0
      ? (capturingProgress / settings.samplesPerPoint) * 100
      : 0;

  // ═══════════════════════════════════════════
  // وضع Fullscreen
  // ═══════════════════════════════════════════
  if (isFullscreen && liveCoords) {
    return (
      <div
        style={{
          position: "fixed",
          inset: 0,
          zIndex: 9999,
          backgroundColor: C.bgCard,
        }}
      >
        <MapContainer
          center={[liveCoords.lat, liveCoords.lng]}
          zoom={19}
          maxZoom={22}
          style={{ height: "100%", width: "100%" }}
        >
          <MapController onReady={(map) => (mapRef.current = map)} />
          <TileLayer
            attribution="&copy; Google Maps"
            url="https://mt1.google.com/vt/lyrs=y&x={x}&y={y}&z={z}"
            maxZoom={22}
            maxNativeZoom={22}
          />

          {lastPoint && liveCoords && !placingPin && (
            <Polyline
              positions={[
                [lastPoint.lat, lastPoint.lng],
                [liveCoords.lat, liveCoords.lng],
              ]}
              pathOptions={{
                color: "#F59E0B",
                weight: 3,
                opacity: 0.7,
                dashArray: "8, 8",
              }}
            />
          )}

          {routePositions.length > 1 && (
            <Polyline
              positions={routePositions}
              pathOptions={{ color: "#00BFFF", weight: 4, opacity: 0.9 }}
            />
          )}

          {points.map((p) => (
            <Marker
              key={p.id}
              position={[p.lat, p.lng]}
              icon={L.divIcon({
                className: "recorded-point",
                html: `<div style="
                  width: 26px; height: 26px;
                  background: #C9A227;
                  border: 2px solid white;
                  border-radius: 50%;
                  display: flex; align-items: center; justify-content: center;
                  color: white; font-weight: 800; font-size: 9px;
                  box-shadow: 0 2px 6px rgba(0,0,0,0.4);
                  font-family: sans-serif;
                ">${p.pillar}</div>`,
                iconSize: [26, 26],
                iconAnchor: [13, 13],
              })}
            >
              <Tooltip permanent direction="top" offset={[0, -10]}>
                {p.pillar}
              </Tooltip>
            </Marker>
          ))}

          {liveCoords && !placingPin && (
            <Marker
              position={[liveCoords.lat, liveCoords.lng]}
              icon={getMyLocationIcon()}
            />
          )}

          {placingPin && pinCoords && (
            <Marker
              position={[pinCoords.lat, pinCoords.lng]}
              icon={getDraggablePinIcon()}
              draggable={true}
              eventHandlers={{
                dragend: (e) => {
                  const pos = e.target.getLatLng();
                  setPinCoords({ lat: pos.lat, lng: pos.lng });
                },
              }}
            />
          )}
        </MapContainer>

        <button
          onClick={() => setIsFullscreen(false)}
          style={{
            position: "absolute",
            top: "1rem",
            left: "1rem",
            zIndex: 1000,
            width: "44px",
            height: "44px",
            borderRadius: "10px",
            border: `2px solid ${C.gold}`,
            backgroundColor: C.bgCard,
            color: C.gold,
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            boxShadow: "0 4px 12px rgba(0,0,0,0.3)",
          }}
          title="رجوع"
        >
          <ArrowDown size={20} style={{ transform: "rotate(90deg)" }} />
        </button>

        <div
          style={{
            position: "absolute",
            top: "1rem",
            right: "1rem",
            zIndex: 1000,
          }}
        >
          <button
            onClick={() => setShowToolsMenu(!showToolsMenu)}
            style={{
              display: "flex",
              alignItems: "center",
              gap: "0.4rem",
              padding: "0.6rem 1rem",
              borderRadius: "10px",
              border: `2px solid ${C.gold}`,
              backgroundColor: C.bgCard,
              color: C.gold,
              cursor: "pointer",
              fontWeight: "800",
              fontSize: "0.85rem",
              boxShadow: "0 4px 12px rgba(0,0,0,0.3)",
              fontFamily: "'IBM Plex Sans Arabic', sans-serif",
            }}
          >
            <Menu size={18} />
            الأدوات
            <ChevronDown size={16} />
          </button>

          {showToolsMenu && (
            <div
              style={{
                position: "absolute",
                top: "calc(100% + 0.5rem)",
                right: 0,
                backgroundColor: C.bgCard,
                border: `2px solid ${C.border}`,
                borderRadius: "12px",
                padding: "0.5rem",
                minWidth: "220px",
                boxShadow: "0 8px 24px rgba(0,0,0,0.5)",
                display: "flex",
                flexDirection: "column",
                gap: "0.3rem",
              }}
            >
              <ToolButton
                icon={<LocateFixed size={16} />}
                label="موقعي"
                color={C.info}
                onClick={() => {
                  handleLocateMe();
                  setShowToolsMenu(false);
                }}
              />
              <ToolButton
                icon={<Move size={16} />}
                label="دبوس يدوي"
                color={C.danger}
                onClick={() => {
                  startPinPlacement();
                  setShowToolsMenu(false);
                }}
              />
              <ToolButton
                icon={<SettingsIcon size={16} />}
                label="الإعدادات"
                color={C.info}
                onClick={() => {
                  setShowSettings(true);
                  setShowToolsMenu(false);
                }}
              />
              <ToolButton
                icon={<FileCode size={16} />}
                label="تصدير TypeScript"
                color={C.success}
                onClick={() => {
                  handleExportTS();
                  setShowToolsMenu(false);
                }}
              />
              <ToolButton
                icon={<RotateCcw size={16} />}
                label="مسح الكل"
                color={C.danger}
                onClick={() => {
                  handleClearAll();
                  setShowToolsMenu(false);
                }}
              />
            </div>
          )}
        </div>

        {!placingPin && (
          <button
            onClick={handleCapture}
            disabled={capturing}
            style={{
              position: "absolute",
              bottom: "1.5rem",
              left: "50%",
              transform: "translateX(-50%)",
              zIndex: 1000,
              padding: "1rem 2rem",
              borderRadius: "999px",
              border: "none",
              background: `linear-gradient(135deg, ${C.goldLight} 0%, ${C.gold} 100%)`,
              color: "#0A1420",
              fontWeight: "800",
              fontSize: "1rem",
              cursor: capturing ? "not-allowed" : "pointer",
              opacity: capturing ? 0.6 : 1,
              boxShadow: "0 6px 20px rgba(201, 162, 39, 0.5)",
              display: "flex",
              alignItems: "center",
              gap: "0.5rem",
              fontFamily: "'IBM Plex Sans Arabic', sans-serif",
            }}
          >
            <Crosshair size={22} />
            {capturing
              ? `${capturingProgress}/${settings.samplesPerPoint}`
              : `التقط ${manualPillar}`}
          </button>
        )}

        <div
          style={{
            position: "absolute",
            bottom: "1.5rem",
            left: "1rem",
            zIndex: 1000,
            backgroundColor: C.bgCard,
            border: `2px solid ${C.border}`,
            borderRadius: "10px",
            padding: "0.5rem 0.75rem",
            boxShadow: "0 4px 12px rgba(0,0,0,0.3)",
            display: "flex",
            gap: "1rem",
            alignItems: "center",
            fontSize: "0.72rem",
            fontWeight: "800",
            fontFamily: "'IBM Plex Sans Arabic', sans-serif",
          }}
        >
          <span style={{ color: C.gold }} dir="ltr">
            #{points.length}
          </span>
          <span
            style={{
              color:
                gpsAccuracy && gpsAccuracy < 5 ? C.success : C.warning,
            }}
            dir="ltr"
          >
            📍 {gpsAccuracy ? `${Math.round(gpsAccuracy)}م` : "—"}
          </span>
          <span style={{ color: C.info }} dir="ltr">
            📏 {liveDistance !== null ? `${Math.round(liveDistance)}م` : "—"}
          </span>
        </div>

        {placingPin && (
          <div
            style={{
              position: "absolute",
              bottom: "1.5rem",
              left: "50%",
              transform: "translateX(-50%)",
              zIndex: 1000,
              display: "flex",
              gap: "0.5rem",
            }}
          >
            <button
              onClick={confirmPin}
              style={{
                padding: "0.9rem 2rem",
                borderRadius: "999px",
                border: "none",
                backgroundColor: C.success,
                color: "white",
                fontWeight: "800",
                fontSize: "1rem",
                cursor: "pointer",
                boxShadow: "0 4px 12px rgba(16, 185, 129, 0.5)",
                display: "flex",
                alignItems: "center",
                gap: "0.5rem",
                fontFamily: "'IBM Plex Sans Arabic', sans-serif",
              }}
            >
              <CheckCircle2 size={20} />
              تأكيد {manualPillar}
            </button>
            <button
              onClick={cancelPin}
              style={{
                padding: "0.9rem 1.5rem",
                borderRadius: "999px",
                border: `2px solid ${C.danger}`,
                backgroundColor: C.bgCard,
                color: C.danger,
                fontWeight: "800",
                fontSize: "0.9rem",
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                gap: "0.3rem",
                fontFamily: "'IBM Plex Sans Arabic', sans-serif",
              }}
            >
              <X size={18} />
              إلغاء
            </button>
          </div>
        )}

        {capturing && (
          <div
            style={{
              position: "absolute",
              top: "50%",
              left: "50%",
              transform: "translate(-50%, -50%)",
              zIndex: 1000,
              backgroundColor: C.bgCard,
              border: `2px solid ${C.gold}`,
              borderRadius: "12px",
              padding: "1rem 1.5rem",
              boxShadow: "0 8px 24px rgba(0,0,0,0.5)",
              minWidth: "280px",
              textAlign: "center",
            }}
          >
            <p
              style={{
                color: C.gold,
                fontWeight: "800",
                margin: "0 0 0.5rem 0",
                fontSize: "0.9rem",
              }}
            >
              جارٍ جمع القراءات
            </p>
            <div
              style={{
                height: "10px",
                backgroundColor: C.bgInput,
                borderRadius: "999px",
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  width: `${progressPercent}%`,
                  height: "100%",
                  background: `linear-gradient(90deg, ${C.goldLight}, ${C.gold})`,
                  transition: "width 0.1s linear",
                }}
              />
            </div>
            <p
              style={{
                color: C.textPrimary,
                fontWeight: "800",
                margin: "0.5rem 0 0 0",
                fontSize: "1.1rem",
                fontFamily: "monospace",
                direction: "ltr",
              }}
            >
              {capturingProgress} / {settings.samplesPerPoint}
            </p>
          </div>
        )}
      </div>
    );
  }

  // ═══════════════════════════════════════════
  // الواجهة العادية
  // ═══════════════════════════════════════════
  return (
    <AdminLayout showBack>
      <div style={{ marginBottom: "1rem" }}>
        <h1
          style={{
            fontSize: "1.2rem",
            fontWeight: "800",
            color: C.textPrimary,
            margin: 0,
            marginBottom: "0.35rem",
            display: "flex",
            alignItems: "center",
            gap: "0.6rem",
          }}
        >
          <Crosshair size={26} style={{ color: C.gold }} />
          مسجّل المسار
        </h1>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))",
          gap: "0.5rem",
          marginBottom: "1rem",
        }}
      >
        <StatCard
          icon={<MapPin size={16} />}
          label="المسجّل"
          value={points.length}
          color={C.success}
        />
        <StatCard
          icon={<Navigation size={16} />}
          label="دقة GPS"
          value={gpsAccuracy ? Math.round(gpsAccuracy) : "—"}
          color={
            !gpsAccuracy
              ? C.textMuted
              : gpsAccuracy < 5
              ? C.success
              : gpsAccuracy < 15
              ? C.warning
              : C.danger
          }
          suffix={gpsAccuracy ? "م" : ""}
        />
        <StatCard
          icon={<Ruler size={16} />}
          label="من السابق"
          value={liveDistance !== null ? Math.round(liveDistance) : "—"}
          color={
            liveDistance === null
              ? C.textMuted
              : Math.abs(liveDistance - settings.expectedGap) < 5
              ? C.success
              : Math.abs(liveDistance - settings.expectedGap) < 15
              ? C.warning
              : C.danger
          }
          suffix={liveDistance !== null ? "م" : ""}
        />
        <StatCard
          icon={<Zap size={16} />}
          label="الفرق"
          value={
            gapDifference !== null
              ? (gapDifference >= 0 ? "+" : "") + Math.round(gapDifference)
              : "—"
          }
          color={
            gapDifference === null
              ? C.textMuted
              : Math.abs(gapDifference) < 5
              ? C.success
              : Math.abs(gapDifference) < 15
              ? C.warning
              : C.danger
          }
          suffix={gapDifference !== null ? "م" : ""}
        />
      </div>

      <div
        style={{
          backgroundColor: C.bgCard,
          border: `2px solid ${C.gold}`,
          borderRadius: "12px",
          padding: "0.85rem",
          marginBottom: "1rem",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "0.5rem",
            flexWrap: "wrap",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
            <span
              style={{
                fontSize: "0.78rem",
                fontWeight: "800",
                color: C.textSecondary,
              }}
            >
              العمود:
            </span>
            <input
              type="number"
              value={manualPillar}
              onChange={(e) => setManualPillar(Number(e.target.value))}
              style={{
                width: "90px",
                backgroundColor: C.bgInput,
                border: `2px solid ${C.gold}`,
                borderRadius: "8px",
                padding: "0.4rem",
                color: C.gold,
                fontSize: "1.1rem",
                fontWeight: "800",
                textAlign: "center",
                outline: "none",
                fontFamily: "'IBM Plex Sans Arabic', sans-serif",
              }}
              dir="ltr"
            />
          </div>
          <div style={{ display: "flex", gap: "0.4rem" }}>
            {[-5, -1, +1, +5].map((n) => (
              <button
                key={n}
                onClick={() => setManualPillar(manualPillar + n)}
                style={{
                  width: "44px",
                  height: "40px",
                  borderRadius: "8px",
                  border: `2px solid ${C.border}`,
                  backgroundColor: C.bgInput,
                  color: n > 0 ? C.success : C.danger,
                  fontWeight: "800",
                  fontSize: "0.75rem",
                  cursor: "pointer",
                  fontFamily: "'IBM Plex Sans Arabic', sans-serif",
                }}
              >
                {n > 0 ? `+${n}` : n}
              </button>
            ))}
          </div>
        </div>
      </div>

      {capturing && (
        <div
          style={{
            backgroundColor: C.bgCard,
            border: `2px solid ${C.gold}`,
            borderRadius: "12px",
            padding: "1rem",
            marginBottom: "1rem",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              marginBottom: "0.5rem",
            }}
          >
            <span
              style={{
                fontSize: "0.85rem",
                fontWeight: "800",
                color: C.gold,
              }}
            >
              جارٍ جمع القراءات...
            </span>
            <span
              style={{
                fontSize: "0.85rem",
                fontWeight: "800",
                color: C.textPrimary,
                fontFamily: "monospace",
                direction: "ltr",
              }}
            >
              {capturingProgress} / {settings.samplesPerPoint}
            </span>
          </div>
          <div
            style={{
              height: "10px",
              backgroundColor: C.bgInput,
              borderRadius: "999px",
              overflow: "hidden",
            }}
          >
            <div
              style={{
                width: `${progressPercent}%`,
                height: "100%",
                background: `linear-gradient(90deg, ${C.goldLight}, ${C.gold})`,
                transition: "width 0.1s linear",
              }}
            />
          </div>
        </div>
      )}

      {placingPin && (
        <div
          style={{
            backgroundColor: "rgba(220, 38, 38, 0.1)",
            border: `2px solid ${C.danger}`,
            borderRadius: "12px",
            padding: "0.85rem",
            marginBottom: "1rem",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "0.5rem",
            flexWrap: "wrap",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
            <Move size={20} style={{ color: C.danger }} />
            <span
              style={{
                fontSize: "0.85rem",
                fontWeight: "800",
                color: C.danger,
              }}
            >
              اسحب الدبوس لموقع العمود {manualPillar}
            </span>
          </div>
          <div style={{ display: "flex", gap: "0.4rem" }}>
            <button
              onClick={confirmPin}
              style={{
                padding: "0.6rem 1rem",
                borderRadius: "10px",
                border: "none",
                backgroundColor: C.success,
                color: "white",
                fontWeight: "800",
                fontSize: "0.8rem",
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                gap: "0.3rem",
                fontFamily: "'IBM Plex Sans Arabic', sans-serif",
              }}
            >
              <CheckCircle2 size={16} />
              تأكيد
            </button>
            <button
              onClick={cancelPin}
              style={{
                padding: "0.6rem 1rem",
                borderRadius: "10px",
                border: `2px solid ${C.danger}`,
                backgroundColor: "transparent",
                color: C.danger,
                fontWeight: "800",
                fontSize: "0.8rem",
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                gap: "0.3rem",
                fontFamily: "'IBM Plex Sans Arabic', sans-serif",
              }}
            >
              <X size={16} />
              إلغاء
            </button>
          </div>
        </div>
      )}

      <div
        style={{
          display: "flex",
          gap: "0.5rem",
          marginBottom: "1rem",
          flexWrap: "wrap",
        }}
      >
        <button
          onClick={handleCapture}
          disabled={capturing || !liveCoords || placingPin}
          style={{
            flex: 2,
            minWidth: "180px",
            padding: "1rem",
            borderRadius: "12px",
            border: "none",
            background: `linear-gradient(135deg, ${C.goldLight} 0%, ${C.gold} 100%)`,
            color: "#0A1420",
            fontWeight: "800",
            fontSize: "1rem",
            cursor:
              capturing || !liveCoords || placingPin
                ? "not-allowed"
                : "pointer",
            opacity: capturing || !liveCoords || placingPin ? 0.6 : 1,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: "0.5rem",
            boxShadow: "0 4px 16px rgba(201, 162, 39, 0.4)",
            fontFamily: "'IBM Plex Sans Arabic', sans-serif",
          }}
        >
          <Crosshair size={20} />
          {capturing
            ? `جمع ${capturingProgress}/${settings.samplesPerPoint}...`
            : `التقط ${manualPillar}`}
        </button>

        <button
          onClick={startPinPlacement}
          disabled={placingPin || !liveCoords}
          style={iconBtnStyle(C.danger)}
        >
          <Move size={18} />
          دبوس
        </button>

        <button
          onClick={handleLocateMe}
          disabled={!liveCoords}
          style={iconBtnStyle(C.info)}
        >
          <LocateFixed size={18} />
          موقعي
        </button>

        <button
          onClick={() => setIsFullscreen(true)}
          disabled={!liveCoords}
          style={iconBtnStyle(C.gold)}
        >
          <ArrowUp size={18} />
          تكبير
        </button>

        <button
          onClick={() => setShowSettings(!showSettings)}
          style={iconBtnStyle(C.info)}
        >
          <SettingsIcon size={18} />
          إعدادات
        </button>
      </div>

      {showSettings && (
        <div
          style={{
            backgroundColor: C.bgCard,
            border: `2px solid ${C.info}`,
            borderRadius: "12px",
            padding: "1rem",
            marginBottom: "1rem",
          }}
        >
          <h3
            style={{
              fontSize: "0.9rem",
              fontWeight: "800",
              color: C.textPrimary,
              margin: 0,
              marginBottom: "0.85rem",
            }}
          >
            إعدادات
          </h3>

          <div style={{ marginBottom: "0.85rem" }}>
            <label
              style={{
                display: "block",
                fontSize: "0.72rem",
                fontWeight: "700",
                color: C.textSecondary,
                marginBottom: "0.4rem",
              }}
            >
              الاتجاه
            </label>
            <div style={{ display: "flex", gap: "0.5rem" }}>
              <button
                onClick={() =>
                  setSettings({ ...settings, direction: "descending" })
                }
                style={dirBtnStyle(settings.direction === "descending", C.gold)}
              >
                <ArrowDown size={14} />
                تنازلي
              </button>
              <button
                onClick={() =>
                  setSettings({ ...settings, direction: "ascending" })
                }
                style={dirBtnStyle(settings.direction === "ascending", C.gold)}
              >
                <ArrowUp size={14} />
                تصاعدي
              </button>
            </div>
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1fr 1fr",
              gap: "0.65rem",
              marginBottom: "0.85rem",
            }}
          >
            <Field label="عمود البداية">
              <input
                type="number"
                value={settings.startPillar}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    startPillar: Number(e.target.value),
                  })
                }
                style={inputStyle}
                dir="ltr"
              />
            </Field>
            <Field label="عمود النهاية">
              <input
                type="number"
                value={settings.endPillar}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    endPillar: Number(e.target.value),
                  })
                }
                style={inputStyle}
                dir="ltr"
              />
            </Field>
            <Field label="المسافة (م)">
              <input
                type="number"
                value={settings.expectedGap}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    expectedGap: Number(e.target.value),
                  })
                }
                style={inputStyle}
                dir="ltr"
              />
            </Field>
            <Field label="القراءات">
              <input
                type="number"
                min={1}
                max={200}
                value={settings.samplesPerPoint}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    samplesPerPoint: Math.max(
                      1,
                      Math.min(200, Number(e.target.value))
                    ),
                  })
                }
                style={inputStyle}
                dir="ltr"
              />
            </Field>
          </div>

          <button
            onClick={handleSaveSettings}
            style={{
              padding: "0.6rem 1.5rem",
              borderRadius: "8px",
              border: "none",
              background: C.info,
              color: "white",
              fontWeight: "800",
              fontSize: "0.8rem",
              cursor: "pointer",
              fontFamily: "'IBM Plex Sans Arabic', sans-serif",
            }}
          >
            <Save size={14} style={{ marginLeft: "0.4rem" }} />
            حفظ
          </button>
        </div>
      )}

      {liveCoords ? (
        <div
          style={{
            backgroundColor: C.bgCard,
            border: `2px solid ${placingPin ? C.danger : C.border}`,
            borderRadius: "12px",
            overflow: "hidden",
            height: "400px",
            marginBottom: "1rem",
            position: "relative",
          }}
        >
          <MapContainer
            center={[liveCoords.lat, liveCoords.lng]}
            zoom={18}
            maxZoom={22}
            style={{ height: "100%", width: "100%" }}
          >
            <MapController onReady={(map) => (mapRef.current = map)} />
            <TileLayer
              attribution="&copy; Google Maps"
              url="https://mt1.google.com/vt/lyrs=y&x={x}&y={y}&z={z}"
              maxZoom={22}
              maxNativeZoom={22}
            />

            {lastPoint && liveCoords && !placingPin && (
              <Polyline
                positions={[
                  [lastPoint.lat, lastPoint.lng],
                  [liveCoords.lat, liveCoords.lng],
                ]}
                pathOptions={{
                  color: "#F59E0B",
                  weight: 3,
                  opacity: 0.7,
                  dashArray: "8, 8",
                }}
              />
            )}

            {routePositions.length > 1 && (
              <Polyline
                positions={routePositions}
                pathOptions={{ color: "#00BFFF", weight: 4, opacity: 0.9 }}
              />
            )}

            {points.map((p) => (
              <Marker
                key={p.id}
                position={[p.lat, p.lng]}
                icon={L.divIcon({
                  className: "recorded-point",
                  html: `<div style="
                    width: 26px; height: 26px;
                    background: #C9A227;
                    border: 2px solid white;
                    border-radius: 50%;
                    display: flex; align-items: center; justify-content: center;
                    color: white; font-weight: 800; font-size: 9px;
                    box-shadow: 0 2px 6px rgba(0,0,0,0.4);
                    font-family: sans-serif;
                  ">${p.pillar}</div>`,
                  iconSize: [26, 26],
                  iconAnchor: [13, 13],
                })}
              >
                <Tooltip permanent direction="top" offset={[0, -10]}>
                  {p.pillar}
                </Tooltip>
              </Marker>
            ))}

            {liveCoords && !placingPin && (
              <Marker
                position={[liveCoords.lat, liveCoords.lng]}
                icon={getMyLocationIcon()}
              />
            )}

            {placingPin && pinCoords && (
              <Marker
                position={[pinCoords.lat, pinCoords.lng]}
                icon={getDraggablePinIcon()}
                draggable={true}
                eventHandlers={{
                  dragend: (e) => {
                    const pos = e.target.getLatLng();
                    setPinCoords({ lat: pos.lat, lng: pos.lng });
                  },
                }}
              />
            )}
          </MapContainer>
        </div>
      ) : null}

      {!loading && points.length > 0 && (
        <div
          style={{
            backgroundColor: C.bgCard,
            border: `2px solid ${C.border}`,
            borderRadius: "12px",
            padding: "1rem",
            marginBottom: "1rem",
          }}
        >
          <h3
            style={{
              fontSize: "0.95rem",
              fontWeight: "800",
              color: C.textPrimary,
              margin: 0,
              marginBottom: "0.85rem",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              flexWrap: "wrap",
              gap: "0.5rem",
            }}
          >
            <span>النقاط المسجّلة ({points.length})</span>
            <div style={{ display: "flex", gap: "0.4rem" }}>
              <button
                onClick={handleExportGeoJSON}
                style={iconBtnStyle(C.info)}
              >
                <FileJson size={14} />
                GeoJSON
              </button>
              <button onClick={handleExportTS} style={iconBtnStyle(C.success)}>
                <FileCode size={14} />
                TypeScript
              </button>
            </div>
          </h3>

          <div style={{ maxHeight: "400px", overflowY: "auto" }}>
            <table
              style={{
                width: "100%",
                borderCollapse: "collapse",
                fontSize: "0.72rem",
              }}
            >
              <thead>
                <tr
                  style={{
                    borderBottom: `2px solid ${C.border}`,
                    color: C.textMuted,
                  }}
                >
                  <th style={cellStyle}>العمود</th>
                  <th style={cellStyle}>Lat</th>
                  <th style={cellStyle}>Lng</th>
                  <th style={cellStyle}>دقة</th>
                  <th style={cellStyle}>المسافة</th>
                  <th style={cellStyle}>ملاحظة</th>
                  <th style={cellStyle}>تعديل</th>
                  <th style={cellStyle}>حذف</th>
                </tr>
              </thead>
              <tbody>
                {points.map((p) => (
                  <tr
                    key={p.id}
                    style={{ borderBottom: `1px solid ${C.borderLight}` }}
                  >
                    <td
                      style={{
                        ...cellStyle,
                        color: C.gold,
                        fontWeight: "800",
                      }}
                    >
                      {p.pillar}
                    </td>
                    <td style={{ ...cellStyle, direction: "ltr" }}>
                      {p.lat.toFixed(6)}
                    </td>
                    <td style={{ ...cellStyle, direction: "ltr" }}>
                      {p.lng.toFixed(6)}
                    </td>
                    <td
                      style={{
                        ...cellStyle,
                        color:
                          p.accuracy < 3
                            ? C.success
                            : p.accuracy < 10
                            ? C.warning
                            : C.danger,
                      }}
                    >
                      {p.accuracy === 0
                        ? "يدوي"
                        : `${Math.round(p.accuracy)}م`}
                    </td>
                    <td style={{ ...cellStyle, color: C.textSecondary }}>
                      {Math.round(p.distanceFromPrev)}م
                    </td>
                    <td
                      style={{
                        ...cellStyle,
                        color: C.textSecondary,
                        fontSize: "0.65rem",
                        maxWidth: "100px",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {p.note || "—"}
                    </td>
                    <td style={cellStyle}>
                      <button
                        onClick={() => openEdit(p)}
                        style={{
                          background: "transparent",
                          border: "none",
                          color: C.info,
                          cursor: "pointer",
                          padding: 0,
                        }}
                      >
                        <Edit3 size={14} />
                      </button>
                    </td>
                    <td style={cellStyle}>
                      <button
                        onClick={() => handleDelete(p.id, p.pillar)}
                        style={{
                          background: "transparent",
                          border: "none",
                          color: C.danger,
                          cursor: "pointer",
                          padding: 0,
                        }}
                      >
                        <Trash2 size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {editingPoint && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            backgroundColor: "rgba(0,0,0,0.85)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "1rem",
            zIndex: 99999,
            direction: "rtl",
          }}
          onClick={() => setEditingPoint(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              backgroundColor: C.bgCard,
              border: `2px solid ${C.info}`,
              borderRadius: "16px",
              padding: "1.5rem",
              width: "100%",
              maxWidth: "420px",
              position: "relative",
              zIndex: 100000,
              boxShadow: "0 20px 60px rgba(0,0,0,0.8)",
            }}
          >
            <h3
              style={{
                fontSize: "1rem",
                fontWeight: "800",
                color: C.textPrimary,
                margin: 0,
                marginBottom: "1rem",
                display: "flex",
                alignItems: "center",
                gap: "0.5rem",
              }}
            >
              <Edit3 size={20} style={{ color: C.info }} />
              تعديل عمود {editingPoint.pillar}
            </h3>

            <div style={{ marginBottom: "1rem" }}>
              <label
                style={{
                  display: "block",
                  fontSize: "0.8rem",
                  fontWeight: "700",
                  color: C.textSecondary,
                  marginBottom: "0.4rem",
                }}
              >
                ملاحظة (اختياري)
              </label>
              <textarea
                value={editNote}
                onChange={(e) => setEditNote(e.target.value)}
                rows={3}
                placeholder="مثال: قرب مسجد، بجانب عمارة..."
                style={{
                  width: "100%",
                  backgroundColor: "var(--bg-input)",
                  border: `2px solid ${C.border}`,
                  borderRadius: "10px",
                  padding: "0.75rem",
                  color: "var(--text-primary)",
                  fontSize: "0.9rem",
                  fontWeight: "600",
                  outline: "none",
                  boxSizing: "border-box",
                  resize: "vertical",
                  fontFamily: "'IBM Plex Sans Arabic', sans-serif",
                }}
              />
            </div>

            <div style={{ display: "flex", gap: "0.5rem" }}>
              <button
                onClick={() => setEditingPoint(null)}
                style={{
                  flex: 1,
                  padding: "0.7rem",
                  borderRadius: "10px",
                  border: `2px solid ${C.border}`,
                  backgroundColor: C.bgSecondary,
                  color: C.textSecondary,
                  fontWeight: "800",
                  fontSize: "0.85rem",
                  cursor: "pointer",
                  fontFamily: "'IBM Plex Sans Arabic', sans-serif",
                }}
              >
                إلغاء
              </button>
              <button
                onClick={saveEdit}
                style={{
                  flex: 2,
                  padding: "0.7rem",
                  borderRadius: "10px",
                  border: "none",
                  background: C.info,
                  color: "white",
                  fontWeight: "800",
                  fontSize: "0.85rem",
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "0.4rem",
                  fontFamily: "'IBM Plex Sans Arabic', sans-serif",
                }}
              >
                <Save size={16} />
                حفظ
              </button>
            </div>
          </div>
        </div>
      )}

      {loading && (
        <div
          style={{
            textAlign: "center",
            padding: "2rem",
            color: C.textMuted,
          }}
        >
          جارٍ التحميل...
        </div>
      )}
    </AdminLayout>
  );
}

function ToolButton({
  icon,
  label,
  color,
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  color: string;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      style={{
        display: "flex",
        alignItems: "center",
        gap: "0.6rem",
        padding: "0.6rem 0.75rem",
        borderRadius: "8px",
        border: "none",
        backgroundColor: "transparent",
        color: color,
        fontWeight: "700",
        fontSize: "0.82rem",
        cursor: "pointer",
        textAlign: "right",
        fontFamily: "'IBM Plex Sans Arabic', sans-serif",
      }}
      onMouseEnter={(e) =>
        (e.currentTarget.style.backgroundColor = `${color}15`)
      }
      onMouseLeave={(e) =>
        (e.currentTarget.style.backgroundColor = "transparent")
      }
    >
      {icon}
      {label}
    </button>
  );
}

function StatCard({
  icon,
  label,
  value,
  color,
  suffix = "",
}: {
  icon: React.ReactNode;
  label: string;
  value: number | string;
  color: string;
  suffix?: string;
}) {
  return (
    <div
      style={{
        backgroundColor: C.bgCard,
        border: `2px solid ${C.border}`,
        borderRadius: "10px",
        padding: "0.55rem 0.7rem",
        display: "flex",
        alignItems: "center",
        gap: "0.45rem",
      }}
    >
      <div
        style={{
          width: "30px",
          height: "30px",
          borderRadius: "8px",
          backgroundColor: `${color}20`,
          border: `1px solid ${color}40`,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          color: color,
          flexShrink: 0,
        }}
      >
        {icon}
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <p
          style={{
            fontSize: "0.58rem",
            color: C.textMuted,
            margin: 0,
            fontWeight: "700",
          }}
        >
          {label}
        </p>
        <p
          style={{
            fontSize: "0.95rem",
            fontWeight: "800",
            color: color,
            margin: 0,
            lineHeight: "1.1",
          }}
          dir="ltr"
        >
          {value}
          {suffix}
        </p>
      </div>
    </div>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label
        style={{
          display: "block",
          fontSize: "0.72rem",
          fontWeight: "700",
          color: C.textSecondary,
          marginBottom: "0.3rem",
        }}
      >
        {label}
      </label>
      {children}
    </div>
  );
}

const inputStyle: React.CSSProperties = {
  width: "100%",
  backgroundColor: "var(--bg-input)",
  border: "2px solid var(--border)",
  borderRadius: "8px",
  padding: "0.55rem",
  color: "var(--text-primary)",
  fontSize: "0.85rem",
  fontWeight: "700",
  outline: "none",
  boxSizing: "border-box",
  fontFamily: "'IBM Plex Sans Arabic', sans-serif",
  textAlign: "center",
};

const cellStyle: React.CSSProperties = {
  padding: "0.5rem 0.35rem",
  textAlign: "center",
  fontWeight: "700",
};

const iconBtnStyle = (color: string): React.CSSProperties => ({
  display: "flex",
  alignItems: "center",
  gap: "0.4rem",
  padding: "0.6rem 0.9rem",
  borderRadius: "10px",
  border: `2px solid ${color}`,
  backgroundColor: `${color}15`,
  color: color,
  fontWeight: "800",
  fontSize: "0.78rem",
  cursor: "pointer",
  fontFamily: "'IBM Plex Sans Arabic', sans-serif",
});

const dirBtnStyle = (active: boolean, color: string): React.CSSProperties => ({
  flex: 1,
  padding: "0.6rem",
  borderRadius: "8px",
  border: active ? `2px solid ${color}` : `2px solid ${C.border}`,
  backgroundColor: active ? `${color}20` : "transparent",
  color: active ? color : C.textSecondary,
  fontWeight: "800",
  fontSize: "0.75rem",
  cursor: "pointer",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  gap: "0.3rem",
  fontFamily: "'IBM Plex Sans Arabic', sans-serif",
});