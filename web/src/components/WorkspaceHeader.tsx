import { useEffect, useState } from "react";
import {
  BriefcaseBusiness, LogOut, Moon, Pause, Play, Send, Settings2, Sun, UserRound,
} from "lucide-react";
import type { AppStatus } from "../types";

const sections = [
  { key: "profile", title: "Profile & CVs", icon: UserRound },
  { key: "vacancies", title: "Vacancies", icon: BriefcaseBusiness },
  { key: "applications", title: "Applications", icon: Send },
  { key: "settings", title: "Settings", icon: Settings2 },
] as const;

export type ActiveSection = (typeof sections)[number]["key"];

interface HeaderProps {
  section: ActiveSection;
  status: AppStatus | null;
  counts: { vacancies: number; applications: number };
  workerBusy: boolean;
  onNavigate: (section: ActiveSection) => void;
  onToggleWorker: () => void;
  onExit: () => void;
}

function ThemeSwitch() {
  const [dark, setDark] = useState(() =>
    getComputedStyle(document.documentElement).colorScheme === "dark"
  );
  useEffect(() => {
    const preference = window.matchMedia("(prefers-color-scheme: dark)");
    const followSystem = () => {
      if (!document.documentElement.dataset.theme) setDark(preference.matches);
    };
    preference.addEventListener("change", followSystem);
    return () => preference.removeEventListener("change", followSystem);
  }, []);

  function toggleTheme() {
    const theme = dark ? "light" : "dark";
    document.documentElement.dataset.theme = theme;
    setDark(!dark);
    try {
      localStorage.setItem("rolerelay-theme", theme);
    } catch {
      // The theme still works for this session if browser storage is disabled.
    }
  }
  const label = dark ? "Switch to light mode" : "Switch to dark mode";
  return (
    <button type="button" className="icon-button" onClick={toggleTheme} title={label} aria-label={label}>
      {dark ? <Sun /> : <Moon />}
    </button>
  );
}

export function WorkspaceHeader({
  section, status, counts, workerBusy, onNavigate, onToggleWorker, onExit,
}: HeaderProps) {
  const paused = status?.worker.paused;
  const workerAction = paused ? "Resume worker" : "Pause worker";
  return (
    <header className="topbar">
      <div className="topbar-inner">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true" />
          RoleRelay
        </div>
        <nav className="section-nav" aria-label="Workspace sections">
          {sections.map(({ key, title, icon: Icon }) => (
            <button
              key={key}
              type="button"
              className="nav-item"
              aria-current={key === section ? "page" : undefined}
              onClick={() => onNavigate(key)}
            >
              <Icon />
              {title}
              {(key === "vacancies" || key === "applications") && (
                <span className="nav-count">{counts[key]}</span>
              )}
            </button>
          ))}
        </nav>
        <div className="topbar-controls">
          {status && (
            <button
              type="button"
              className={`worker-button ${paused ? "is-paused" : ""}`}
              title={workerAction}
              aria-label={`Worker ${paused ? "paused" : "running"}. ${workerAction}`}
              onClick={onToggleWorker}
              disabled={workerBusy}
            >
              <span className="status-dot" />
              <span>Worker {paused ? "paused" : "running"}</span>
              {paused ? <Play /> : <Pause />}
            </button>
          )}
          <ThemeSwitch />
          <button type="button" className="icon-button exit" aria-label="Exit RoleRelay" title="Exit RoleRelay" onClick={onExit}>
            <LogOut /> <span>Exit</span>
          </button>
        </div>
      </div>
    </header>
  );
}
