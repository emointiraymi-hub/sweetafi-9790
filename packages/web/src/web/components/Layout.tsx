import { Link, useLocation } from "wouter";
import {
  LayoutDashboard,
  ShoppingBag,
  Send,
  Settings,
  Zap,
  Cookie,
} from "lucide-react";

const navItems = [
  { href: "/", icon: LayoutDashboard, label: "ダッシュボード" },
  { href: "/products", icon: ShoppingBag, label: "新商品" },
  { href: "/posts", icon: Send, label: "投稿管理" },
  { href: "/settings", icon: Settings, label: "設定" },
];

export function Layout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();

  return (
    <div style={{ display: "flex", minHeight: "100vh" }}>
      {/* Sidebar */}
      <aside
        style={{
          width: 220,
          minHeight: "100vh",
          background: "var(--surface)",
          borderRight: "1px solid var(--border)",
          display: "flex",
          flexDirection: "column",
          position: "fixed",
          top: 0,
          left: 0,
          bottom: 0,
          zIndex: 50,
        }}
      >
        {/* Logo */}
        <div
          style={{
            padding: "24px 20px 20px",
            borderBottom: "1px solid var(--border)",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div
              style={{
                width: 36,
                height: 36,
                borderRadius: 10,
                background: "var(--accent)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Cookie size={20} color="#fff" />
            </div>
            <div>
              <div
                style={{
                  fontWeight: 700,
                  fontSize: 16,
                  color: "var(--text)",
                  lineHeight: 1.2,
                }}
              >
                SweetsBot
              </div>
              <div style={{ fontSize: 10, color: "var(--text-muted)" }}>
                X Auto Poster
              </div>
            </div>
          </div>
        </div>

        {/* Nav */}
        <nav style={{ flex: 1, padding: "16px 12px" }}>
          {navItems.map(({ href, icon: Icon, label }) => {
            const active =
              href === "/" ? location === "/" : location.startsWith(href);
            return (
              <Link key={href} to={href}>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 10,
                    padding: "10px 12px",
                    borderRadius: 8,
                    marginBottom: 2,
                    cursor: "pointer",
                    background: active
                      ? "rgba(249,115,22,0.15)"
                      : "transparent",
                    color: active ? "var(--accent)" : "var(--text-muted)",
                    fontWeight: active ? 600 : 400,
                    fontSize: 14,
                    transition: "all 0.15s ease",
                    textDecoration: "none",
                    borderLeft: active
                      ? "3px solid var(--accent)"
                      : "3px solid transparent",
                  }}
                >
                  <Icon size={18} />
                  {label}
                </div>
              </Link>
            );
          })}
        </nav>

        {/* Auto status */}
        <AutoStatus />
      </aside>

      {/* Main */}
      <main
        style={{
          marginLeft: 220,
          flex: 1,
          minHeight: "100vh",
          background: "var(--bg)",
        }}
      >
        {children}
      </main>
    </div>
  );
}

function AutoStatus() {
  return (
    <div
      style={{
        padding: "16px 20px",
        borderTop: "1px solid var(--border)",
        display: "flex",
        alignItems: "center",
        gap: 8,
      }}
    >
      <div
        style={{
          width: 8,
          height: 8,
          borderRadius: "50%",
          background: "var(--success)",
          flexShrink: 0,
        }}
        className="pulse-accent"
      />
      <span style={{ fontSize: 12, color: "var(--text-muted)" }}>
        自動運用モード
      </span>
      <Zap size={12} color="var(--accent)" style={{ marginLeft: "auto" }} />
    </div>
  );
}
