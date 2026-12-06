import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import "@fontsource/source-sans-3/latin-400.css";
import "@fontsource/source-sans-3/latin-600.css";
import "@fontsource/fraunces/latin-500.css";
import "./index.css";
import { App } from "./App";
import { HelpProvider } from "./components/Help";
import { SessionProvider } from "./lib/session";

document.getElementById("no-js-help")?.remove();

createRoot(document.getElementById("root")!).render(
  <BrowserRouter>
    <SessionProvider>
      <HelpProvider>
        <App />
      </HelpProvider>
    </SessionProvider>
  </BrowserRouter>,
);
