import { useState, useRef, useEffect } from "react";
import { Camera, Upload, Search, X, RefreshCw } from "lucide-react";
import type { Case } from "../../types";
// import * as faceapi from 'face-api.js'; // سيتم تفعيلها لاحقاً عند ربط الموديل

interface FaceMatchModalProps {
  isOpen: boolean;
  onClose: () => void;
  allCases: Case[];
}

export default function FaceMatchModal({ isOpen, onClose, allCases }: FaceMatchModalProps) {
  const [image, setImage] = useState<string | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [threshold, setThreshold] = useState(60); // السلايدر (0-100)
  const [results, setResults] = useState<Case[] | null>(null);
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isCameraOn, setIsCameraOn] = useState(false);

  // إيقاف الكاميرا عند إغلاق النافذة
  useEffect(() => {
    if (!isOpen) {
      stopCamera();
      setImage(null);
      setResults(null);
    }
  }, [isOpen]);

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        setIsCameraOn(true);
      }
    } catch (err) {
      alert("لا يمكن الوصول للكاميرا. تأكد من إعطاء الصلاحيات.");
    }
  };

  const stopCamera = () => {
    if (videoRef.current && videoRef.current.srcObject) {
      const stream = videoRef.current.srcObject as MediaStream;
      stream.getTracks().forEach((track) => track.stop());
      videoRef.current.srcObject = null;
    }
    setIsCameraOn(false);
  };

  const capturePhoto = () => {
    if (videoRef.current) {
      const canvas = document.createElement("canvas");
      canvas.width = videoRef.current.videoWidth;
      canvas.height = videoRef.current.videoHeight;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.drawImage(videoRef.current, 0, 0);
        setImage(canvas.toDataURL("image/jpeg"));
        stopCamera();
      }
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => setImage(event.target?.result as string);
      reader.readAsDataURL(file);
    }
  };

  const handleSearch = async () => {
    if (!image) return;
    setIsSearching(true);
    setResults(null);

    // ⚠️ ملاحظة: هذا محاكاة للبحث. لاحقاً سنربط face-api.js هنا.
    setTimeout(() => {
      // فلترة تجريبية: نعرض الحالات اللي عندها صور فقط لتجربة الواجهة
      const validCases = allCases.filter((c) => c.photoDataUrl);
      
      // محاكاة نسبة تشابه عشوائية للعرض
      const mockResults = validCases
        .map(c => ({ ...c, mockScore: Math.floor(Math.random() * 40) + 60 })) // 60% إلى 100%
        .filter(c => c.mockScore >= threshold)
        .sort((a, b) => b.mockScore - a.mockScore);

      setResults(mockResults as Case[]);
      setIsSearching(false);
    }, 2000);
  };

  if (!isOpen) return null;

  return (
    <div style={{ position: "fixed", inset: 0, backgroundColor: "rgba(0,0,0,0.8)", zIndex: 999999, display: "flex", alignItems: "center", justifyContent: "center", padding: "1rem", direction: "rtl" }}>
      <div style={{ backgroundColor: "var(--bg-card)", borderRadius: "16px", width: "100%", maxWidth: "600px", maxHeight: "90vh", display: "flex", flexDirection: "column", overflow: "hidden", border: "1px solid var(--border)" }}>
        
        {/* الرأس */}
        <div style={{ padding: "1rem", borderBottom: "1px solid var(--border)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <h2 style={{ margin: 0, fontSize: "1.2rem", color: "var(--text-primary)", display: "flex", alignItems: "center", gap: "0.5rem" }}>
            <Search size={20} color="var(--gold)" />
            المطابقة الذكية (الوجه)
          </h2>
          <button onClick={onClose} style={{ background: "none", border: "none", cursor: "pointer", color: "var(--danger)" }}><X size={24} /></button>
        </div>

        {/* المحتوى */}
        <div style={{ padding: "1rem", overflowY: "auto", flex: 1 }}>
          
          {/* منطقة الصورة */}
          {!image && !isCameraOn && (
            <div style={{ display: "flex", gap: "1rem", justifyContent: "center", padding: "2rem 0" }}>
              <button onClick={startCamera} style={{ flex: 1, padding: "1rem", borderRadius: "12px", border: "2px dashed var(--border)", background: "var(--bg-input)", color: "var(--text-primary)", cursor: "pointer", display: "flex", flexDirection: "column", alignItems: "center", gap: "0.5rem" }}>
                <Camera size={32} color="var(--gold)" />
                التقاط صورة
              </button>
              <button onClick={() => fileInputRef.current?.click()} style={{ flex: 1, padding: "1rem", borderRadius: "12px", border: "2px dashed var(--border)", background: "var(--bg-input)", color: "var(--text-primary)", cursor: "pointer", display: "flex", flexDirection: "column", alignItems: "center", gap: "0.5rem" }}>
                <Upload size={32} color="var(--gold)" />
                رفع من الاستديو
              </button>
              <input type="file" accept="image/*" ref={fileInputRef} onChange={handleFileUpload} style={{ display: "none" }} />
            </div>
          )}

          {isCameraOn && (
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "1rem" }}>
              <video ref={videoRef} autoPlay playsInline style={{ width: "100%", maxWidth: "400px", borderRadius: "12px", transform: "scaleX(-1)" }} />
              <div style={{ display: "flex", gap: "1rem" }}>
                <button onClick={capturePhoto} style={{ padding: "0.8rem 2rem", borderRadius: "8px", background: "var(--success)", color: "white", border: "none", cursor: "pointer", fontWeight: "bold" }}>التقاط</button>
                <button onClick={stopCamera} style={{ padding: "0.8rem 2rem", borderRadius: "8px", background: "var(--danger)", color: "white", border: "none", cursor: "pointer", fontWeight: "bold" }}>إلغاء</button>
              </div>
            </div>
          )}

          {image && (
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "1rem" }}>
              <img src={image} alt="مرفوعة" style={{ width: "200px", height: "200px", objectFit: "cover", borderRadius: "12px", border: "2px solid var(--gold)" }} />
              <button onClick={() => { setImage(null); setResults(null); }} style={{ background: "none", border: "none", color: "var(--info)", cursor: "pointer", display: "flex", alignItems: "center", gap: "0.3rem", fontSize: "0.9rem" }}>
                <RefreshCw size={16} /> تغيير الصورة
              </button>
            </div>
          )}

          {/* السلايدر */}
          {image && !results && (
            <div style={{ marginTop: "2rem", background: "var(--bg-input)", padding: "1rem", borderRadius: "12px" }}>
              <label style={{ display: "block", marginBottom: "0.5rem", fontWeight: "bold", color: "var(--text-primary)" }}>
                دقة المطابقة: {threshold}%
              </label>
              <input type="range" min="30" max="99" value={threshold} onChange={(e) => setThreshold(Number(e.target.value))} style={{ width: "100%", accentColor: "var(--gold)" }} />
              <button onClick={handleSearch} disabled={isSearching} style={{ width: "100%", marginTop: "1rem", padding: "0.8rem", borderRadius: "8px", background: "var(--gold)", color: "#000", border: "none", cursor: isSearching ? "not-allowed" : "pointer", fontWeight: "bold", fontSize: "1rem", display: "flex", justifyContent: "center", alignItems: "center", gap: "0.5rem" }}>
                {isSearching ? "جاري البحث..." : <><Search size={18} /> ابدأ المطابقة</>}
              </button>
            </div>
          )}

          {/* النتائج */}
          {results && (
            <div style={{ marginTop: "1.5rem" }}>
              <h3 style={{ fontSize: "1rem", color: "var(--text-primary)", marginBottom: "1rem" }}>النتائج ({results.length})</h3>
              {results.length === 0 ? (
                <p style={{ textAlign: "center", color: "var(--text-muted)", padding: "1rem" }}>لا توجد مطابقات بهذه الدقة. جرب تقليل النسبة.</p>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: "0.8rem" }}>
                  {results.map((c) => (
                    <div key={c.id} style={{ display: "flex", gap: "1rem", background: "var(--bg-input)", padding: "0.8rem", borderRadius: "8px", border: "1px solid var(--success)" }}>
                      <img src={c.photoDataUrl!} alt={c.fullName} style={{ width: "60px", height: "60px", objectFit: "cover", borderRadius: "8px" }} />
                      <div style={{ flex: 1 }}>
                        <div style={{ fontWeight: "bold", color: "var(--text-primary)" }}>{c.fullName || "غير معروف"}</div>
                        <div style={{ fontSize: "0.8rem", color: "var(--text-muted)" }}>رقم الحالة: {c.caseNumber}</div>
                      </div>
                      <div style={{ background: "var(--success)", color: "white", padding: "0.2rem 0.6rem", borderRadius: "99px", fontSize: "0.8rem", fontWeight: "bold", alignSelf: "center" }}>
                        مطابقة
                      </div>
                    </div>
                  ))}
                </div>
              )}
              <button onClick={() => setResults(null)} style={{ marginTop: "1rem", width: "100%", padding: "0.6rem", borderRadius: "8px", border: "1px solid var(--border)", background: "transparent", color: "var(--text-primary)", cursor: "pointer" }}>بحث جديد</button>
            </div>
          )}

        </div>
      </div>
    </div>
  );
}