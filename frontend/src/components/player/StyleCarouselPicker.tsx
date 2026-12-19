import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Check, ChevronLeft, ChevronRight } from "lucide-react";
import { MobilePlayerStyle } from "../../types/music";
import { ModalSheet } from "../common/ModalSheet";

interface StyleOption {
  id: MobilePlayerStyle;
  title: string;
  desc: string;
  accent: string;
}

const STYLE_OPTIONS: StyleOption[] = [
  { id: "radial", title: "Poster Radial", desc: "Cover melengkung + visualizer melingkar reaktif.", accent: "#C84B31" },
  { id: "classic", title: "Cover Soft Fade", desc: "Cover penuh tepi-ke-tepi dengan gradasi lembut.", accent: "#3B5B7E" },
  { id: "flagship", title: "Flagship Klasik", desc: "Tata letak editorial bersih & seimbang.", accent: "#4A6B5D" },
  { id: "vinyl", title: "CD / Vinyl", desc: "Piringan hitam berputar klasik mengikuti lagu.", accent: "#C47F2B" },
  { id: "canvas", title: "Visual Canvas", desc: "Fokus visual latar & atmosfer sinematik.", accent: "#6C6382" },
  { id: "ipod", title: "iPod Retro", desc: "Nuansa klasik minimalis dengan layar kotak.", accent: "#5C6F4D" },
];

interface StyleCarouselPickerProps {
  open: boolean;
  onClose: () => void;
  value: MobilePlayerStyle;
  onSelect: (style: MobilePlayerStyle) => void;
  isId: boolean;
}

export const StyleCarouselPicker: React.FC<StyleCarouselPickerProps> = ({
  open,
  onClose,
  value,
  onSelect,
  isId,
}) => {
  const initialIdx = Math.max(0, STYLE_OPTIONS.findIndex((s) => s.id === value));
  const [activeIdx, setActiveIdx] = useState(initialIdx);

  useEffect(() => {
    if (open) {
      setActiveIdx(Math.max(0, STYLE_OPTIONS.findIndex((s) => s.id === value)));
    }
  }, [open, value]);

  const current = STYLE_OPTIONS[activeIdx];

  return (
    <ModalSheet
      open={open}
      onClose={onClose}
      title={isId ? "Pilih Gaya Player" : "Player Style"}
    >
      <div className="space-y-4">
        {/* Carousel Card Preview */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveIdx((i) => (i <= 0 ? STYLE_OPTIONS.length - 1 : i - 1))}
            aria-label="Sebelumnya"
            className="w-9 h-9 rounded-full border flex items-center justify-center shrink-0 cursor-pointer"
            style={{ borderColor: "var(--border)", color: "var(--text-primary)" }}
          >
            <ChevronLeft size={16} />
          </button>

          <motion.div
            key={current.id}
            initial={{ opacity: 0, x: 20, scale: 0.96 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            transition={{ type: "spring", stiffness: 320, damping: 26 }}
            drag="x"
            dragConstraints={{ left: 0, right: 0 }}
            onDragEnd={(_, info) => {
              if (info.offset.x < -45) {
                setActiveIdx((i) => (i + 1) % STYLE_OPTIONS.length);
              } else if (info.offset.x > 45) {
                setActiveIdx((i) => (i <= 0 ? STYLE_OPTIONS.length - 1 : i - 1));
              }
            }}
            className="flex-1 rounded-2xl border p-4 text-center space-y-3 cursor-grab active:cursor-grabbing"
            style={{
              borderColor: current.id === value ? "var(--accent)" : "var(--border)",
              backgroundColor: "var(--bg)",
            }}
          >
            {/* Visual mini mockup */}
            <div
              className="mx-auto w-28 h-40 rounded-2xl border p-2.5 flex flex-col justify-between relative overflow-hidden"
              style={{
                borderColor: "rgba(255,255,255,0.18)",
                background: `linear-gradient(160deg, ${current.accent} 0%, #141416 90%)`,
              }}
            >
              {current.id === "radial" && (
                <>
                  <div className="w-16 h-16 mx-auto mt-2 rounded-full border-2 border-dashed border-white/75 flex items-center justify-center">
                    <div className="w-10 h-10 rounded-full bg-white/30" />
                  </div>
                  <div className="flex items-end justify-between">
                    <div className="space-y-1">
                      <div className="w-12 h-2 rounded bg-white/85" />
                      <div className="w-8 h-1.5 rounded bg-white/45" />
                    </div>
                    <div className="flex flex-col gap-1">
                      <div className="w-3 h-3 rounded-full bg-white/75" />
                      <div className="w-3 h-3 rounded-full bg-white" />
                    </div>
                  </div>
                </>
              )}
              {current.id === "vinyl" && (
                <>
                  <div className="w-20 h-20 mx-auto my-auto rounded-full border-4 border-white/25 bg-black/60 flex items-center justify-center">
                    <div className="w-6 h-6 rounded-full bg-white/80" />
                  </div>
                  <div className="w-16 h-2 mx-auto rounded bg-white/70" />
                </>
              )}
              {current.id !== "radial" && current.id !== "vinyl" && (
                <>
                  <div className="w-full aspect-square rounded-lg bg-white/25" />
                  <div className="space-y-1">
                    <div className="w-3/4 h-2 rounded bg-white/80" />
                    <div className="w-1/2 h-1.5 rounded bg-white/45" />
                  </div>
                </>
              )}
            </div>

            <div>
              <p className="font-display text-base font-bold" style={{ color: "var(--text-primary)" }}>
                {current.title}
              </p>
              <p className="text-xs mt-0.5 leading-relaxed" style={{ color: "var(--text-secondary)" }}>
                {current.desc}
              </p>
            </div>
          </motion.div>

          <button
            type="button"
            onClick={() => setActiveIdx((i) => (i + 1) % STYLE_OPTIONS.length)}
            aria-label="Berikutnya"
            className="w-9 h-9 rounded-full border flex items-center justify-center shrink-0 cursor-pointer"
            style={{ borderColor: "var(--border)", color: "var(--text-primary)" }}
          >
            <ChevronRight size={16} />
          </button>
        </div>

        {/* Dots */}
        <div className="flex items-center justify-center gap-1.5">
          {STYLE_OPTIONS.map((s, idx) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setActiveIdx(idx)}
              aria-label={s.title}
              className={`h-1.5 rounded-full transition-all cursor-pointer ${
                idx === activeIdx ? "w-5" : "w-1.5 opacity-40"
              }`}
              style={{ backgroundColor: "var(--accent)" }}
            />
          ))}
        </div>

        <button
          type="button"
          onClick={() => {
            onSelect(current.id);
            onClose();
          }}
          className="w-full min-h-[46px] rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
          style={{ backgroundColor: "var(--accent)", color: "var(--accent-ink)" }}
        >
          <Check size={16} />
          <span>{isId ? `Terapkan ${current.title}` : `Set ${current.title}`}</span>
        </button>
      </div>
    </ModalSheet>
  );
};
