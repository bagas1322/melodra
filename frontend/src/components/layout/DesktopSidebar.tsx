import React, { useState } from "react";
import { motion } from "framer-motion";
import {
  ChevronLeft,
  ChevronRight,
  Compass,
  Disc3,
  Home,
  Layers,
  Library,
  Radio,
  Search,
  Settings,
  User,
} from "lucide-react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { useT } from "../../i18n/translations";
import { useMelodra } from "../../store/useMelodraStore";

interface DesktopSidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
}

export const DesktopSidebar: React.FC<DesktopSidebarProps> = ({ collapsed, onToggleCollapse }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const { settings, updateSettings, profile } = useMelodra();
  const isId = settings.language === "id";
  const t = useT(settings.language);
  const [quickQuery, setQuickQuery] = useState("");
  const isLiquid = settings.materialStyle === "liquid";

  const groups = [
    {
      label: t.groupMain,
      items: [
        { to: "/home", label: t.navHome, Icon: Home },
        { to: "/discover", label: t.navDiscover, Icon: Compass },
        { to: "/search", label: t.navSearch, Icon: Search },
      ],
    },
    {
      label: t.groupLibrary,
      items: [
        { to: "/library", label: t.navLibrary, Icon: Library },
        { to: "/listen-together", label: "Listen Together", Icon: Radio },
        { to: "/wrapped", label: t.navWrapped, Icon: Disc3 },
      ],
    },
    {
      label: t.groupOther,
      items: [
        { to: "/settings", label: t.navSettings, Icon: Settings },
        { to: "/profile", label: t.navProfile, Icon: User },
      ],
    },
  ];

  const handleQuickSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = quickQuery.trim();
    if (!q) return;
    navigate(`/search?q=${encodeURIComponent(q)}`);
    setQuickQuery("");
  };

  const toggleMaterial = () => {
    updateSettings({ materialStyle: isLiquid ? "solid" : "liquid" });
  };

  const initials = (profile.name || "M")
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || "")
    .join("");

  return (
    <motion.aside
      initial={false}
      animate={{ width: collapsed ? 68 : 250 }}
      transition={{ type: "spring", stiffness: 350, damping: 30 }}
      className={`hidden lg:flex fixed left-4 top-4 bottom-4 z-30 flex-col border melodra-glass liquid-surface ${
        collapsed ? "rounded-full py-4 px-2.5 items-center" : "rounded-[28px] p-4"
      }`}
      style={{
        backgroundColor: "var(--glass-bg, var(--surface))",
        borderColor: "var(--border)",
        backdropFilter: isLiquid ? "blur(28px) saturate(180%)" : undefined,
        WebkitBackdropFilter: isLiquid ? "blur(28px) saturate(180%)" : undefined,
        willChange: "width",
      }}
    >
      {/* Top logo + collapse toggle */}
      <div
        className={`flex items-center mb-4 shrink-0 ${
          collapsed ? "flex-col gap-2.5" : "justify-between px-1"
        }`}
      >
        <button
          type="button"
          onClick={() => navigate("/home")}
          className="flex items-center gap-2.5 cursor-pointer"
          aria-label="Melodra"
        >
          <span
            className="w-9 h-9 rounded-full flex items-center justify-center font-display font-bold text-base shrink-0"
            style={{ backgroundColor: "var(--accent)", color: "var(--accent-ink)" }}
          >
            M
          </span>
          {!collapsed && (
            <span className="font-display text-xl font-bold tracking-tight" style={{ color: "var(--text-primary)" }}>
              Melodra
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={onToggleCollapse}
          aria-label={collapsed ? "Perluas sidebar" : "Ciutkan sidebar"}
          className="w-7 h-7 rounded-full border flex items-center justify-center cursor-pointer transition-colors"
          style={{
            borderColor: "var(--border)",
            backgroundColor: "var(--bg)",
            color: "var(--text-secondary)",
          }}
        >
          {collapsed ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}
        </button>
      </div>

      {/* Quick search only in expanded mode */}
      {!collapsed && (
        <form onSubmit={handleQuickSearch} className="mb-4 shrink-0">
          <div className="relative">
            <Search
              size={14}
              className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              style={{ color: "var(--text-secondary)" }}
            />
            <input
              type="text"
              value={quickQuery}
              onChange={(e) => setQuickQuery(e.target.value)}
              placeholder={isId ? "Cari cepat..." : "Quick search..."}
              className="w-full h-9 pl-8 pr-3 rounded-xl border text-xs focus:border-[var(--accent)] focus:outline-none"
              style={{
                backgroundColor: "var(--bg)",
                borderColor: "var(--border)",
                color: "var(--text-primary)",
              }}
            />
          </div>
        </form>
      )}

      {/* Navigation groups */}
      <nav aria-label="Navigasi desktop" className="flex-1 overflow-y-auto no-scrollbar space-y-4 w-full">
        {groups.map((group) => (
          <div key={group.label} className="space-y-1">
            {!collapsed && (
              <p
                className="px-3 text-[10px] font-semibold uppercase tracking-widest mb-1"
                style={{ color: "var(--text-secondary)" }}
              >
                {group.label}
              </p>
            )}
            {group.items.map(({ to, label, Icon }) => {
              const isActive = location.pathname.startsWith(to);
              return (
                <div key={to} className="relative group/nav">
                  <motion.div whileTap={{ scale: 0.94 }}>
                    <NavLink
                      to={to}
                      aria-label={label}
                      className={`relative flex items-center min-h-[42px] rounded-full text-sm font-medium transition-colors ${
                        collapsed ? "justify-center w-11 h-11 mx-auto" : "gap-3 px-3 w-full"
                      }`}
                      style={{
                        color: isActive
                          ? "var(--pill-active-ink, var(--accent-ink))"
                          : "var(--pill-inactive-ink, var(--text-secondary))",
                      }}
                    >
                      {isActive && (
                        <motion.span
                          layoutId="sidebar-active-pill"
                          transition={{ type: "spring", stiffness: 360, damping: 28, mass: 0.85 }}
                          className="absolute inset-0 rounded-full active-glass-pill"
                        />
                      )}
                      <Icon size={18} strokeWidth={1.85} className="relative z-10 shrink-0" />
                      {!collapsed && <span className="relative z-10 truncate">{label}</span>}
                    </NavLink>
                  </motion.div>

                  {/* Smooth hover tooltip when collapsed */}
                  {collapsed && (
                    <span
                      className="pointer-events-none opacity-0 group-hover/nav:opacity-100 transition-opacity absolute left-14 top-1/2 -translate-y-1/2 px-2.5 py-1 rounded-lg border text-xs font-medium whitespace-nowrap z-50"
                      style={{
                        backgroundColor: "var(--surface-raised)",
                        borderColor: "var(--border)",
                        color: "var(--text-primary)",
                      }}
                    >
                      {label}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        ))}
      </nav>

      {/* Bottom quick material toggle + profile card */}
      <div
        className={`pt-3 mt-3 border-t space-y-2.5 w-full shrink-0 ${
          collapsed ? "flex flex-col items-center" : ""
        }`}
        style={{ borderColor: "var(--border)" }}
      >
        <button
          type="button"
          onClick={toggleMaterial}
          aria-label={isLiquid ? "Switch ke Solid Matte" : "Switch ke Liquid Glass 27"}
          title={isLiquid ? "Liquid Glass 27" : "Solid Matte"}
          className={`flex items-center justify-center border cursor-pointer transition-colors ${
            collapsed ? "w-10 h-10 rounded-full" : "w-full h-9 rounded-xl gap-2 text-xs font-semibold"
          }`}
          style={{
            borderColor: isLiquid ? "var(--accent)" : "var(--border)",
            backgroundColor: "var(--bg)",
            color: isLiquid ? "var(--accent)" : "var(--text-secondary)",
          }}
        >
          <Layers size={15} />
          {!collapsed && <span>{isLiquid ? "Liquid Glass 27" : "Solid Matte"}</span>}
        </button>

        <button
          type="button"
          onClick={() => navigate("/profile")}
          className={`flex items-center cursor-pointer ${
            collapsed ? "justify-center" : "gap-2.5 w-full px-1.5 py-1 rounded-xl hover:opacity-85"
          }`}
        >
          <div
            className="w-8 h-8 rounded-full overflow-hidden flex items-center justify-center text-xs font-bold shrink-0 border"
            style={{
              backgroundColor: profile.avatarColor,
              borderColor: "var(--border)",
              color: "#F8F6F2",
            }}
          >
            {profile.avatarDataUrl ? (
              <img src={profile.avatarDataUrl} alt={profile.name} className="w-full h-full object-cover" />
            ) : (
              initials
            )}
          </div>
          {!collapsed && (
            <div className="min-w-0 text-left flex-1">
              <p className="text-xs font-semibold truncate" style={{ color: "var(--text-primary)" }}>
                {profile.name}
              </p>
              <p className="text-[10px] truncate" style={{ color: "var(--text-secondary)" }}>
                @{profile.username}
              </p>
            </div>
          )}
        </button>
      </div>
    </motion.aside>
  );
};
