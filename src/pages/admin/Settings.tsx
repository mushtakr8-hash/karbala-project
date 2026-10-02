import { useState, useEffect, useMemo } from "react";
import AdminLayout from "../../components/admin/AdminLayout";
import { subscribeToUsers, subscribeToCases } from "../../services/firestore";
import type { User, Case } from "../../types";
import toast from "react-hot-toast";
import {
  Settings as SettingsIcon,
  Trash2,
  Database,
  Users,
  ClipboardList,
  AlertTriangle,
  FileSpreadsheet,
  FileJson,
  Shield,
} from "lucide-react";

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

export default function Settings() {
  const [users, setUsers] = useState<User[]>([]);
  const [cases, setCases] = useState<Case[]>([]);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [resetText, setResetText] = useState("");

  useEffect(() => {
    const unsubUsers = subscribeToUsers((remote) => setUsers(remote));
    const unsubCases = subscribeToCases((remote) => setCases(remote));

    return () => {
      unsubUsers();
      unsubCases();
    };
  }, []);

  const stats = useMemo(() => {
    return {
      totalCases: cases.length,
      totalAgents: users.filter((u) => u.role === "agent").length,
    };
  }, [cases, users]);

  const exportJSON = () => {
    const data = {
      exportedAt: new Date().toISOString(),
      version: "1.0.0",
      cases,
      users: users.filter((u) => u.role === "agent"),
      stats,
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `karbala-backup-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("تم تحميل النسخة الاحتياطية");
  };

  const exportCSV = () => {
    const headers = [
      "رقم الحالة",
      "النوع",
      "الاسم",
      "العمر",
      "الجنس",
      "السكن",
      "الموقع",
      "الحالة",
      "سجلها",
      "التاريخ",
    ];
    const rows = cases.map((c) => [
      c.caseNumber,
      c.type === "lost" ? "فقدان" : "عثور",
      c.fullName || "",
      c.age || "",
      c.gender === "male" ? "ذكر" : "أنثى",
      c.province || "",
      c.currentPillar || "",
      c.status,
      c.reportedByName,
      new Date(c.reportedAt).toLocaleString("ar-IQ"),
    ]);

    const csvContent = [
      headers.join(","),
      ...rows.map((r) => r.map((v) => `"${v}"`).join(",")),
    ].join("\n");

    const blob = new Blob(["\uFEFF" + csvContent], {
      type: "text/csv;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `karbala-cases-${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("تم تصدير الحالات");
  };

  const handleReset = () => {
    if (resetText !== "تأكيد التصفير") {
      toast.error('اكتب "تأكيد التصفير" للمتابعة');
      return;
    }
    toast.error("التصفير غير مفعّل بعد");
    setShowResetConfirm(false);
    setResetText("");
  };

  return (
    <AdminLayout>
      <div style={{ marginBottom: "1.25rem" }}>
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
          <SettingsIcon size={28} style={{ color: C.gold }} />
          الإعدادات
        </h1>
        <p
          style={{
            fontSize: "0.8rem",
            color: C.textMuted,
            margin: 0,
            fontWeight: "600",
          }}
        >
          النسخ الاحتياطية والتصدير
        </p>
      </div>

      {/* إحصائيات */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
          gap: "0.75rem",
          marginBottom: "1.25rem",
        }}
      >
        <StatBox
          icon={<ClipboardList size={24} />}
          label="إجمالي الحالات"
          value={stats.totalCases}
          color={C.gold}
        />
        <StatBox
          icon={<Users size={24} />}
          label="إجمالي العناصر"
          value={stats.totalAgents}
          color={C.info}
        />
      </div>

      {/* النسخ الاحتياطية */}
      <Section title="النسخ الاحتياطية" icon={<Database size={18} />}>
        <p
          style={{
            fontSize: "0.75rem",
            color: C.textMuted,
            margin: 0,
            marginBottom: "0.85rem",
            fontWeight: "600",
          }}
        >
          صدّر البيانات كنسخة احتياطية
        </p>

        <div style={{ display: "flex", gap: "0.65rem", flexWrap: "wrap" }}>
          <ExportButton
            icon={<FileJson size={18} />}
            label="JSON (نسخة كاملة)"
            color={C.gold}
            onClick={exportJSON}
          />
          <ExportButton
            icon={<FileSpreadsheet size={18} />}
            label="Excel (الحالات)"
            color={C.success}
            onClick={exportCSV}
          />
        </div>
      </Section>

      {/* معلومات النظام */}
      <Section title="معلومات النظام" icon={<Shield size={18} />}>
        <InfoRowCustom label="الإصدار" value="1.0.0" />
        <InfoRowCustom label="المفرزة" value="عمود 1129 (الإسكندرية)" />
        <InfoRowCustom
          label="العناصر"
          value={`${stats.totalAgents} عنصر`}
        />
        <InfoRowCustom
          label="الحالات"
          value={`${stats.totalCases} حالة`}
        />
      </Section>

      {/* منطقة الخطر */}
      <Section title="منطقة الخطر" icon={<AlertTriangle size={18} />}>
        <p
          style={{
            fontSize: "0.78rem",
            color: C.danger,
            margin: 0,
            marginBottom: "0.85rem",
            fontWeight: "700",
          }}
        >
          ⚠ الإجراءات هنا لا يمكن التراجع عنها
        </p>

        {!showResetConfirm ? (
          <button
            onClick={() => setShowResetConfirm(true)}
            style={{
              display: "flex",
              alignItems: "center",
              gap: "0.5rem",
              padding: "0.75rem 1.25rem",
              borderRadius: "10px",
              fontWeight: "800",
              fontSize: "0.85rem",
              border: `2px solid ${C.danger}`,
              backgroundColor: "rgba(220, 38, 38, 0.1)",
              color: C.danger,
              cursor: "pointer",
              fontFamily: "'IBM Plex Sans Arabic', sans-serif",
            }}
          >
            <Trash2 size={18} />
            تصفير جميع البيانات
          </button>
        ) : (
          <div
            style={{
              padding: "1rem",
              borderRadius: "10px",
              backgroundColor: "rgba(220, 38, 38, 0.08)",
              border: `2px solid ${C.danger}`,
            }}
          >
            <p
              style={{
                fontSize: "0.82rem",
                color: C.danger,
                margin: 0,
                marginBottom: "0.75rem",
                fontWeight: "800",
              }}
            >
              ⚠ للتأكيد، اكتب: تأكيد التصفير
            </p>
            <input
              type="text"
              value={resetText}
              onChange={(e) => setResetText(e.target.value)}
              placeholder="تأكيد التصفير"
              style={{
                width: "100%",
                backgroundColor: C.bgInput,
                border: `2px solid ${C.danger}`,
                borderRadius: "10px",
                padding: "0.7rem",
                color: C.textPrimary,
                fontSize: "0.9rem",
                fontWeight: "700",
                outline: "none",
                boxSizing: "border-box",
                fontFamily: "'IBM Plex Sans Arabic', sans-serif",
                marginBottom: "0.75rem",
              }}
            />
            <div style={{ display: "flex", gap: "0.5rem" }}>
              <button
                onClick={() => {
                  setShowResetConfirm(false);
                  setResetText("");
                }}
                style={{
                  flex: 1,
                  padding: "0.65rem",
                  borderRadius: "10px",
                  fontWeight: "800",
                  fontSize: "0.82rem",
                  border: `2px solid ${C.border}`,
                  backgroundColor: C.bgSecondary,
                  color: C.textSecondary,
                  cursor: "pointer",
                  fontFamily: "'IBM Plex Sans Arabic', sans-serif",
                }}
              >
                إلغاء
              </button>
              <button
                onClick={handleReset}
                disabled={resetText !== "تأكيد التصفير"}
                style={{
                  flex: 2,
                  padding: "0.65rem",
                  borderRadius: "10px",
                  fontWeight: "800",
                  fontSize: "0.82rem",
                  border: "none",
                  backgroundColor: C.danger,
                  color: "#FFFFFF",
                  cursor:
                    resetText !== "تأكيد التصفير" ? "not-allowed" : "pointer",
                  opacity: resetText !== "تأكيد التصفير" ? 0.5 : 1,
                  fontFamily: "'IBM Plex Sans Arabic', sans-serif",
                }}
              >
                تصفير نهائي
              </button>
            </div>
          </div>
        )}
      </Section>
    </AdminLayout>
  );
}

function StatBox({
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
        borderRadius: "12px",
        padding: "0.85rem",
      }}
    >
      <div
        style={{
          width: "42px",
          height: "42px",
          borderRadius: "10px",
          backgroundColor: `${color}20`,
          border: `1px solid ${color}40`,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          color: color,
          marginBottom: "0.55rem",
        }}
      >
        {icon}
      </div>
      <p
        style={{
          fontSize: "0.75rem",
          color: C.textMuted,
          margin: 0,
          marginBottom: "0.15rem",
          fontWeight: "700",
        }}
      >
        {label}
      </p>
      <p
        style={{
          fontSize: "1.5rem",
          fontWeight: "800",
          color: C.textPrimary,
          margin: 0,
          lineHeight: "1",
        }}
        dir="ltr"
      >
        {value}
      </p>
    </div>
  );
}

function ExportButton({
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
        gap: "0.5rem",
        padding: "0.75rem 1.1rem",
        borderRadius: "10px",
        fontWeight: "800",
        fontSize: "0.82rem",
        border: `2px solid ${color}`,
        backgroundColor: `${color}15`,
        color: color,
        cursor: "pointer",
        fontFamily: "'IBM Plex Sans Arabic', sans-serif",
      }}
    >
      {icon}
      {label}
    </button>
  );
}

function Section({
  title,
  icon,
  children,
}: {
  title: string;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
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
          gap: "0.5rem",
        }}
      >
        <span style={{ color: C.gold }}>{icon}</span>
        {title}
      </h3>
      <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
        {children}
      </div>
    </div>
  );
}

function InfoRowCustom({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: "0.5rem",
        padding: "0.5rem 0",
        borderBottom: `1px solid ${C.borderLight}`,
      }}
    >
      <span
        style={{
          color: C.textMuted,
          fontWeight: "700",
          fontSize: "0.78rem",
        }}
      >
        {label}
      </span>
      <span
        style={{
          color: C.textPrimary,
          fontWeight: "700",
          fontSize: "0.82rem",
        }}
      >
        {value}
      </span>
    </div>
  );
}