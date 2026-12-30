"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "./icons";
import { useAuth } from "../lib/auth-context";
import { useT } from "../lib/i18n/LocaleProvider";

// ---------- Brand mark ----------
export const BrandMark = ({ size = 38 }) => (
  <div className="brand-mark" style={{ width: size, height: size }}>
    <svg width={size * 0.6} height={size * 0.6} viewBox="0 0 24 24" fill="none">
      <path d="M19 4c-7 0-13 6-13 13v3h3c7 0 13-6 13-13V4Z" fill="white" opacity="0.95" />
      <path d="M16 8 5 19" stroke="#1c2eff" strokeWidth="2" strokeLinecap="round" />
      <path d="M14 14H8" stroke="#1c2eff" strokeWidth="2" strokeLinecap="round" />
    </svg>
  </div>
);

export const Brand = () => {
  const t = useT();
  return (
  <Link href="/" className="brand" style={{ textDecoration: "none" }}>
    <BrandMark />
    <div className="brand-text">
      <div className="brand-name">Do<span className="accent">Thesis</span></div>
      <div className="brand-tag">{t("shell.tagline")}</div>
    </div>
  </Link>
  );
};

// ---------- Sidebar ----------
// Billing/Affiliate intentionally omitted per MVP spec — re-add when billing lands.
const NAV_ITEMS = [
  { href: "/", labelKey: "nav.dashboard", icon: "home" },
  // Wizard retired 2026-05-27 — chat UI is the primary entry point now.
  { href: "/chat", labelKey: "app.shell.newThesis", icon: "plus", badge: "AI" },
];

export const Sidebar = () => {
  const path = usePathname();
  const t = useT();
  return (
    <aside className="sidebar">
      <Brand />
      <nav className="nav">
        <div className="nav-section">{t("nav.workspace")}</div>
        {NAV_ITEMS.map((n) => {
          const active = n.href === "/" ? path === "/" : path.startsWith(n.href);
          return (
            <Link key={n.href} href={n.href} className={`nav-item ${active ? "active" : ""}`}>
              <Icon name={n.icon} className="nav-icon" />
              <span>{t(n.labelKey)}</span>
              {n.badge && <span className="nav-badge">{n.badge}</span>}
            </Link>
          );
        })}
      </nav>
      <HelpCard />
    </aside>
  );
};

const HelpCard = () => {
  const t = useT();
  return (
  <div className="helpcard">
    <div className="q">?</div>
    <h4>{t("app.shell.helpTitle")}</h4>
    <p>{t("app.shell.helpBody")}</p>
    <a
      className="help-btn primary"
      href="https://github.com/federicodeponte/dothesis#readme"
      target="_blank"
      rel="noreferrer"
    >
      {t("app.shell.helpCenter")}
    </a>
    <a className="help-btn" href="mailto:cao.nguyen@wele-learn.com?subject=DoThesis%20help">
      {t("app.shell.coach")}
    </a>
  </div>
  );
};

// ---------- Topbar ----------
export const Topbar = ({ crumbs = [], rightExtra }) => {
  const { user, logout } = useAuth();
  const t = useT();
  const initials = (user?.email || "?").slice(0, 2).toUpperCase();
  return (
    <div className="topbar">
      <div className="topbar-left">
        {crumbs.map((c, i) => (
          <span key={i} style={{ display: "inline-flex", alignItems: "center", gap: 12 }}>
            <span className={i === crumbs.length - 1 ? "crumb-current" : ""}>{c}</span>
            {i < crumbs.length - 1 && <Icon name="chevron-right" size={14} stroke={2} />}
          </span>
        ))}
      </div>
      <div className="topbar-right">
        {rightExtra}
        <button className="iconbtn" aria-label={t("app.shell.notifications")} type="button">
          <Icon name="bell" />
        </button>
        {user && (
          <div className="user-chip">
            <div className="user-avatar">{initials}</div>
            <div className="user-meta">
              <div className="user-name">{user.email.split("@")[0]}</div>
              <div className="user-email">{user.email}</div>
            </div>
            <button
              className="iconbtn"
              style={{ width: 32, height: 32, marginLeft: 4 }}
              aria-label={t("shell.signOut")}
              onClick={logout}
              type="button"
            >
              <Icon name="logout" size={14} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

// ---------- Reusable building blocks ----------
export const Badge = ({ status, children }) => {
  const t = useT();
  const map = {
    running: { cls: "run", label: t("app.shell.badgeRunning") },
    pause: { cls: "pause", label: t("app.shell.badgePaused") },
    ok: { cls: "ok", label: t("app.shell.badgeVerified") },
    done: { cls: "ok", label: t("app.shell.badgeDone") },
    failed: { cls: "stop", label: t("app.shell.badgeFailed") },
    stop: { cls: "stop", label: t("app.shell.badgeStopped") },
    queued: { cls: "idle", label: t("app.shell.badgeQueued") },
  };
  const def = map[status] || { cls: "idle", label: status };
  return (
    <span className={`badge ${def.cls}`}>
      {status === "running" && <span className="pulse" />}
      {children || def.label}
    </span>
  );
};

export const Card = ({ title, subtitle, action, children, padded = true, className = "" }) => (
  <div className={`card ${className}`}>
    {(title || action) && (
      <div className="card-header">
        <div>
          {title && <div className="section-title">{title}</div>}
          {subtitle && (
            <div style={{ fontSize: 13, color: "var(--ink-500)", marginTop: 4 }}>{subtitle}</div>
          )}
        </div>
        {action}
      </div>
    )}
    <div className={padded ? "card-body" : ""}>{children}</div>
  </div>
);

export const ProgressBar = ({ value, color = "var(--blue-600)", track = "var(--ink-100)", height = 8 }) => (
  <div style={{ width: "100%", background: track, borderRadius: 999, height, overflow: "hidden" }}>
    <div
      style={{
        width: `${Math.max(0, Math.min(1, value || 0)) * 100}%`,
        height: "100%",
        background: color,
        borderRadius: 999,
        transition: "width 0.5s ease",
      }}
    />
  </div>
);

export const KPI = ({ label, value, sub, accent }) => (
  <div
    style={{
      padding: "18px 20px",
      border: "1px solid var(--ink-100)",
      borderRadius: 14,
      background: "var(--paper)",
      display: "flex",
      flexDirection: "column",
      gap: 6,
    }}
  >
    <div
      style={{
        fontSize: 11,
        letterSpacing: "0.12em",
        textTransform: "uppercase",
        color: "var(--ink-400)",
        fontWeight: 700,
      }}
    >
      {label}
    </div>
    <div
      style={{
        fontSize: 26,
        fontWeight: 800,
        color: accent || "var(--ink-900)",
        letterSpacing: "-0.02em",
        lineHeight: 1.05,
      }}
    >
      {value}
    </div>
    {sub && <div style={{ fontSize: 12, color: "var(--ink-500)", fontWeight: 500 }}>{sub}</div>}
  </div>
);

// Doc-centered spinner used in AgentRun
export const Spinner = ({ size = 14 }) => (
  <span
    style={{
      width: size,
      height: size,
      borderRadius: 999,
      border: "2px solid var(--blue-100)",
      borderTopColor: "var(--blue-600)",
      animation: "spin 0.8s linear infinite",
      display: "inline-block",
    }}
  >
    <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
  </span>
);
