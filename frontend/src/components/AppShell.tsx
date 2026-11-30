import { useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { AccessControl, AdminAccess } from "./Access";
import { Icon } from "./icons";

const networkTabs = [
  ["/", "Devices"], ["/analytics", "Performance"], ["/topology", "Topology"], ["/overview", "Activity"],
];
const diagnosticTabs = [["/diagnostics", "Recommendations"], ["/security", "Service checks"]];

function ThemeToggle() {
  const [dark, setDark] = useState(() => document.documentElement.dataset.theme === "dark");
  const label = dark ? "Switch to light mode" : "Switch to dark mode";
  return (
    <button type="button" className="theme-toggle" aria-label={label} title={label} onClick={() => {
      const theme = dark ? "light" : "dark";
      document.documentElement.dataset.theme = theme;
      try { localStorage.setItem("netpulse.theme", theme); } catch {}
      setDark(!dark);
    }}>
      <Icon name={dark ? "sun" : "moon"} className="h-5 w-5" />
    </button>
  );
}

export default function AppShell() {
  const { pathname } = useLocation();
  const [admin, setAdmin] = useState(false);
  const diagnostics = /^\/(diagnostics|security)(\/|$)/.test(pathname);
  const reports = pathname === "/reports";
  const network = !diagnostics && !reports && pathname !== "/settings";
  const inventory = pathname === "/" || pathname.startsWith("/devices") || pathname === "/discovery";

  return (
    <AdminAccess.Provider value={admin}>
      <a href="#main-content" className="skip-link">Skip to content</a>
      <header className="masthead">
        <div className="masthead-inner">
          <NavLink to="/" className="product">
            <span className="product-mark"><Icon name="pulse" /></span>
            <span>Net<span className="product-accent">Pulse</span></span>
          </NavLink>
          <nav className="primary-nav" aria-label="Main navigation">
            <NavLink to="/" end className={network ? "current" : ""}><Icon name="topology" />Network</NavLink>
            <NavLink to="/diagnostics" className={diagnostics ? "current" : ""}><Icon name="diagnostics" />Diagnostics</NavLink>
            <NavLink to="/reports" className={reports ? "current" : ""}><Icon name="reports" />Reports</NavLink>
          </nav>
          <div className="account-actions">
            <span>{admin ? "Administrator" : "Read only"}</span>
            <ThemeToggle />
            <AccessControl admin={admin} change={setAdmin} />
          </div>
        </div>
      </header>
      {(network || diagnostics) && (
        <div className="section-nav">
          <nav aria-label={network ? "Network views" : "Diagnostic views"}>
            {(network ? networkTabs : diagnosticTabs).map(([url, label]) => (
              <NavLink key={url} to={url} end className={({ isActive }) =>
                isActive || (url === "/" && inventory) ? "current" : ""}>{label}</NavLink>
            ))}
          </nav>
        </div>
      )}
      <main id="main-content" className="content"><Outlet /></main>
      <footer className="workspace-footer"><NavLink to="/settings"><Icon name="settings" className="h-4 w-4" />Settings</NavLink></footer>
    </AdminAccess.Provider>
  );
}
