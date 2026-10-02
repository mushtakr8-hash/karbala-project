import { queueUserStatus } from "../offline/sync";
import { saveLocationLocal } from "../offline/db";

const LOCATION_INTERVAL_MS = 5 * 60 * 1000; // 5 دقائق

let intervalId: number | null = null;
let currentAgentCode: string | null = null;
let lastPillar: number | undefined = undefined;

/**
 * بدء إرسال الموقع التلقائي
 */
export function startAutoLocation(
  agentCode: string,
  pillar?: number
): void {
  // إذا كان يعمل بالفعل، توقف أولاً
  stopAutoLocation();

  currentAgentCode = agentCode;
  lastPillar = pillar;

  console.log(`📍 بدء إرسال الموقع التلقائي كل 5 دقائق للعنصر ${agentCode}`);

  // إرسال فوري عند البدء
  sendLocationNow();

  // ثم كل 5 دقائق
  intervalId = window.setInterval(() => {
    sendLocationNow();
  }, LOCATION_INTERVAL_MS);
}

/**
 * إيقاف إرسال الموقع
 */
export function stopAutoLocation(): void {
  if (intervalId !== null) {
    clearInterval(intervalId);
    intervalId = null;
    console.log("🛑 إيقاف إرسال الموقع التلقائي");
  }
  currentAgentCode = null;
  lastPillar = undefined;
}

/**
 * تحديث رقم العمود
 */
export function updateAutoLocationPillar(pillar: number): void {
  lastPillar = pillar;
}

/**
 * إرسال الموقع مرة واحدة
 */
export async function sendLocationNow(
  onSuccess?: (lat: number, lng: number) => void
): Promise<void> {
  if (!currentAgentCode) return;

  if (!navigator.geolocation) {
    console.warn("GPS غير مدعوم");
    return;
  }

  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const location = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          pillar: lastPillar,
          at: Date.now(),
        };

        try {
          // حفظ محلي
          await saveLocationLocal(currentAgentCode!, location);

          // مزامنة مع Firebase
          await queueUserStatus(currentAgentCode!, "online", location);

          console.log(
            `✅ تم إرسال الموقع: ${location.lat.toFixed(4)}, ${location.lng.toFixed(4)}`
          );

          if (onSuccess) {
            onSuccess(location.lat, location.lng);
          }
        } catch (err) {
          console.error("خطأ في إرسال الموقع:", err);
        }
        resolve();
      },
      (error) => {
        console.warn("GPS error:", error.message);
        resolve();
      },
      {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 30000,
      }
    );
  });
}

/**
 * الحصول على إحداثيات حالياً (بدون إرسال)
 */
export async function getCurrentCoords(): Promise<{
  lat: number;
  lng: number;
} | null> {
  if (!navigator.geolocation) return null;

  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (pos) =>
        resolve({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        }),
      () => resolve(null),
      { enableHighAccuracy: true, timeout: 10000 }
    );
  });
}

/**
 * هل التتبع نشط؟
 */
export function isAutoLocationActive(): boolean {
  return intervalId !== null;
}