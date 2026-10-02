import { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import AdminLayout from "../../components/admin/AdminLayout";
import { subscribeToUsers, subscribeToCases } from "../../services/firestore";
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
} from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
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
} from "lucide-react";

// ═══════════════════════════════════════════
// 🎨 ألوان
// ═══════════════════════════════════════════

const ROUTE_COLOR = "#00BFFF";
const ROUTE_SHADOW = "rgba(0, 191, 255, 0.3)";

// ═══════════════════════════════════════════
// أيقونة العنصر
// ═══════════════════════════════════════════

function getAgentIcon(user: User, isOnline: boolean): L.DivIcon {
  let color = "#F59E0B";
  let border = "#B45309";

  if (user.code === "admin") {
    color = "#C9A227";
    border = "#8B6914";
  }

  return L.divIcon({
    className: "custom-agent-marker",
    html: `
      <div style="
        width: 32px;
        height: 32px;
        background: ${color};
        border: 3px solid ${border};
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        box-shadow: 0 2px 8px rgba(0,0,0,0.4), 0 0 ${isOnline ? "15px" : "0"} ${color}80;
        position: relative;
      ">
        <div style="
          width: 10px;
          height: 10px;
          background: white;
          border-radius: 50%;
        "></div>
        ${
          isOnline
            ? `<div style="
                position: absolute;
                top: -3px;
                right: -3px;
                width: 12px;
                height: 12px;
                background: #10B981;
                border: 2px solid white;
                border-radius: 50%;
              "></div>`
            : ""
        }
      </div>
    `,
    iconSize: [32, 32],
    iconAnchor: [16, 16],
    popupAnchor: [0, -16],
  });
}

// ═══════════════════════════════════════════
// أيقونة المفرزة
// ═══════════════════════════════════════════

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
// الألوان العامة
// ═══════════════════════════════════════════

const C = {
  bgCard: "var(--bg-card)",
  bgCardHover: "var(--bg-card-hover)",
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

type FilterType = "all" | "agents" | "cases";

// ═══════════════════════════════════════════
// المكوّن الرئيسي
// ═══════════════════════════════════════════

export default function LiveMap() {
  const navigate = useNavigate();

  const [users, setUsers] = useState<User[]>([]);
  const [cases, setCases] = useState<Case[]>([]);
  const [filter, setFilter] = useState<FilterType>("all");
  const [showPillars, setShowPillars] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);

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

  const agentsWithLocation = useMemo(() => {
    return agents.filter(
      (u) => u.lastLocation?.lat && u.lastLocation?.lng
    );
  }, [agents]);

  const activeCases = useMemo(() => {
    return cases.filter(
      (c) =>
        c.status !== "delivered" &&
        c.reportedLocation?.lat !== 0 &&
        c.reportedLocation?.lng !== 0
    );
  }, [cases]);

  const mapCenter: [number, number] = [
    STATIONS[1].lat,
    STATIONS[1].lng,
  ];

  const routePositions: [number, number][] = useMemo(() => {
    return ROUTE_COORDINATES.map((p) => [p.lat, p.lng]);
  }, []);

  const stats = useMemo(() => {
    return {
      totalAgents: agents.length,
      onlineAgents: agents.filter((u) => u.status === "online").length,
      totalCases: activeCases.length,
      lostCases: activeCases.filter((c) => c.type === "lost").length,
      foundCases: activeCases.filter((c) => c.type === "found").length,
    };
  }, [agents, activeCases]);

  // ⚡ عرض العناصر/الحالات حسب الفلتر
  const showAgents = filter === "all" || filter === "agents";
  const showCases = filter === "all" || filter === "cases";

  return (
    <AdminLayout>
      {/* العنوان */}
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

      {/* إحصائيات */}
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
            label="متصل"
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

      {/* الفلاتر */}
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
            active={filter === "all"}
            onClick={() => setFilter(filter === "all" ? "none" as FilterType : "all")}
            label="الكل"
            color={C.gold}
          />
          <FilterButton
            active={filter === "agents"}
            onClick={() => setFilter(filter === "agents" ? "none" as FilterType : "agents")}
            label={`العناصر (${agentsWithLocation.length})`}
            color="#F59E0B"
          />
          <FilterButton
            active={filter === "cases"}
            onClick={() => setFilter(filter === "cases" ? "none" as FilterType : "cases")}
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

      {/* الخريطة */}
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
          key={refreshKey}
          center={mapCenter}
          zoom={14}
          maxZoom={19}
          style={{ height: "100%", width: "100%" }}
          scrollWheelZoom={true}
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            maxZoom={19}
          />

          {/* 🛣️ المسار - ظل */}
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

          {/* 🛣️ المسار - أساسي */}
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

          {/* 🔵 نقاط الأعمدة - أوضح وأكبر */}
          {showPillars &&
            allPillars.map((p) => (
              <CircleMarker
                key={p.number}
                center={[p.lat, p.lng]}
                radius={5}
                pathOptions={{
                  color: "#1E3A8A",
                  fillColor: "#60A5FA",
                  fillOpacity: 1,
                  weight: 2,
                }}
              >
                <Tooltip direction="top" offset={[0, -5]}>
                  عمود {p.number}
                </Tooltip>
              </CircleMarker>
            ))}

          {/* 🏛️ المفارز */}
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

          {/* 👤 العناصر */}
          {showAgents &&
            agentsWithLocation.map((agent) => {
              const isOnline = agent.status === "online";
              return (
                <Marker
                  key={agent.code}
                  position={[
                    agent.lastLocation!.lat,
                    agent.lastLocation!.lng,
                  ]}
                  icon={getAgentIcon(agent, isOnline)}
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
                          color: isOnline ? "#10B981" : "#64748B",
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
                              color: isOnline ? "#10B981" : "#64748B",
                              fontWeight: "700",
                            }}
                          >
                            {isOnline ? "🟢 متصل" : "⚪ غير متصل"}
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
                        <div style={{ marginTop: "6px", fontSize: "11px", color: "#888" }}>
                          {getTimeAgo(agent.lastSeenAt)}
                        </div>
                      </div>
                    </div>
                  </Popup>
                </Marker>
              );
            })}

          {/* 📋 الحالات */}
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
                  radius={8}
                  pathOptions={{
                    color: color,
                    fillColor: color,
                    fillOpacity: 0.7,
                    weight: 2,
                  }}
                >
                  <Popup>
                    <div
                      style={{
                        fontFamily: "'IBM Plex Sans Arabic', sans-serif",
                        direction: "rtl",
                        minWidth: "220px",
                      }}
                    >
                      <h3
                        style={{
                          fontSize: "14px",
                          fontWeight: "800",
                          color: color,
                          margin: "0 0 6px 0",
                        }}
                      >
                        {isLost ? "🔴 حالة فقدان" : "🟢 حالة عثور"}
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
                          <strong>الاسم:</strong> {c.fullName || "—"}
                        </div>
                        {c.age && (
                          <div style={{ marginBottom: "4px" }}>
                            <strong>العمر:</strong> {c.age} سنة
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
                      </div>
                    </div>
                  </Popup>
                </CircleMarker>
              );
            })}
        </MapContainer>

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

      {/* الدليل */}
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
            <LegendItem color="#F59E0B" label="👤 عنصر ميداني (برتقالي)" />
            <LegendItem color="#DC2626" label="🔴 حالة فقدان" />
            <LegendItem color="#10B981" label="🟢 حالة عثور" />
            <LegendItem color="#00BFFF" label="🛣️ طريق ياحسين" />
          </div>
        </div>
      )}
    </AdminLayout>
  );
}

// ═══════════════════════════════════════════
// مكونات مساعدة
// ═══════════════════════════════════════════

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