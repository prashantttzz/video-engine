import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@/index.css";
import App from "@/App";

createRoot(document.getElementById("root")!).render(<StrictMode><App /></StrictMode>);
if ("serviceWorker" in navigator && !location.search.includes("demo")) navigator.serviceWorker.register("/app/sw.js", { scope: "/app/" }).catch(() => undefined);
