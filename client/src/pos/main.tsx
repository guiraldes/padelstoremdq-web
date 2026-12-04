import { createRoot } from "react-dom/client";
import PosApp from "./PosApp";
import { applyStoredTheme } from "../admin/ThemeSwitch";
import "../admin/admin.css";

applyStoredTheme();

createRoot(document.getElementById("pos-root")!).render(<PosApp />);
