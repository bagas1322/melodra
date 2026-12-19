import React from "react";

export const LoadingState: React.FC<{ label?: string }> = ({ label = "Memuat katalog musik..." }) => (
  <div className="py-12 flex flex-col items-center justify-center gap-3 text-center">
    <div
      className="w-6 h-6 rounded-full border-2 animate-spin"
      style={{ borderColor: "var(--border)", borderTopColor: "var(--accent)" }}
      aria-hidden="true"
    />
    <p className="text-sm" style={{ color: "var(--text-secondary)" }}>
      {label}
    </p>
  </div>
);

export const EmptyState: React.FC<{
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}> = ({ title, description, actionLabel, onAction }) => (
  <div
    className="py-12 px-6 rounded-xl border text-center flex flex-col items-center gap-3"
    style={{ backgroundColor: "var(--surface)", borderColor: "var(--border)" }}
  >
    <h3 className="text-base font-semibold" style={{ color: "var(--text-primary)" }}>
      {title}
    </h3>
    <p className="text-sm max-w-sm" style={{ color: "var(--text-secondary)" }}>
      {description}
    </p>
    {actionLabel && onAction && (
      <button
        type="button"
        onClick={onAction}
        className="mt-1 px-4 min-h-[44px] rounded-lg text-sm font-medium transition-transform active:scale-95 cursor-pointer"
        style={{ backgroundColor: "var(--accent)", color: "var(--accent-ink)" }}
      >
        {actionLabel}
      </button>
    )}
  </div>
);

export const ErrorState: React.FC<{
  title?: string;
  message: string;
  onRetry?: () => void;
  retryLabel?: string;
}> = ({ title = "Gagal memuat data", message, onRetry, retryLabel = "Coba lagi" }) => (
  <div
    className="py-8 px-6 rounded-xl border flex flex-col items-start gap-3"
    style={{ backgroundColor: "var(--surface)", borderColor: "var(--border)" }}
    role="alert"
  >
    <h3 className="text-base font-semibold" style={{ color: "var(--text-primary)" }}>
      {title}
    </h3>
    <p className="text-sm" style={{ color: "var(--text-secondary)" }}>
      {message}
    </p>
    {onRetry && (
      <button
        type="button"
        onClick={onRetry}
        className="px-4 min-h-[44px] rounded-lg text-sm font-medium border transition-transform active:scale-95 cursor-pointer"
        style={{ borderColor: "var(--border)", color: "var(--text-primary)", backgroundColor: "var(--bg)" }}
      >
        {retryLabel}
      </button>
    )}
  </div>
);
