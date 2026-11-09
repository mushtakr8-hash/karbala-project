import Human from "@vladmandic/human";

// ⚡ تحميل النموذج في الخلفية عشان ما يعلق التطبيق عند فتح نافذة المطابقة
const humanBg = new Human({ 
  backend: "webgl", 
  modelBasePath: "/models", 
  face: { enabled: true, description: { enabled: true } } 
});
humanBg.load().catch(console.error);

import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
);