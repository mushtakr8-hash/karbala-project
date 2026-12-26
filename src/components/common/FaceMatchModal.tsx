import { useState, useRef, useEffect } from "react";
import { Camera, Upload, Search, X, RefreshCw } from "lucide-react";
import type { Case } from "../../types";
import Human from "@vladmandic/human"; // ⚡ المكتبة الجديدة
import imageCompression from "browser-image-compression";

// ⚡ إعدادات Human (دقة عالية + وصف الوجه)
const config = {
  backend: "webgl",
  modelBasePath: "/models", // ⚠️ تأكد من تغيير هذا المسار إذا لزم الأمر
  face: {
    enabled: true,
    detector: { rotation: true },
    description: { enabled: true }, // ⚡ هذا هو اللي يستخرج البصمة (1024 رقم)
    iris: { enabled: false },
    emotion: { enabled: false },
    antispoof: { enabled: false },
    liveness: { enabled: false },
  },
  body: { enabled: false },
  hand: { enabled: false },
  object: { enabled: false },
  gesture: { enabled: false },
};

const human = new Human(config);

interface FaceMatchModalProps {
  isOpen: boolean;
  onClose: () => void;
  allCases: Case[];
}

export default function FaceMatchModal({ isOpen, onClose, allCases }: FaceMatchModalProps) {
  const [image, setImage] = useState<string | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [progress, setProgress] = useState(100);
  const [results, setResults] = useState<Case[] | null>(null);
  const [isModelLoading, setIsModelLoading] = useState(true);
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isCameraOn, setIsCameraOn] = useState(false);

  // ⚡ تحميل النماذج عند فتح النافذة
  useEffect(() => {
    const loadModels = async () => {
      try {
        await human.load();
        await human.warmup();
        setIsModelLoading(false);
      } catch (error) {
        console.error("Error loading Human models:", error);
        alert("فشل في تحميل نماذج الذكاء الاصطناعي. تأكد من وجود مجلد models في public.");
      }
    };
    
    if (isOpen) {
      loadModels();
    } else {
      stopCamera();
      setImage(null);
      setResults(null);
      setProgress(100);
    }
  }, [isOpen]);


       const startCamera = async () => {
    try {
      // ⚡ نطلب الكاميرا الخلفية على الموبايل
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
      });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        setIsCameraOn(true);
      }
    } catch (err: any) {
      console.error("Camera error:", err);
      // ⚡ رسالة أوضح للمستخدم
      if (err.name === "NotAllowedError") {
        alert("⚠️ يجب السماح بالوصول للكاميرا من إعدادات المتصفح");
      } else if (err.name === "NotFoundError") {
        alert("⚠️ لا توجد كاميرا متاحة على هذا الجهاز");
      } else {
        alert("⚠️ تعذر فتح الكاميرا: " + err.message);
      }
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

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      try {
        const compressedFile = await imageCompression(file, {
          maxSizeMB: 0.3,
          maxWidthOrHeight: 1024,
          useWebWorker: false,
        });
        const reader = new FileReader();
        reader.onload = (event) => setImage(event.target?.result as string);
        reader.readAsDataURL(compressedFile);
      } catch (err) {
        console.error("Compression error:", err);
        alert("فشل في قراءة الصورة، جرب صورة أخرى.");
      }
    }
  };

  const handleSearch = async () => {
    if (!image) return;
    setIsSearching(true);
    setResults(null);
    setProgress(100);

    const countdownInterval = setInterval(() => {
      setProgress((prev) => {
        if (prev <= 75) {
          clearInterval(countdownInterval);
          return 75;
        }
        return prev - 1;
      });
    }, 30);

    try {
      // 1. استخراج بصمة الوجه من الصورة المرفوعة
      const imgElement = new Image();
      imgElement.src = image;
      await new Promise((resolve) => (imgElement.onload = resolve));

      const result = await human.detect(imgElement);
      
      // إذا لم يتم العثور على وجه
      if (!result.face || result.face.length === 0 || !result.face[0].embedding) {
        clearInterval(countdownInterval);
        setProgress(75);
        setTimeout(() => {
          setResults([]);
          setIsSearching(false);
        }, 500);
        return;
      }

      const uploadedDescriptor = result.face[0].embedding; // ⚡ بصمة 1024 رقم

      // 2. مقارنة البصمة مع كل الحالات
      // ⚡ فلترة ذكية: نبحث فقط في حالات الأشخاص اللي عندها صور
      const validCases = allCases.filter((c) => c.photoDataUrl && c.category === "person");
      const matches: { caseData: Case; similarity: number }[] = [];

      for (const c of validCases) {
        try {
          const caseImg = new Image();
          caseImg.src = c.photoDataUrl!;
          await new Promise((resolve) => (caseImg.onload = resolve));

          const caseResult = await human.detect(caseImg);

          if (caseResult.face && caseResult.face.length > 0 && caseResult.face[0].embedding) {
            // ⚡ حساب التشابه باستخدام Human
            const similarity = human.match.similarity(uploadedDescriptor, caseResult.face[0].embedding);
            matches.push({ caseData: c, similarity });
          }
        } catch (err) {
          console.warn("Error processing case:", c.id, err);
        }
      }

      // 3. ترتيب النتائج (الأعلى تشابهاً أولاً)
      // Human يعطي نسبة من 0 إلى 1. نعرض فقط اللي تشابههم 0.5 أو أكثر
      const finalResults = matches
        .filter((m) => m.similarity > 0.55) // ⚡ رفعنا العتبة عشان نمنع المطابقات الخاطئة // ⚡ عتبة التشابه (قابلة للتعديل)
        .sort((a, b) => b.similarity - a.similarity)
        .map((m) => m.caseData);

      // طباعة النتائج في الكونسول للتشخيص
      matches.forEach(m => {
        console.log(`Case: ${m.caseData.fullName || m.caseData.caseNumber}, Similarity: ${m.similarity.toFixed(3)}`);
      });

      clearInterval(countdownInterval);
      setProgress(75);
      
      setTimeout(() => {
        setResults(finalResults);
        setIsSearching(false);
      }, 500);

    } catch (error) {
      console.error("Search error:", error);
      clearInterval(countdownInterval);
      setProgress(75);
      setResults([]);
      setIsSearching(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div style={{ position: "fixed", inset: 0, backgroundColor: "rgba(0,0,0,0.8)", zIndex: 999999, display: "flex", alignItems: "center", justifyContent: "center", padding: "1rem", direction: "rtl" }}>
      <div style={{ backgroundColor: "var(--bg-card)", borderRadius: "16px", width: "100%", maxWidth: "600px", maxHeight: "90vh", display: "flex", flexDirection: "column", overflow: "hidden", border: "1px solid var(--border)" }}>
        
        <div style={{ padding: "1rem", borderBottom: "1px solid var(--border)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <h2 style={{ margin: 0, fontSize: "1.2rem", color: "var(--text-primary)", display: "flex", alignItems: "center", gap: "0.5rem" }}>
            <Search size={20} color="var(--gold)" />
            المطابقة الذكية (الوجه)
          </h2>
          <button onClick={onClose} style={{ background: "none", border: "none", cursor: "pointer", color: "var(--danger)" }}><X size={24} /></button>
        </div>

        <div style={{ padding: "1rem", overflowY: "auto", flex: 1 }}>
          
          {isModelLoading && (
            <div style={{ textAlign: "center", padding: "2rem", color: "var(--gold)", fontWeight: "bold" }}>
              جارٍ تحميل نماذج الذكاء الاصطناعي...
            </div>
          )}

          {!isModelLoading && (
            <>
              {!image && !isCameraOn && (
                <button onClick={startCamera} style={{ flex: 1, padding: "1rem", borderRadius: "12px", border: "2px dashed var(--border)", background: "var(--bg-input)", color: "var(--text-primary)", cursor: "pointer", display: "flex", flexDirection: "column", alignItems: "center", gap: "0.5rem" }}>
                  <button onClick={startCamera} style={{ flex: 1, padding: "1rem", borderRadius: "12px", border: "2px dashed var(--border)", background: "var(--bg-input)", color: "var(--text-primary)", cursor: "pointer", display: "flex", flexDirection: "column", alignItems: "center", gap: "0.5rem" }}>
                    <Camera size={32} color="var(--gold)" />
                    التقاط صورة
                  </button>
                  <button onClick={() => fileInputRef.current?.click()} style={{ flex: 1, padding: "1rem", borderRadius: "12px", border: "2px dashed var(--border)", background: "var(--bg-input)", color: "var(--text-primary)", cursor: "pointer", display: "flex", flexDirection: "column", alignItems: "center", gap: "0.5rem" }}>
                    <Upload size={32} color="var(--gold)" />
                    رفع من الاستديو
                  </button>
                  <input type="file" accept="image/*" ref={fileInputRef} onChange={handleFileUpload} style={{ display: "none" }} />
                  <input
  type="file"
  accept="image/*"
  capture="environment"
  ref={cameraInputRef}
  onChange={handleFileUpload}
  style={{ display: "none" }}
/>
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
                  <button onClick={() => { setImage(null); setResults(null); setProgress(100); }} style={{ background: "none", border: "none", color: "var(--info)", cursor: "pointer", display: "flex", alignItems: "center", gap: "0.3rem", fontSize: "0.9rem" }}>
                    <RefreshCw size={16} /> تغيير الصورة
                  </button>
                </div>
              )}

              {image && !results && (
                <div style={{ marginTop: "2rem", background: "var(--bg-input)", padding: "1rem", borderRadius: "12px" }}>
                  {isSearching ? (
                    <div style={{ textAlign: "center", padding: "1rem" }}>
                      <div style={{ fontSize: "3rem", fontWeight: "bold", color: "var(--gold)", marginBottom: "0.5rem" }}>
                        {progress}
                      </div>
                      <p style={{ color: "var(--text-primary)", fontWeight: "bold" }}>جارٍ البحث عن مطابقة...</p>
                    </div>
                  ) : (
                    <button onClick={handleSearch} style={{ width: "100%", padding: "0.8rem", borderRadius: "8px", background: "var(--gold)", color: "#000", border: "none", cursor: "pointer", fontWeight: "bold", fontSize: "1rem", display: "flex", justifyContent: "center", alignItems: "center", gap: "0.5rem" }}>
                      <Search size={18} /> ابدأ المطابقة
                    </button>
                  )}
                </div>
              )}

              {results && (
                <div style={{ marginTop: "1.5rem" }}>
                  <h3 style={{ fontSize: "1rem", color: "var(--text-primary)", marginBottom: "1rem" }}>النتائج ({results.length})</h3>
                  {results.length === 0 ? (
                    <div style={{ textAlign: "center", padding: "2rem", background: "var(--bg-input)", borderRadius: "12px", border: "1px solid var(--border)" }}>
                      <p style={{ color: "var(--danger)", fontWeight: "bold", fontSize: "1.1rem", margin: 0 }}>حالة غير موجودة</p>
                      <p style={{ color: "var(--text-muted)", fontSize: "0.85rem", marginTop: "0.5rem" }}>لم نتمكن من العثور على تطابق بنسبة كافية في النظام.</p>
                    </div>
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
                  <button onClick={() => { setResults(null); setProgress(100); }} style={{ marginTop: "1rem", width: "100%", padding: "0.6rem", borderRadius: "8px", border: "1px solid var(--border)", background: "transparent", color: "var(--text-primary)", cursor: "pointer" }}>بحث جديد</button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}