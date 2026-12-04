import { createRoot } from "react-dom/client";
import AdminApp from "./AdminApp";
import { applyStoredTheme } from "./ThemeSwitch";
import "./admin.css";

applyStoredTheme();

createRoot(document.getElementById("admin-root")!).render(<AdminApp />);
