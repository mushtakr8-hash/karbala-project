import { queueUserStatus } from "../offline/sync";
import { saveLocationLocal } from "../offline/db";

const LOCATION_INTERVAL_MS = 60 * 1000; // دقيقة واحدة

let intervalId: number | null = null;
let currentAgentCode: string | null = null;
let lastPillar: number | undefined = undefined;

export function startAutoLocation(
  agentCode: string,
  pillar?: number
): void {
  stopAutoLocation();

  currentAgentCode = agentCode;
  lastPillar = pillar;

  console.log(`📍 بدء إرسال الموقع التلقائي كل دقيقة للعنصر ${agentCode}`);

  sendLocationNow();

  intervalId = window.setInterval(() => {
    sendLocationNow();
  }, LOCATION_INTERVAL_MS);
}

export function stopAutoLocation(): void {
  if (intervalId !== null) {
    clearInterval(intervalId);
    intervalId = null;
    console.log("🛑 إيقاف إرسال الموقع التلقائي");
  }
  currentAgentCode = null;
  lastPillar = undefined;
}

export function updateAutoLocationPillar(pillar: number): void {
  lastPillar = pillar;
}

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
          await saveLocationLocal(currentAgentCode!, location);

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

export function isAutoLocationActive(): boolean {
  return intervalId !== null;
}