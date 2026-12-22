import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "@fontsource/be-vietnam-pro/400.css";
import "@fontsource/be-vietnam-pro/500.css";
import "@fontsource/be-vietnam-pro/600.css";
import "@fontsource/be-vietnam-pro/700.css";
import "@fontsource/be-vietnam-pro/800.css";
import "@fontsource/plus-jakarta-sans/400.css";
import "@fontsource/plus-jakarta-sans/500.css";
import "@fontsource/plus-jakarta-sans/600.css";
import "@fontsource/plus-jakarta-sans/700.css";
import "@fontsource/plus-jakarta-sans/800.css";
import "./styles.css";
import "./design.css";
import "./student-level.css";
import "./garden.css";
import "./portrait-navigation.css";
import "./forest-theme.css";
import "./learning-journey.css";
import "./login.css";
import "./workspace-tabs.css";
import "./ui-refinement.css";
import "./action-buttons.css";
import "./mobile-density.css";
import "./app-polish.css";
import "./redesign.css";
import "./learning-feedback.css";
import "./workspace-clarity.css";
import "./motion.css";
import "./refresh.css";
import "./greenedu-icons.css";
import "katex/dist/katex.min.css";
import "./formula.css";
import "./zeno-theme.css";
import "./studio.css";
import { installMotionInput } from "./motion";

installMotionInput();

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
