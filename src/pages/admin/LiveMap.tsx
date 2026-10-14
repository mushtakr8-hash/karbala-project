import { useState, useEffect, useMemo, useRef } from "react";
import { useNavigate } from "react-router-dom";
import AdminLayout from "../../components/admin/AdminLayout";
import {
  subscribeToUsers,
  subscribeToCases,
  updateCase,
} from "../../services/firestore";
import { saveCaseLocal } from "../../offline/db";
import type { User, Case } from "../../types";
import {
  STATIONS,
  ROUTE_COORDINATES,
  calculateAllPillars,
} from "../../data/karbalaRouteData";
import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
  Polyline,
  CircleMarker,
  Tooltip,
  useMap,
} from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import toast from "react-hot-toast";
import {
  Map as MapIcon,
  Users,
  MapPin,
  AlertCircle,
  CheckCircle2,
  Navigation,
  Layers,
  RefreshCw,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Minimize2,
  Trash2,
  Eye,
  Satellite,
  Mountain,
  Map as MapPlan,
  LocateFixed,
} from "lucide-react";

const ROUTE_COLOR = "#00BFFF";
const ROUTE_SHADOW = "rgba(0, 191, 255, 0.3)";

const ONLINE_TIMEOUT_MS = 2 * 60 * 1000;

// ═══════════════════════════════════════════
// 🗺️ طبقات الخريطة
// ═══════════════════════════════════════════

type MapLayerType = "satellite" | "streets" | "terrain" | "hybrid";

const MAP_LAYERS: Record<
  MapLayerType,
  { name: string; url: string; attribution: string; icon: React.ReactNode }
> = {
  hybrid: {
    name: "قمر + طرق",
    url: "https://mt1.google.com/vt/lyrs=y&x={x}&y={y}&z={z}",
    attribution: "&copy; Google Maps",
    icon: <Layers size={16} />,
  },
  satellite: {
    name: "قمر صناعي",
    url: "https://mt1.google.com/vt/lyrs=s&x={x}&y={y}&z={z}",
    attribution: "&copy; Google Maps",
    icon: <Satellite size={16} />,
  },
  streets: {
    name: "تخطيط",
    url: "https://mt1.google.com/vt/lyrs=m&x={x}&y={y}&z={z}",
    attribution: "&copy; Google Maps",
    icon: <MapPlan size={16} />,
  },
  terrain: {
    name: "تضاريس",
    url: "https://mt1.google.com/vt/lyrs=p&x={x}&y={y}&z={z}",
    attribution: "&copy; Google Maps",
    icon: <Mountain size={16} />,
  },
};

// ═══════════════════════════════════════════
// 🎯 أيقونة موقع المستخدم
// ═══════════════════════════════════════════

function getUserLocationIcon(): L.DivIcon {
  return L.divIcon({
    className: "user-location-marker",
    html: `
      <div style="position: relative; width: 40px; height: 40px;">
        <div style="
          position: absolute;
          inset: 0;
          border-radius: 50%;
          background: rgba(59, 130, 246, 0.3);
          animation: pulse 1.5s ease-out infinite;
        "></div>
        <div style="
          position: absolute;
          top: 50%;
          left: 50%;
          transform: translate(-50%, -50%);
          width: 18px;
          height: 18px;
          background: #3B82F6;
          border: 3px solid white;
          border-radius: 50%;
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
    popupAnchor: [0, -20],
  });
}

function isAgentOnline(user: User): boolean {
  if (user.status !== "online") return false;
  if (!user.lastSeenAt) return false;
  return Date.now() - user.lastSeenAt < ONLINE_TIMEOUT_MS;
}

function getAgentIcon(user: User, isOnline: boolean): L.DivIcon {
  const color = "#F59E0B";
  const border = "#B45309";

  return L.divIcon({
    className: "custom-agent-marker",
    html: `
      <div style="
        width: 34px;
        height: 34px;
        background: ${color};
        border: 3px solid ${border};
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        box-shadow: 0 2px 8px rgba(0,0,0,0.4), 0 0 15px ${color}80;
        position: relative;
      ">
        <div style="
          width: 10px;
          height: 10px;
          background: white;
          border-radius: 50%;
        "></div>
        <div style="
          position: absolute;
          top: -3px;
          right: -3px;
          width: 12px;
          height: 12px;
          background: #10B981;
          border: 2px solid white;
          border-radius: 50%;
          box-shadow: 0 0 6px #10B981;
        "></div>
      </div>
    `,
    iconSize: [34, 34],
    iconAnchor: [17, 17],
    popupAnchor: [0, -17],
  });
}

function getStationIcon(station: (typeof STATIONS)[0]): L.DivIcon {
  const isCentral = station.type === "central";

  return L.divIcon({
    className: "custom-station-marker",
    html: `
      <div style="
        width: ${isCentral ? "54px" : "44px"};
        height: ${isCentral ? "54px" : "44px"};
        background: ${station.color};
        border: 3px solid white;
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        color: white;
        font-weight: 800;
        font-size: ${isCentral ? "12px" : "11px"};
        font-family: 'IBM Plex Sans Arabic', sans-serif;
        box-shadow: 0 4px 15px ${station.color}80, 0 0 0 2px ${station.color}40;
        text-align: center;
        line-height: 1.1;
      ">
        <div>
          ${isCentral ? "🏛️" : "🟢"}
          <div style="font-size: 9px; margin-top: 2px; font-weight: 900;">
            ${station.pillar}
          </div>
        </div>
      </div>
    `,
    iconSize: [isCentral ? 54 : 44, isCentral ? 54 : 44],
    iconAnchor: [isCentral ? 27 : 22, isCentral ? 27 : 22],
    popupAnchor: [0, isCentral ? -27 : -22],
  });
}

// ═══════════════════════════════════════════
// 🎛️ مكوّن مساعد: التحكم بالخريطة من داخل MapContainer
// ═══════════════════════════════════════════

function MapController({
  onReady,
}: {
  onReady: (map: L.Map) => void;
}) {
  const map = useMap();

  useEffect(() => {
    onReady(map);
  }, [map, onReady]);

  return null;
}

const C = {
  bgCard: "var(--bg-card)",
  bgInput: "var(--bg-input)",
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

export default function LiveMap() {
  const navigate = useNavigate();

  const [users, setUsers] = useState<User[]>([]);
  const [cases, setCases] = useState<Case[]>([]);

  const [showAgents, setShowAgents] = useState(true);
  const [showCases, setShowCases] = useState(true);
  const [showPillars, setShowPillars] = useState(false);

  const [mapLayer, setMapLayer] = useState<MapLayerType>("hybrid");
  const [showLayerMenu, setShowLayerMenu] = useState(false);

  const [refreshKey, setRefreshKey] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // ⚡ حالة موقع المستخدم
  const [userLocation, setUserLocation] = useState<{
    lat: number;
    lng: number;
  } | null>(null);
  const [locating, setLocating] = useState(false);

  // ⚡ مرجع للخريطة
  const mapRef = useRef<L.Map | null>(null);

  const allPillars = useMemo(() => calculateAllPillars(), []);

  useEffect(() => {
    const unsubUsers = subscribeToUsers((remote) => setUsers(remote));
    const unsubCases = subscribeToCases((remote) => setCases(remote));

    return () => {
      unsubUsers();
      unsubCases();
    };
  }, []);

  const agents = useMemo(() => {
    return users.filter((u) => u.role === "agent");
  }, [users]);

  const onlineAgents = useMemo(() => {
    return agents.filter((u) => isAgentOnline(u));
  }, [agents]);

  const agentsWithLocation = useMemo(() => {
    return onlineAgents.filter(
      (u) => u.lastLocation?.lat && u.lastLocation?.lng
    );
  }, [onlineAgents]);

  const activeCases = useMemo(() => {
    return cases.filter(
      (c) =>
        c.status !== "delivered" &&
        c.hiddenOnMap !== true &&
        c.reportedLocation?.lat !== 0 &&
        c.reportedLocation?.lng !== 0
    );
  }, [cases]);

  const mapCenter: [number, number] = [STATIONS[1].lat, STATIONS[1].lng];

  const routePositions: [number, number][] = useMemo(() => {
    return ROUTE_COORDINATES.map((p) => [p.lat, p.lng]);
  }, []);

  const stats = useMemo(() => {
    return {
      totalAgents: agents.length,
      onlineAgents: onlineAgents.length,
      lostCases: activeCases.filter((c) => c.type === "lost").length,
      foundCases: activeCases.filter((c) => c.type === "found").length,
    };
  }, [agents, onlineAgents, activeCases]);

  const handleAllToggle = () => {
    const allVisible = showAgents && showCases;
    if (allVisible) {
      setShowAgents(false);
      setShowCases(false);
    } else {
      setShowAgents(true);
      setShowCases(true);
    }
  };

  const allVisible = showAgents && showCases;

  const handleHideCase = async (caseId: string, caseNumber: string) => {
    if (!confirm(`إخفاء إشارة الحالة ${caseNumber} من الخريطة؟`)) return;

    try {
      const success = await updateCase(caseId, { hiddenOnMap: true });
      if (!success) throw new Error("فشل التحديث");

      const target = cases.find((c) => c.id === caseId);
      if (target) {
        const updated: Case = { ...target, hiddenOnMap: true };
        await saveCaseLocal(updated);
        setCases((prev) =>
          prev.map((c) => (c.id === caseId ? updated : c))
        );
      }

      toast.success("تم إخفاء الإشارة من الخريطة");
    } catch (err) {
      console.error(err);
      toast.error("فشل الإخفاء");
    }
  };

  // ⚡ زر "موقعي" — نجيب موقعنا ونروح له
  const handleLocateMe = () => {
    if (!navigator.geolocation) {
      toast.error("جهازك لا يدعم GPS");
      return;
    }

    setLocating(true);

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const loc = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        };
        setUserLocation(loc);
        setLocating(false);

        // نروح على الموقع
        if (mapRef.current) {
          mapRef.current.flyTo([loc.lat, loc.lng], 17, {
            duration: 1.5,
          });
        }

        toast.success("تم تحديد موقعك");
      },
      (err) => {
        setLocating(false);
        if (err.code === err.PERMISSION_DENIED) {
          toast.error("⚠ إذن الموقع مرفوض");
        } else {
          toast.error("فشل تحديد الموقع");
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 0,
      }
    );
  };

  const currentLayer = MAP_LAYERS[mapLayer];

  return (
    <AdminLayout>
      {!isFullscreen && (
        <div style={{ marginBottom: "1rem" }}>
          <h1
            style={{
              fontSize: "clamp(1.2rem, 2vw, 1.8rem)",
              fontWeight: "800",
              color: C.textPrimary,
              margin: 0,
              marginBottom: "0.35rem",
              display: "flex",
              alignItems: "center",
              gap: "0.6rem",
            }}
          >
            <MapIcon size={28} style={{ color: C.gold }} />
            الخريطة الحية
          </h1>
          <p
            style={{
              fontSize: "0.8rem",
              color: C.textMuted,
              margin: 0,
              fontWeight: "600",
            }}
          >
            تتبع مباشر للعناصر والحالات على طريق بغداد - كربلاء
          </p>
        </div>
      )}

      {!isFullscreen && (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))",
            gap: "0.6rem",
            marginBottom: "1rem",
          }}
        >
          <MiniStat
            icon={<Users size={16} />}
            label="إجمالي العناصر"
            value={stats.totalAgents}
            color={C.gold}
          />
          <MiniStat
            icon={<Navigation size={16} />}
            label="متصل الآن"
            value={stats.onlineAgents}
            color={C.success}
          />
          <MiniStat
            icon={<AlertCircle size={16} />}
            label="حالات فقدان"
            value={stats.lostCases}
            color={C.danger}
          />
          <MiniStat
            icon={<CheckCircle2 size={16} />}
            label="حالات عثور"
            value={stats.foundCases}
            color={C.success}
          />
        </div>
      )}

      {!isFullscreen && (
        <div
          style={{
            display: "flex",
            gap: "0.4rem",
            flexWrap: "wrap",
            marginBottom: "1rem",
            alignItems: "center",
          }}
        >
          <FilterButton
            active={allVisible}
            onClick={handleAllToggle}
            label="الكل"
            color={C.gold}
          />
          <FilterButton
            active={showAgents}
            onClick={() => setShowAgents((v) => !v)}
            label={`العناصر المتصلة (${agentsWithLocation.length})`}
            color="#F59E0B"
          />
          <FilterButton
            active={showCases}
            onClick={() => setShowCases((v) => !v)}
            label={`الحالات (${activeCases.length})`}
            color={C.danger}
          />

          <button
            onClick={() => setShowPillars(!showPillars)}
            style={{
              display: "flex",
              alignItems: "center",
              gap: "0.4rem",
              padding: "0.45rem 0.75rem",
              borderRadius: "8px",
              fontWeight: "700",
              fontSize: "0.72rem",
              cursor: "pointer",
              border: showPillars
                ? `2px solid ${C.info}`
                : `2px solid ${C.border}`,
              backgroundColor: showPillars
                ? "rgba(59, 130, 246, 0.15)"
                : "transparent",
              color: showPillars ? C.info : C.textSecondary,
              fontFamily: "'IBM Plex Sans Arabic', sans-serif",
            }}
          >
            <Layers size={14} />
            {showPillars ? "إخفاء" : "إظهار"} الأعمدة ({allPillars.length})
          </button>

          <button
            onClick={() => setRefreshKey((k) => k + 1)}
            style={{
              display: "flex",
              alignItems: "center",
              gap: "0.4rem",
              padding: "0.45rem 0.75rem",
              borderRadius: "8px",
              fontWeight: "700",
              fontSize: "0.72rem",
              cursor: "pointer",
              border: `2px solid ${C.border}`,
              backgroundColor: "transparent",
              color: C.textSecondary,
              fontFamily: "'IBM Plex Sans Arabic', sans-serif",
            }}
          >
            <RefreshCw size={14} />
            تحديث
          </button>
        </div>
      )}

      <div
        style={{
          backgroundColor: C.bgCard,
          border: isFullscreen ? "none" : `2px solid ${C.border}`,
          borderRadius: isFullscreen ? "0" : "12px",
          overflow: "hidden",
          height: isFullscreen ? "100vh" : "600px",
          position: isFullscreen ? "fixed" : "relative",
          top: isFullscreen ? 0 : "auto",
          left: isFullscreen ? 0 : "auto",
          right: isFullscreen ? 0 : "auto",
          bottom: isFullscreen ? 0 : "auto",
          zIndex: isFullscreen ? 9999 : "auto",
        }}
      >
        <MapContainer
          key={`${refreshKey}-${mapLayer}`}
          center={mapCenter}
          zoom={15}
          maxZoom={22}
          style={{ height: "100%", width: "100%" }}
          scrollWheelZoom={true}
        >
          <MapController onReady={(map) => (mapRef.current = map)} />

          {/* 🗺️ الطبقة الحالية */}
          <TileLayer
            key={mapLayer}
            attribution={currentLayer.attribution}
            url={currentLayer.url}
            maxZoom={22}
            maxNativeZoom={22}
          />

          <Polyline
            positions={routePositions}
            pathOptions={{
              color: ROUTE_SHADOW,
              weight: 12,
              opacity: 0.5,
              lineCap: "round",
              lineJoin: "round",
            }}
          />

          <Polyline
            positions={routePositions}
            pathOptions={{
              color: ROUTE_COLOR,
              weight: 6,
              opacity: 0.95,
              lineCap: "round",
              lineJoin: "round",
            }}
          />

          {showPillars &&
            allPillars.map((p) => (
              <CircleMarker
                key={p.number}
                center={[p.lat, p.lng]}
                radius={4}
                pathOptions={{
                  color: "#FFFFFF",
                  fillColor: "#FCD34D",
                  fillOpacity: 0.95,
                  weight: 2,
                }}
              >
                <Tooltip direction="top" offset={[0, -5]}>
                  عمود {p.number}
                </Tooltip>
              </CircleMarker>
            ))}

          {STATIONS.map((station) => (
            <Marker
              key={station.id}
              position={[station.lat, station.lng]}
              icon={getStationIcon(station)}
            >
              <Popup>
                <div
                  style={{
                    fontFamily: "'IBM Plex Sans Arabic', sans-serif",
                    direction: "rtl",
                    minWidth: "180px",
                  }}
                >
                  <h3
                    style={{
                      fontSize: "14px",
                      fontWeight: "800",
                      color: station.color,
                      margin: "0 0 6px 0",
                      textAlign: "center",
                    }}
                  >
                    {station.name}
                  </h3>
                  <div
                    style={{
                      fontSize: "12px",
                      color: "#666",
                      textAlign: "center",
                      padding: "4px 0",
                      borderTop: "1px solid #eee",
                      borderBottom: "1px solid #eee",
                      margin: "6px 0",
                    }}
                  >
                    📍 عمود: <strong>{station.pillar}</strong>
                  </div>
                  <div
                    style={{
                      fontSize: "11px",
                      color: "#888",
                      textAlign: "center",
                    }}
                  >
                    {station.type === "central"
                      ? "🏛️ وحدة القيادة"
                      : "🟢 مفرزة فرعية"}
                  </div>
                </div>
              </Popup>
            </Marker>
          ))}

          {showAgents &&
            agentsWithLocation.map((agent) => (
              <Marker
                key={agent.code}
                position={[
                  agent.lastLocation!.lat,
                  agent.lastLocation!.lng,
                ]}
                icon={getAgentIcon(agent, true)}
              >
                <Popup>
                  <div
                    style={{
                      fontFamily: "'IBM Plex Sans Arabic', sans-serif",
                      direction: "rtl",
                      minWidth: "200px",
                    }}
                  >
                    <h3
                      style={{
                        fontSize: "14px",
                        fontWeight: "800",
                        color: "#F59E0B",
                        margin: "0 0 6px 0",
                      }}
                    >
                      {agent.name}
                    </h3>
                    <div
                      style={{
                        fontSize: "12px",
                        color: "#666",
                        padding: "4px 0",
                        borderTop: "1px solid #eee",
                      }}
                    >
                      <div style={{ marginBottom: "4px" }}>
                        <strong>رمز العنصر:</strong>{" "}
                        <span dir="ltr">{agent.employeeId || "—"}</span>
                      </div>
                      <div style={{ marginBottom: "4px" }}>
                        <strong>الهاتف:</strong>{" "}
                        <span dir="ltr">{agent.phone}</span>
                      </div>
                      <div style={{ marginBottom: "4px" }}>
                        <strong>الحالة:</strong>{" "}
                        <span
                          style={{
                            color: "#10B981",
                            fontWeight: "700",
                          }}
                        >
                          🟢 متصل
                        </span>
                      </div>
                      {agent.lastLocation?.pillar && (
                        <div style={{ marginBottom: "4px" }}>
                          <strong>العمود:</strong>{" "}
                          {agent.lastLocation.pillar}
                        </div>
                      )}
                      {agent.lastLocation?.note && (
                        <div style={{ marginBottom: "4px" }}>
                          <strong>ملاحظة:</strong>{" "}
                          {agent.lastLocation.note}
                        </div>
                      )}
                      <div
                        style={{
                          marginTop: "6px",
                          fontSize: "11px",
                          color: "#888",
                        }}
                      >
                        {getTimeAgo(agent.lastSeenAt)}
                      </div>
                    </div>
                  </div>
                </Popup>
              </Marker>
            ))}

          {/* ⚡ علامة موقع المستخدم */}
          {userLocation && (
            <Marker
              position={[userLocation.lat, userLocation.lng]}
              icon={getUserLocationIcon()}
            >
              <Popup>
                <div
                  style={{
                    fontFamily: "'IBM Plex Sans Arabic', sans-serif",
                    direction: "rtl",
                    textAlign: "center",
                    minWidth: "150px",
                  }}
                >
                  <strong style={{ color: "#3B82F6" }}>
                    📍 موقعك الحالي
                  </strong>
                  <div
                    style={{
                      fontSize: "11px",
                      color: "#666",
                      marginTop: "4px",
                      direction: "ltr",
                    }}
                  >
                    {userLocation.lat.toFixed(5)},{" "}
                    {userLocation.lng.toFixed(5)}
                  </div>
                </div>
              </Popup>
            </Marker>
          )}

          {showCases &&
            activeCases.map((c) => {
              const isLost = c.type === "lost";
              const color = isLost ? "#DC2626" : "#10B981";

              return (
                <CircleMarker
                  key={c.id}
                  center={[
                    c.reportedLocation.lat,
                    c.reportedLocation.lng,
                  ]}
                  radius={9}
                  pathOptions={{
                    color: color,
                    fillColor: color,
                    fillOpacity: 0.75,
                    weight: 3,
                  }}
                >
                  <Popup>
                    <div
                      style={{
                        fontFamily: "'IBM Plex Sans Arabic', sans-serif",
                        direction: "rtl",
                        minWidth: "240px",
                      }}
                    >
                      <h3
                        style={{
                          fontSize: "14px",
                          fontWeight: "800",
                          color: color,
                          margin: "0 0 8px 0",
                        }}
                      >
                        {isLost ? "🔴 حالة فقدان" : "🟢 حالة عثور"}
                      </h3>
                      <div
                        style={{
                          fontSize: "12px",
                          color: "#666",
                          padding: "6px 0",
                          borderTop: "1px solid #eee",
                          borderBottom: "1px solid #eee",
                          marginBottom: "8px",
                        }}
                      >
                        <div style={{ marginBottom: "4px" }}>
                          <strong>الاسم:</strong> {c.fullName || "—"}
                        </div>
                        {c.age && (
                          <div style={{ marginBottom: "4px" }}>
                            <strong>العمر:</strong> {c.age} سنة
                          </div>
                        )}
                        {c.gender && (
                          <div style={{ marginBottom: "4px" }}>
                            <strong>الجنس:</strong>{" "}
                            {c.gender === "male" ? "ذكر" : "أنثى"}
                          </div>
                        )}
                        {c.province && (
                          <div style={{ marginBottom: "4px" }}>
                            <strong>السكن:</strong> {c.province}
                          </div>
                        )}
                        <div style={{ marginBottom: "4px" }}>
                          <strong>الموقع:</strong>{" "}
                          {c.currentPillar || "غير محدد"}
                        </div>
                        <div style={{ marginBottom: "4px" }}>
                          <strong>رقم الحالة:</strong>{" "}
                          <span dir="ltr">{c.caseNumber}</span>
                        </div>
                        <div style={{ marginBottom: "4px" }}>
                          <strong>مسجّل بواسطة:</strong>{" "}
                          {c.reportedByName || c.reportedBy}
                        </div>
                      </div>

                      {c.description && (
                        <p
                          style={{
                            fontSize: "11px",
                            color: "#888",
                            margin: "0 0 8px 0",
                            lineHeight: "1.5",
                          }}
                        >
                          {c.description}
                        </p>
                      )}

                      <div
                        style={{
                          display: "flex",
                          gap: "6px",
                          marginTop: "4px",
                        }}
                      >
                        <button
                          onClick={() => navigate(`/admin/cases/${c.id}`)}
                          style={{
                            flex: 1,
                            padding: "8px 10px",
                            borderRadius: "8px",
                            border: "none",
                            background:
                              "linear-gradient(135deg, #E5C158 0%, #C9A227 100%)",
                            color: "#0A1420",
                            fontWeight: "800",
                            fontSize: "11px",
                            cursor: "pointer",
                            fontFamily:
                              "'IBM Plex Sans Arabic', sans-serif",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            gap: "4px",
                          }}
                        >
                          <Eye size={13} />
                          التفاصيل
                        </button>
                        <button
                          onClick={() => handleHideCase(c.id, c.caseNumber)}
                          style={{
                            flex: 1,
                            padding: "8px 10px",
                            borderRadius: "8px",
                            border: "2px solid #DC2626",
                            background: "rgba(220, 38, 38, 0.1)",
                            color: "#DC2626",
                            fontWeight: "800",
                            fontSize: "11px",
                            cursor: "pointer",
                            fontFamily:
                              "'IBM Plex Sans Arabic', sans-serif",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            gap: "4px",
                          }}
                        >
                          <Trash2 size={13} />
                          حذف الإشارة
                        </button>
                      </div>
                    </div>
                  </Popup>
                </CircleMarker>
              );
            })}
        </MapContainer>

        {/* ⚡ زر تبديل الطبقات */}
        <div
          style={{
            position: "absolute",
            top: "1rem",
            right: "1rem",
            zIndex: 1000,
          }}
        >
          <button
            onClick={() => setShowLayerMenu(!showLayerMenu)}
            style={{
              display: "flex",
              alignItems: "center",
              gap: "0.4rem",
              padding: "0.6rem 0.85rem",
              borderRadius: "10px",
              border: `2px solid ${C.gold}`,
              backgroundColor: C.bgCard,
              color: C.gold,
              cursor: "pointer",
              fontWeight: "800",
              fontSize: "0.78rem",
              boxShadow: "0 4px 12px rgba(0,0,0,0.3)",
              fontFamily: "'IBM Plex Sans Arabic', sans-serif",
            }}
          >
            {currentLayer.icon}
            {currentLayer.name}
          </button>

          {showLayerMenu && (
            <div
              style={{
                position: "absolute",
                top: "calc(100% + 0.5rem)",
                right: 0,
                backgroundColor: C.bgCard,
                border: `2px solid ${C.border}`,
                borderRadius: "12px",
                padding: "0.4rem",
                minWidth: "180px",
                boxShadow: "0 8px 24px rgba(0,0,0,0.5)",
              }}
            >
              {(Object.keys(MAP_LAYERS) as MapLayerType[]).map((key) => {
                const layer = MAP_LAYERS[key];
                const active = mapLayer === key;
                return (
                  <button
                    key={key}
                    onClick={() => {
                      setMapLayer(key);
                      setShowLayerMenu(false);
                    }}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "0.5rem",
                      width: "100%",
                      padding: "0.6rem 0.75rem",
                      borderRadius: "8px",
                      border: active
                        ? `2px solid ${C.gold}`
                        : "2px solid transparent",
                      backgroundColor: active
                        ? "rgba(201, 162, 39, 0.15)"
                        : "transparent",
                      color: active ? C.gold : C.textPrimary,
                      cursor: "pointer",
                      fontSize: "0.8rem",
                      fontWeight: "700",
                      fontFamily: "'IBM Plex Sans Arabic', sans-serif",
                      textAlign: "right",
                    }}
                  >
                    <span style={{ color: active ? C.gold : C.textMuted }}>
                      {layer.icon}
                    </span>
                    {layer.name}
                    {active && (
                      <CheckCircle2
                        size={14}
                        style={{ marginRight: "auto", color: C.gold }}
                      />
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* ⚡ زر موقعي — تحديد موقع المستخدم */}
        <button
          onClick={handleLocateMe}
          disabled={locating}
          style={{
            position: "absolute",
            top: "4.5rem",
            right: "1rem",
            zIndex: 1000,
            width: "44px",
            height: "44px",
            borderRadius: "10px",
            border: `2px solid ${userLocation ? C.success : C.gold}`,
            backgroundColor: userLocation
              ? "rgba(16, 185, 129, 0.15)"
              : C.bgCard,
            color: userLocation ? C.success : C.gold,
            cursor: locating ? "wait" : "pointer",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            boxShadow: "0 4px 12px rgba(0,0,0,0.3)",
            transition: "all 0.2s",
          }}
          title="اذهب لموقعي"
        >
          <LocateFixed
            size={20}
            style={{
              animation: locating ? "spin 1s linear infinite" : "none",
            }}
          />
        </button>

        {/* زر Fullscreen */}
        <button
          onClick={() => setIsFullscreen(!isFullscreen)}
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
            fontFamily: "'IBM Plex Sans Arabic', sans-serif",
          }}
          title={isFullscreen ? "رجوع" : "ملء الشاشة"}
        >
          {isFullscreen ? <Minimize2 size={20} /> : <Maximize2 size={20} />}
        </button>

        {/* أزرار التكبير */}
        <div
          style={{
            position: "absolute",
            bottom: "1rem",
            left: "1rem",
            zIndex: 1000,
            backgroundColor: "white",
            borderRadius: "8px",
            padding: "4px",
            boxShadow: "0 2px 8px rgba(0,0,0,0.15)",
            display: "flex",
            flexDirection: "column",
            gap: "2px",
          }}
        >
          <button
            onClick={() => {
              const zoomInBtn = document.querySelector(
                ".leaflet-control-zoom-in"
              ) as HTMLElement;
              zoomInBtn?.click();
            }}
            style={{
              width: "32px",
              height: "32px",
              border: "none",
              borderRadius: "4px",
              backgroundColor: "transparent",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "#333",
            }}
            title="تكبير"
          >
            <ZoomIn size={18} />
          </button>
          <button
            onClick={() => {
              const zoomOutBtn = document.querySelector(
                ".leaflet-control-zoom-out"
              ) as HTMLElement;
              zoomOutBtn?.click();
            }}
            style={{
              width: "32px",
              height: "32px",
              border: "none",
              borderRadius: "4px",
              backgroundColor: "transparent",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "#333",
            }}
            title="تصغير"
          >
            <ZoomOut size={18} />
          </button>
        </div>
      </div>

      {!isFullscreen && (
        <div
          style={{
            marginTop: "1rem",
            backgroundColor: C.bgCard,
            border: `2px solid ${C.border}`,
            borderRadius: "12px",
            padding: "1rem",
          }}
        >
          <h3
            style={{
              fontSize: "0.9rem",
              fontWeight: "800",
              color: C.textPrimary,
              margin: 0,
              marginBottom: "0.75rem",
              display: "flex",
              alignItems: "center",
              gap: "0.5rem",
            }}
          >
            <Layers size={18} style={{ color: C.gold }} />
            دليل الرموز
          </h3>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
              gap: "0.5rem",
            }}
          >
            <LegendItem color="#C9A227" label="🏛️ وحدة السيطرة المركزية (1129)" />
            <LegendItem color="#3B82F6" label="🟢 مفرزة ١ (1218)" />
            <LegendItem color="#F59E0B" label="🟢 مفرزة ٢ (1081)" />
            <LegendItem color="#8B5CF6" label="🟢 مفرزة ٣ (1076)" />
            <LegendItem color="#F59E0B" label="👤 عنصر ميداني متصل" />
            <LegendItem color="#3B82F6" label="📍 موقعك الحالي" />
            <LegendItem color="#DC2626" label="🔴 حالة فقدان" />
            <LegendItem color="#10B981" label="🟢 حالة عثور" />
            <LegendItem color="#00BFFF" label="🛣️ طريق ياحسين (المسار)" />
          </div>
        </div>
      )}

      <style>{`
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
      `}</style>
    </AdminLayout>
  );
}

function MiniStat({
  icon,
  label,
  value,
  color,
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
  color: string;
}) {
  return (
    <div
      style={{
        backgroundColor: C.bgCard,
        border: `2px solid ${C.border}`,
        borderRadius: "10px",
        padding: "0.6rem 0.75rem",
        display: "flex",
        alignItems: "center",
        gap: "0.5rem",
      }}
    >
      <div
        style={{
          width: "32px",
          height: "32px",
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
            fontSize: "0.62rem",
            color: C.textMuted,
            margin: 0,
            fontWeight: "700",
          }}
        >
          {label}
        </p>
        <p
          style={{
            fontSize: "1.1rem",
            fontWeight: "800",
            color: color,
            margin: 0,
            lineHeight: "1.1",
          }}
          dir="ltr"
        >
          {value}
        </p>
      </div>
    </div>
  );
}

function FilterButton({
  active,
  onClick,
  label,
  color,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  color: string;
}) {
  return (
    <button
      onClick={onClick}
      style={{
        padding: "0.45rem 0.85rem",
        borderRadius: "8px",
        fontWeight: "700",
        fontSize: "0.75rem",
        cursor: "pointer",
        border: active ? `2px solid ${color}` : `2px solid ${C.border}`,
        backgroundColor: active ? `${color}20` : "transparent",
        color: active ? color : C.textSecondary,
        fontFamily: "'IBM Plex Sans Arabic', sans-serif",
      }}
    >
      {label}
    </button>
  );
}

function LegendItem({ color, label }: { color: string; label: string }) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: "0.5rem",
        padding: "0.4rem 0.6rem",
        backgroundColor: "rgba(201, 162, 39, 0.03)",
        border: `1px solid ${C.borderLight}`,
        borderRadius: "8px",
      }}
    >
      <div
        style={{
          width: "16px",
          height: "16px",
          borderRadius: "50%",
          backgroundColor: color,
          border: `2px solid ${color}`,
          boxShadow: `0 0 8px ${color}60`,
          flexShrink: 0,
        }}
      />
      <span
        style={{
          fontSize: "0.72rem",
          color: C.textPrimary,
          fontWeight: "700",
        }}
      >
        {label}
      </span>
    </div>
  );
}

function getTimeAgo(timestamp: number): string {
  const now = Date.now();
  const diff = now - timestamp;
  const seconds = Math.floor(diff / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);

  if (seconds < 60) return "الآن";
  if (minutes < 60) return `قبل ${minutes} د`;
  if (hours < 24) return `قبل ${hours} س`;
  if (days < 7) return `قبل ${days} ي`;
  return new Date(timestamp).toLocaleDateString("ar-IQ");
}