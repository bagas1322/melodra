import React, { useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check } from "lucide-react";
import { MobilePlayerStyle, StyleConcept } from "../../types/music";

interface ConceptOption {
  id: StyleConcept;
  label: string;
  previewStyle: React.CSSProperties;
  accentDot: string;
}

const CONCEPT_OPTIONS: ConceptOption[] = [
  {
    id: "minimal",
    label: "Minimalis",
    previewStyle: {
      background: "linear-gradient(145deg, #FFFFFF 0%, #F1F3F6 100%)",
      border: "1px solid rgba(15,23,42,0.1)",
    },
    accentDot: "#17181A",
  },
  {
    id: "brutalist",
    label: "Neo-Brutalism",
    previewStyle: {
      background: "#FFFDF5",
      border: "2px solid #181816",
      boxShadow: "2px 2px 0px #181816",
    },
    accentDot: "#C84B31",
  },
  {
    id: "manga",
    label: "Anime/Manga",
    previewStyle: {
      background:
        "radial-gradient(rgba(24,24,22,0.16) 1px, transparent 1px), #FAF8F5",
      backgroundSize: "6px 6px",
      border: "1.5px solid #181816",
    },
    accentDot: "#3B5B7E",
  },
  {
    id: "glass-cover",
    label: "Liquid Glass",
    previewStyle: {
      background:
        "linear-gradient(135deg, rgba(255,255,255,0.88) 0%, rgba(226,238,252,0.72) 100%)",
      border: "1px solid rgba(255,255,255,0.9)",
      boxShadow: "inset 0 1px 0 rgba(255,255,255,0.95)",
    },
    accentDot: "#4A6B5D",
  },
];

interface StyleOption {
  id: MobilePlayerStyle;
  title: string;
  accent: string;
}

const STYLE_OPTIONS: StyleOption[] = [
  { id: "radial", title: "Radial", accent: "#C84B31" },
  { id: "classic", title: "Soft Fade", accent: "#3B5B7E" },
  { id: "flagship", title: "Flagship", accent: "#4A6B5D" },
  { id: "vinyl", title: "Vinyl", accent: "#C47F2B" },
  { id: "canvas", title: "Canvas", accent: "#6C6382" },
  { id: "ipod", title: "iPod", accent: "#5C6F4D" },
];

interface StyleCarouselPickerProps {
  open: boolean;
  onClose: () => void;
  value: MobilePlayerStyle;
  onSelect: (style: MobilePlayerStyle) => void;
  concept?: StyleConcept;
  onSelectConcept?: (concept: StyleConcept) => void;
  isId: boolean;
}

/**
 * Anchored Context Menu Popover bergaya Liquid Glass terang yang membesar halus
 * langsung dari tombol ikon Baju (Shirt) di header mobile /now-playing.
 */
export const StyleCarouselPicker: React.FC<StyleCarouselPickerProps> = ({
  open,
  onClose,
  value,
  onSelect,
  concept = "minimal",
  onSelectConcept,
  isId,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <>
          {/* Click-outside scrim (tanpa blur berat agar tetap 60fps) */}
          <motion.div
            key="shirt-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={onClose}
            className="fixed inset-0 z-50 bg-black/15"
            aria-hidden="true"
          />

          {/* Anchored Liquid Glass Popover */}
          <motion.div
            key="shirt-popover"
            role="dialog"
            aria-label={isId ? "Pilih tema & gaya pemutar" : "Choose theme & player style"}
            initial={{ opacity: 0, scale: 0.86, y: -8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: -6 }}
            transition={{ type: "spring", stiffness: 320, damping: 28, mass: 0.85 }}
            style={{
              transformOrigin: "top right",
              top: "calc(3.9rem + env(safe-area-inset-top, 0px))",
              right: "1rem",
              background:
                "linear-gradient(155deg, rgba(255,255,255,0.92) 0%, rgba(244,246,250,0.88) 100%)",
              backdropFilter: "blur(26px) saturate(180%)",
              WebkitBackdropFilter: "blur(26px) saturate(180%)",
              borderColor: "rgba(255,255,255,0.85)",
              boxShadow:
                "0 20px 50px rgba(15,23,42,0.18), 0 4px 14px rgba(15,23,42,0.08), inset 0 1px 0 rgba(255,255,255,0.95)",
              willChange: "transform, opacity",
            }}
            className="fixed z-[60] w-[286px] max-w-[calc(100vw-2rem)] rounded-3xl border p-3.5 space-y-3.5 text-[#17181A]"
          >
            {/* Theme Concept Mini Preview Cards */}
            {onSelectConcept && (
              <div className="space-y-2">
                <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-500 px-0.5">
                  {isId ? "Tema Tampilan" : "Theme Style"}
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {CONCEPT_OPTIONS.map((item) => {
                    const active = concept === item.id;
                    return (
                      <motion.button
                        key={item.id}
                        type="button"
                        whileTap={{ scale: 0.96 }}
                        onClick={() => onSelectConcept(item.id)}
                        className="relative rounded-2xl p-2 text-left cursor-pointer"
                        style={item.previewStyle}
                      >
                        <div className="flex items-center justify-between gap-1.5 mb-2">
                          <span
                            className="w-3 h-3 rounded-full shrink-0"
                            style={{ backgroundColor: item.accentDot }}
                          />
                          {active && (
                            <motion.span
                              layoutId="active-concept-check"
                              transition={{ type: "spring", stiffness: 360, damping: 28 }}
                              className="w-4 h-4 rounded-full bg-[#17181A] text-white flex items-center justify-center"
                            >
                              <Check size={10} strokeWidth={3} />
                            </motion.span>
                          )}
                        </div>
                        <span className="block text-[11px] font-bold leading-tight text-[#17181A]">
                          {item.label}
                        </span>
                      </motion.button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="h-px bg-black/8" />

            {/* Player Layout Style Mini Pills */}
            <div className="space-y-2">
              <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-500 px-0.5">
                {isId ? "Gaya Pemutar" : "Player Layout"}
              </p>
              <div className="grid grid-cols-3 gap-1.5">
                {STYLE_OPTIONS.map((item) => {
                  const active = value === item.id;
                  return (
                    <motion.button
                      key={item.id}
                      type="button"
                      whileTap={{ scale: 0.96 }}
                      onClick={() => {
                        onSelect(item.id);
                        onClose();
                      }}
                      className="relative rounded-2xl p-1.5 border flex flex-col items-center gap-1 cursor-pointer bg-white/75"
                      style={{
                        borderColor: active ? item.accent : "rgba(15,23,42,0.08)",
                      }}
                    >
                      <div
                        className="w-full h-9 rounded-xl flex items-center justify-center relative overflow-hidden"
                        style={{
                          background: `linear-gradient(145deg, ${item.accent} 0%, ${item.accent}bb 100%)`,
                        }}
                      >
                        {item.id === "radial" || item.id === "vinyl" ? (
                          <span className="w-5 h-5 rounded-full border-2 border-white/80 bg-white/20" />
                        ) : (
                          <span className="w-6 h-5 rounded-md bg-white/35" />
                        )}
                        {active && (
                          <motion.span
                            layoutId="active-style-check"
                            transition={{ type: "spring", stiffness: 360, damping: 28 }}
                            className="absolute top-1 right-1 w-3.5 h-3.5 rounded-full bg-white text-[#17181A] flex items-center justify-center shadow-sm"
                          >
                            <Check size={9} strokeWidth={3} />
                          </motion.span>
                        )}
                      </div>
                      <span className="text-[10px] font-semibold leading-none text-[#17181A] truncate max-w-full">
                        {item.title}
                      </span>
                    </motion.button>
                  );
                })}
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};
