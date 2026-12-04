import { createRoot } from "react-dom/client";
import App from "./App";
import { loadCatalog } from "./data/catalog";
import "./index.css";

void loadCatalog();

createRoot(document.getElementById("root")!).render(<App />);
