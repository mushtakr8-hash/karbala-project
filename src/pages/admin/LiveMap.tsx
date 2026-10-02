import { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import AdminLayout from "../../components/admin/AdminLayout";
import { subscribeToUsers, subscribeToCases } from "../../services/firestore";
import type { User, Case } from "../../types";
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
  ClipboardList,
  User as UserIcon,
  MapPin,
  AlertCircle,
  CheckCircle2,
  Navigation,
  Layers,
  RefreshCw,
  ZoomIn,
  ZoomOut,
} from "lucide-react";

// ═══════════════════════════════════════════
// النقاط المعروفة (المفارز)
// ═══════════════════════════════════════════

const STATIONS = [
  {
    id: "m1",
    name: "مفرزة ١",
    pillar: 1218,
    lat: 32.925691,
    lng: 44.364510,
    color: "#3B82F6", // أزرق
    bgColor: "rgba(59, 130, 246, 0.15)",
    type: "branch" as const,
  },
  {
    id: "central",
    name: "وحدة السيطرة المركزية",
    pillar: 1129,
    lat: 32.896195,
    lng: 44.355938,
    color: "#C9A227", // ذهبي
    bgColor: "rgba(201, 162, 39, 0.15)",
    type: "central" as const,
  },
  {
    id: "m2",
    name: "مفرزة ٢",
    pillar: 1081,
    lat: 32.882392,
    lng: 44.351356,
    color: "#F59E0B", // برتقالي
    bgColor: "rgba(245, 158, 11, 0.15)",
    type: "branch" as const,
  },
  {
    id: "m3",
    name: "مفرزة ٣",
    pillar: 1076,
    lat: 32.880282,
    lng: 44.350733,
    color: "#8B5CF6", // بنفسجي
    bgColor: "rgba(139, 92, 246, 0.15)",
    type: "branch" as const,
  },
];

// ═══════════════════════════════════════════
// حساب كل الأعمدة (Linear Interpolation)
// ═══════════════════════════════════════════

interface Pillar {
  number: number;
  lat: number;
  lng: number;
}

function calculateAllPillars(): Pillar[] {
  const pillars: Pillar[] = [];

  // نجمع القطاعات
  const segments = [
    { from: STATIONS[0], to: STATIONS[1] }, // مفرزة ١ → المركزية
    { from: STATIONS[1], to: STATIONS[2] }, // المركزية → مفرزة ٢
    { from: STATIONS[2], to: STATIONS[3] }, // مفرزة ٢ → مفرزة ٣
  ];

  for (const seg of segments) {
    const startPillar = seg.from.pillar;
    const endPillar = seg.to.pillar;
    const count = startPillar - endPillar; // عدد الأعمدة

    for (let i = 0; i <= count; i++) {
      const t = i / count;
      const lat = seg.from.lat + (seg.to.lat - seg.from.lat) * t;
      const lng = seg.from.lng + (seg.to.lng - seg.from.lng) * t;
      const num = startPillar - i;

      // تجنب التكرار (النقطة النهائية للقطاع = بداية القطاع التالي)
      if (!pillars.some((p) => p.number === num)) {
        pillars.push({ number: num, lat, lng });
      }
    }
  }

  return pillars.sort((a, b) => b.number - a.number);
}

// ═══════════════════════════════════════════
// أيقونة العنصر حسب دوره
// ═══════════════════════════════════════════

function getAgentIcon(user: User, isOnline: boolean): L.DivIcon {
  let color = "#10B981"; // أخضر (عنصر جوال)
  let border = "#059669";

  if (user.code === "admin") {
    color = "#C9A227";
    border = "#8B6914";
  }

  // إذا كان العنصر في مفرزة (يمكن إضافة منطق لاحقاً)
  // حالياً: كل العناصر خضراء، ما عدا الإدارة

  return L.divIcon({
    className: "custom-agent-marker",
    html: `
      <div style="
        width: 30px;
        height: 30px;
        background: ${color};
        border: 3px solid ${border};
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        box-shadow: 0 2px 8px rgba(0,0,0,0.3), 0 0 ${isOnline ? "15px" : "0"} ${color}80;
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
    iconSize: [30, 30],
    iconAnchor: [15, 15],
    popupAnchor: [0, -15],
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
        width: ${isCentral ? "50px" : "42px"};
        height: ${isCentral ? "50px" : "42px"};
        background: ${station.color};
        border: 3px solid white;
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        color: white;
        font-weight: 800;
        font-size: ${isCentral ? "11px" : "10px"};
        font-family: 'IBM Plex Sans Arabic', sans-serif;
        box-shadow: 0 4px 15px ${station.color}80;
        text-align: center;
        line-height: 1.1;
      ">
        <div>
          ${isCentral ? "🏛️" : "🟢"}
          <div style="font-size: 8px; margin-top: 1px;">
            ${station.pillar}
          </div>
        </div>
      </div>
    `,
    iconSize: [isCentral ? 50 : 42, isCentral ? 50 : 42],
    iconAnchor: [isCentral ? 25 : 21, isCentral ? 25 : 21],
    popupAnchor: [0, isCentral ? -25 : -21],
  });
}

// ═══════════════════════════════════════════
// المكوّن الرئيسي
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

export default function LiveMap() {
  const navigate = useNavigate();

  const [users, setUsers] = useState<User[]>([]);
  const [cases, setCases] = useState<Case[]>([]);
  const [filter, setFilter] = useState<FilterType>("all");
  const [showPillars, setShowPillars] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  // ⚡ حساب الأعمدة (ثابت — مرة واحدة)
  const allPillars = useMemo(() => calculateAllPillars(), []);

  useEffect(() => {
    const unsubUsers = subscribeToUsers((remote) => setUsers(remote));
    const unsubCases = subscribeToCases((remote) => setCases(remote));

    return () => {
      unsubUsers();
      unsubCases();
    };
  }, []);

  // ⚡ العناصر الميدانية (بدون الإدارة)
  const agents = useMemo(() => {
    return users.filter((u) => u.role === "agent");
  }, [users]);

  // ⚡ العناصر التي لها موقع
  const agentsWithLocation = useMemo(() => {
    return agents.filter(
      (u) => u.lastLocation?.lat && u.lastLocation?.lng
    );
  }, [agents]);

  // ⚡ الحالات النشطة
  const activeCases = useMemo(() => {
    return cases.filter(
      (c) =>
        c.status !== "delivered" &&
        c.reportedLocation?.lat !== 0 &&
        c.reportedLocation?.lng !== 0
    );
  }, [cases]);

  // ⚡ المركز الافتراضي: المركزية
  const mapCenter: [number, number] = [
    STATIONS[1].lat,
    STATIONS[1].lng,
  ];

  // ⚡ إحداثيات المسار
  const pathCoordinates: [number, number][] = useMemo(() => {
    return allPillars.map((p) => [p.lat, p.lng]);
  }, [allPillars]);

  // ⚡ إحصائيات
  const stats = useMemo(() => {
    return {
      totalAgents: agents.length,
      onlineAgents: agents.filter((u) => u.status === "online").length,
      totalCases: activeCases.length,
      lostCases: activeCases.filter((c) => c.type === "lost").length,
      foundCases: activeCases.filter((c) => c.type === "found").length,
    };
  }, [agents, activeCases]);

  return (
    <AdminLayout>
      {/* العنوان */}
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

      {/* إحصائيات سريعة */}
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

      {/* الفلاتر */}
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
          onClick={() => setFilter("all")}
          label="الكل"
          color={C.gold}
        />
        <FilterButton
          active={filter === "agents"}
          onClick={() => setFilter("agents")}
          label={`العناصر (${agentsWithLocation.length})`}
          color={C.success}
        />
        <FilterButton
          active={filter === "cases"}
          onClick={() => setFilter("cases")}
          label={`الحالات (${activeCases.length})`}
          color={C.danger}
        />

        {/* زر إظهار الأعمدة */}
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

        {/* زر تحديث */}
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

      {/* الخريطة */}
      <div
        style={{
          backgroundColor: C.bgCard,
          border: `2px solid ${C.border}`,
          borderRadius: "12px",
          overflow: "hidden",
          height: "600px",
          position: "relative",
        }}
      >
        <MapContainer
          key={refreshKey}
          center={mapCenter}
          zoom={12}
          style={{ height: "100%", width: "100%" }}
          scrollWheelZoom={true}
        >
          {/* خلفية الخريطة */}
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />

          {/* خط المسار بين المفارز */}
          <Polyline
            positions={STATIONS.map((s) => [s.lat, s.lng])}
            pathOptions={{
              color: "#C9A227",
              weight: 3,
              opacity: 0.6,
              dashArray: "10, 10",
            }}
          />

          {/* نقاط الأعمدة (صغيرة) */}
          {showPillars &&
            allPillars.map((p) => (
              <CircleMarker
                key={p.number}
                center={[p.lat, p.lng]}
                radius={3}
                pathOptions={{
                  color: "#94A3B8",
                  fillColor: "#CBD5E1",
                  fillOpacity: 0.6,
                  weight: 1,
                }}
              >
                <Tooltip direction="top" offset={[0, -5]}>
                  عمود {p.number}
                </Tooltip>
              </CircleMarker>
            ))}

          {/* المفارز (نقاط كبيرة) */}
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

          {/* العناصر */}
          {(filter === "all" || filter === "agents") &&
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
                          <strong>رمز الدخول:</strong>{" "}
                          <span dir="ltr">{agent.code}</span>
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

          {/* الحالات */}
          {(filter === "all" || filter === "cases") &&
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
                          <strong>سجّلها:</strong>{" "}
                          {c.reportedByEmployeeId || c.reportedByName}
                        </div>
                        {c.priority === "urgent" && (
                          <div
                            style={{
                              marginTop: "6px",
                              padding: "3px 6px",
                              backgroundColor: "#DC2626",
                              color: "white",
                              borderRadius: "4px",
                              fontSize: "11px",
                              fontWeight: "700",
                              textAlign: "center",
                            }}
                          >
                            ⚠️ عاجل
                          </div>
                        )}
                      </div>
                    </div>
                  </Popup>
                </CircleMarker>
              );
            })}
        </MapContainer>

        {/* زر التكبير/التصغير (اختياري — Leaflet فيه default) */}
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
              // Leaflet default zoom control
              const zoomInBtn = document.querySelector(
                ".leaflet-control-zoom-in"
              ) as HTMLElement;
              zoomInBtn?.click();
            }}
            style={{
              width: "28px",
              height: "28px",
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
            <ZoomIn size={16} />
          </button>
          <button
            onClick={() => {
              const zoomOutBtn = document.querySelector(
                ".leaflet-control-zoom-out"
              ) as HTMLElement;
              zoomOutBtn?.click();
            }}
            style={{
              width: "28px",
              height: "28px",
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
            <ZoomOut size={16} />
          </button>
        </div>
      </div>

      {/* الدليل */}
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
          <LegendItem color="#10B981" label="👤 عنصر ميداني" />
          <LegendItem color="#DC2626" label="🔴 حالة فقدان" />
          <LegendItem color="#10B981" label="🟢 حالة عثور" />
        </div>
      </div>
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