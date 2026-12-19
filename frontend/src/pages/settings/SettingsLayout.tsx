import React from "react";
import { useNavigate } from "react-router-dom";
import { ChevronLeftIcon } from "../../components/common/Icons";

interface SettingsLayoutProps {
  title: string;
  subtitle?: string;
  backTo?: string;
  useHistoryBack?: boolean;
  children: React.ReactNode;
}

export const SettingsLayout: React.FC<SettingsLayoutProps> = ({
  title,
  subtitle,
  backTo = "/settings",
  useHistoryBack = false,
  children,
}) => {
  const navigate = useNavigate();

  const handleBack = () => {
    if (useHistoryBack && window.history.length > 1) {
      navigate(-1);
      return;
    }
    navigate(backTo);
  };

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-10 space-y-6">
      <header className="flex items-center gap-3">
        <button
          type="button"
          onClick={handleBack}
          aria-label="Kembali"
          className="w-11 h-11 rounded-full border flex items-center justify-center shrink-0 cursor-pointer transition-transform active:scale-95"
          style={{ borderColor: "var(--border)", backgroundColor: "var(--surface)", color: "var(--text-primary)" }}
        >
          <ChevronLeftIcon size={20} />
        </button>
        <div className="min-w-0">
          <h1 className="font-display text-2xl sm:text-3xl font-bold truncate" style={{ color: "var(--text-primary)" }}>
            {title}
          </h1>
          {subtitle && (
            <p className="text-xs mt-0.5" style={{ color: "var(--text-secondary)" }}>
              {subtitle}
            </p>
          )}
        </div>
      </header>
      <div className="space-y-5">{children}</div>
    </div>
  );
};
