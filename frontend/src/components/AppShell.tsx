import { useEffect, useRef, useState } from "react";
import { Link, Outlet, useLocation } from "react-router-dom";
import { AccessControl, AdminAccess } from "./Access";
import { Icon, type IconName } from "./icons";
import "./workspace.css";

const destinations: { path: string; title: string; icon: IconName; group: string }[] = [
  { path: "/", title: "Devices", icon: "devices", group: "Network" },
  { path: "/analytics", title: "Performance", icon: "analytics", group: "Network" },
  { path: "/topology", title: "Topology", icon: "topology", group: "Network" },
  { path: "/overview", title: "Activity", icon: "overview", group: "Network" },
  { path: "/discovery", title: "Discovery", icon: "discovery", group: "Network" },
  { path: "/diagnostics", title: "Recommendations", icon: "diagnostics", group: "Diagnostics" },
  { path: "/security", title: "Service checks", icon: "security", group: "Diagnostics" },
  { path: "/reports", title: "Reports", icon: "reports", group: "Workspace" },
  { path: "/settings", title: "Settings", icon: "settings", group: "Workspace" },
];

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
  const current = destinations.find(({ path }) => path === pathname || (path === "/" && /^\/devices(?:\/|$)/.test(pathname)));
  const dialog = useRef<HTMLDialogElement>(null);
  const [query, setQuery] = useState("");
  const matches = destinations.filter(({ group, title }) =>
    (group + " " + title).toLowerCase().includes(query.toLowerCase().trim()));
  function openSwitcher() {
    setQuery("");
    if (!dialog.current?.open) dialog.current?.showModal();
  }
  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k" &&
          !document.querySelector("dialog[open]")) {
        event.preventDefault();
        openSwitcher();
      }
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, []);

  return (
    <AdminAccess.Provider value={admin}>
      <a href="#main-content" className="skip-link">Skip to content</a>
      <div className="console-layout">
        <aside className="console-rail">
          <Link to="/" className="product">
            <span className="product-mark"><Icon name="pulse" /></span>
            <span>Net<span className="product-accent">Pulse</span></span>
          </Link>
          <nav aria-label="Main navigation">
            {["Network", "Diagnostics", "Workspace"].map(group => <section key={group}>
              <h2>{group}</h2>
              {destinations.filter(item => item.group === group).map(item =>
                <Link key={item.path} to={item.path} aria-current={current === item ? "page" : undefined}>
                  <Icon name={item.icon} />{item.title}
                </Link>)}
            </section>)}
          </nav>
        </aside>
        <div className="console-body">
          <header className="console-bar">
            <button type="button" className="console-switch" onClick={openSwitcher}>
              <Icon name="search" /><span>Find a page</span><kbd>Ctrl / ⌘ K</kbd>
            </button>
            <div className="account-actions">
            <span>{admin ? "Administrator" : "Read only"}</span>
            <ThemeToggle />
            <AccessControl admin={admin} change={setAdmin} />
            </div>
          </header>
          <main id="main-content" className="content"><Outlet /></main>
        </div>
      </div>
      <dialog ref={dialog} className="page-switcher" aria-label="Find a page">
        <form onSubmit={event => {
          event.preventDefault();
          dialog.current?.querySelector<HTMLAnchorElement>("nav a")?.click();
        }}>
          <Icon name="search" />
          <input aria-label="Search pages" autoFocus placeholder="Find a page…" value={query}
            onChange={event => setQuery(event.target.value)} />
          <button type="button" aria-label="Close page search" onClick={() => dialog.current?.close()}><Icon name="close" /></button>
        </form>
        <nav aria-label="Matching pages">
          {matches.map(item => <Link key={item.path} to={item.path} onClick={() => dialog.current?.close()}>
            <Icon name={item.icon} /><span>{item.title}</span><small>{item.group}</small>
          </Link>)}
          {!matches.length && <p role="status">No matching pages.</p>}
        </nav>
      </dialog>
    </AdminAccess.Provider>
  );
}
