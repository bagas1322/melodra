import React, { useEffect, useState } from "react";
import {
  animate,
  AnimatePresence,
  motion,
  MotionValue,
  PanInfo,
  useMotionValue,
  useTransform,
} from "framer-motion";
import { Check, X } from "lucide-react";
import { MobilePlayerStyle, Track } from "../../types/music";

interface StyleOption {
  id: MobilePlayerStyle;
  title: string;
  descId: string;
  descEn: string;
  accent: string;
}

const STYLE_OPTIONS: StyleOption[] = [
  {
    id: "radial",
    title: "Radial",
    descId: "Cover melengkung & visualizer melingkar",
    descEn: "Curved cover & circular visualizer",
    accent: "#C84B31",
  },
  {
    id: "classic",
    title: "Soft Fade",
    descId: "Cover penuh tepi-ke-tepi gradasi lembut",
    descEn: "Full-bleed artwork with soft fade",
    accent: "#3B5B7E",
  },
  {
    id: "flagship",
    title: "Flagship",
    descId: "Tata letak editorial bersih & seimbang",
    descEn: "Clean balanced editorial layout",
    accent: "#4A6B5D",
  },
  {
    id: "vinyl",
    title: "Vinyl",
    descId: "Piringan hitam klasik dengan label cover",
    descEn: "Classic vinyl disc with cover label",
    accent: "#C47F2B",
  },
  {
    id: "canvas",
    title: "Canvas",
    descId: "Fokus visual latar & atmosfer lagu",
    descEn: "Ambient canvas visual focus",
    accent: "#6C6382",
  },
  {
    id: "ipod",
    title: "iPod",
    descId: "Nuansa retro minimalis dengan click wheel",
    descEn: "Retro minimalist with click wheel",
    accent: "#5C6F4D",
  },
];

const CARD_GAP = 16;

interface StyleCardProps {
  item: StyleOption;
  idx: number;
  cardW: number;
  step: number;
  trackX: MotionValue<number>;
  isActiveIdx: boolean;
  isApplied: boolean;
  onPress: () => void;
  children: React.ReactNode;
}

/**
 * Kartu preview yang menganimasikan scale & opacity langsung dari MotionValue `trackX`
 * di GPU compositor — ZERO React re-render per pixel saat digeser.
 */
const CarouselCard: React.FC<StyleCardProps> = ({
  idx,
  cardW,
  step,
  trackX,
  isActiveIdx,
  isApplied,
  onPress,
  children,
}) => {
  const centerX = -idx * step;
  const scale = useTransform(trackX, [centerX - step, centerX, centerX + step], [0.88, 1, 0.88]);
  const opacity = useTransform(trackX, [centerX - step, centerX, centerX + step], [0.55, 1, 0.55]);

  return (
    <motion.button
      type="button"
      onClick={onPress}
      style={{
        width: cardW,
        scale,
        opacity,
        borderColor: isActiveIdx ? "rgba(255,255,255,0.45)" : "rgba(255,255,255,0.14)",
        boxShadow: isActiveIdx
          ? "0 24px 54px rgba(0,0,0,0.45)"
          : "0 10px 24px rgba(0,0,0,0.24)",
        willChange: "transform, opacity",
      }}
      className="relative aspect-[9/16] max-h-[58dvh] rounded-[32px] overflow-hidden shrink-0 cursor-pointer text-left border"
    >
      {children}
      {isApplied && (
        <span className="absolute top-3.5 right-3.5 w-7 h-7 rounded-full bg-white text-[#111110] flex items-center justify-center shadow-lg">
          <Check size={14} strokeWidth={3} />
        </span>
      )}
    </motion.button>
  );
};

interface StyleCarouselPickerProps {
  open: boolean;
  onClose: () => void;
  value: MobilePlayerStyle;
  onSelect: (style: MobilePlayerStyle) => void;
  track?: Track | null;
  isId: boolean;
}

/**
 * Full-screen iOS Lock Screen Wallpaper Switcher dengan 1 sumber animasi tunggal
 * (Framer Motion `drag="x"` + `useMotionValue` + `useTransform`) — mulus 60fps tanpa patah-patah.
 */
export const StyleCarouselPicker: React.FC<StyleCarouselPickerProps> = ({
  open,
  onClose,
  value,
  onSelect,
  track,
  isId,
}) => {
  const [viewportW, setViewportW] = useState<number>(() =>
    typeof window !== "undefined" ? window.innerWidth : 390
  );
  const cardW = Math.min(300, Math.round(viewportW * 0.74));
  const step = cardW + CARD_GAP;

  const [activeIdx, setActiveIdx] = useState(() =>
    Math.max(0, STYLE_OPTIONS.findIndex((s) => s.id === value))
  );
  const x = useMotionValue(-activeIdx * step);

  useEffect(() => {
    const onResize = () => setViewportW(window.innerWidth);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  // Snap to currently active style on open (single source of truth)
  useEffect(() => {
    if (!open) return;
    const idx = Math.max(0, STYLE_OPTIONS.findIndex((s) => s.id === value));
    setActiveIdx(idx);
    x.set(-idx * step);

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, value, step, x, onClose]);

  const snapTo = (idx: number) => {
    const clamped = Math.max(0, Math.min(STYLE_OPTIONS.length - 1, idx));
    setActiveIdx(clamped);
    animate(x, -clamped * step, {
      type: "spring",
      stiffness: 300,
      damping: 30,
      mass: 0.8,
    });
  };

  const handleDragEnd = (_: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    const projected = x.get() + info.velocity.x * 0.14;
    const targetIdx = Math.round(-projected / step);
    snapTo(targetIdx);
  };

  const focused = STYLE_OPTIONS[activeIdx] || STYLE_OPTIONS[0];
  const isCurrentActive = focused.id === value;
  const coverSrc = track?.cover || "";
  const titleText = track?.title || "Melodra";
  const artistText = track?.artist || "Now Playing";

  // Lightweight card previews (no heavy nested backdrop-filter inside carousel cards)
  const renderPreviewCard = (item: StyleOption) => {
    if (item.id === "radial") {
      return (
        <div
          className="relative w-full h-full flex flex-col justify-between p-5 text-white overflow-hidden"
          style={{ background: `linear-gradient(165deg, ${item.accent} 0%, #161618 92%)` }}
        >
          {coverSrc && (
            <img
              src={coverSrc}
              alt=""
              className="absolute inset-0 w-full h-full object-cover opacity-22"
            />
          )}
          <div className="relative z-10 flex items-center justify-center pt-6">
            <div className="w-40 h-40 rounded-full border-2 border-dashed border-white/60 p-2.5 flex items-center justify-center">
              {coverSrc ? (
                <img src={coverSrc} alt="" className="w-full h-full rounded-full object-cover shadow-xl" />
              ) : (
                <div className="w-full h-full rounded-full bg-white/20" />
              )}
            </div>
          </div>
          <div className="relative z-10 space-y-2 pb-2">
            <p className="text-base font-bold leading-tight truncate">{titleText}</p>
            <p className="text-xs text-white/70 truncate">{artistText}</p>
            <div className="h-1 w-full rounded-full bg-white/20 overflow-hidden mt-3">
              <div className="h-full w-2/5 bg-white rounded-full" />
            </div>
          </div>
        </div>
      );
    }

    if (item.id === "vinyl") {
      return (
        <div className="relative w-full h-full flex flex-col justify-between p-5 text-white bg-[#171614] overflow-hidden">
          <div className="relative z-10 flex-1 flex items-center justify-center">
            <div className="w-44 h-44 rounded-full bg-neutral-900 border-[6px] border-neutral-800 shadow-2xl flex items-center justify-center relative">
              <div className="w-32 h-32 rounded-full border border-white/10 flex items-center justify-center">
                <div className="w-16 h-16 rounded-full overflow-hidden border-2 border-white/30 bg-neutral-700">
                  {coverSrc && <img src={coverSrc} alt="" className="w-full h-full object-cover" />}
                </div>
              </div>
              <div className="w-3 h-3 rounded-full bg-[#171614] absolute" />
            </div>
          </div>
          <div className="relative z-10 text-center space-y-1 pb-2">
            <p className="text-base font-bold truncate">{titleText}</p>
            <p className="text-xs text-white/65 truncate">{artistText}</p>
          </div>
        </div>
      );
    }

    if (item.id === "ipod") {
      return (
        <div className="w-full h-full bg-[#EAE9E4] text-[#17181A] flex flex-col items-center justify-between p-5">
          <div className="w-full aspect-[4/3] rounded-2xl bg-white border border-black/10 p-3 flex flex-col justify-between shadow-inner">
            <div className="flex items-center justify-between text-[9px] font-bold uppercase text-neutral-500">
              <span>Now Playing</span>
              <span>▶</span>
            </div>
            <div className="flex items-center gap-2.5">
              {coverSrc ? (
                <img src={coverSrc} alt="" className="w-14 h-14 rounded-lg object-cover shrink-0" />
              ) : (
                <div className="w-14 h-14 rounded-lg bg-neutral-200 shrink-0" />
              )}
              <div className="min-w-0">
                <p className="text-xs font-bold truncate">{titleText}</p>
                <p className="text-[10px] text-neutral-500 truncate">{artistText}</p>
              </div>
            </div>
            <div className="h-1.5 rounded-full bg-neutral-200 overflow-hidden">
              <div className="h-full w-1/2 bg-[#3B5B7E] rounded-full" />
            </div>
          </div>

          <div className="w-36 h-36 rounded-full bg-white border border-black/10 shadow-sm flex items-center justify-center relative my-auto">
            <span className="absolute top-3 text-[9px] font-bold tracking-wider text-neutral-500">MENU</span>
            <span className="absolute bottom-3 text-[10px] font-bold text-neutral-500">▶‖</span>
            <div className="w-12 h-12 rounded-full bg-[#E5E4DF] border border-black/8" />
          </div>
        </div>
      );
    }

    if (item.id === "flagship") {
      return (
        <div className="w-full h-full bg-[#F5F5F7] text-[#17181A] flex flex-col justify-between p-5">
          <div className="flex-1 flex items-center justify-center">
            {coverSrc ? (
              <img
                src={coverSrc}
                alt=""
                className="w-44 h-44 rounded-2xl object-cover shadow-[0_18px_36px_rgba(0,0,0,0.18)]"
              />
            ) : (
              <div className="w-44 h-44 rounded-2xl bg-neutral-300" />
            )}
          </div>
          <div className="space-y-2 pb-2">
            <p className="text-base font-bold truncate">{titleText}</p>
            <p className="text-xs text-neutral-500 truncate">{artistText}</p>
            <div className="h-1 rounded-full bg-black/10 overflow-hidden mt-2">
              <div className="h-full w-2/5 bg-[#17181A] rounded-full" />
            </div>
            <div className="flex items-center justify-center gap-6 pt-2 text-neutral-700 text-sm">
              <span>⏮</span>
              <span className="w-10 h-10 rounded-full bg-[#17181A] text-white flex items-center justify-center text-xs">
                ▶
              </span>
              <span>⏭</span>
            </div>
          </div>
        </div>
      );
    }

    if (item.id === "canvas") {
      return (
        <div
          className="relative w-full h-full flex flex-col justify-end p-5 text-white overflow-hidden"
          style={{ background: `linear-gradient(180deg, ${item.accent} 0%, #111110 100%)` }}
        >
          {coverSrc && (
            <img
              src={coverSrc}
              alt=""
              className="absolute inset-0 w-full h-full object-cover opacity-75"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
          <div className="relative z-10 space-y-1.5 pb-2">
            <span className="inline-block text-[9px] font-bold uppercase tracking-widest px-2 py-0.5 rounded-full bg-white/25">
              Canvas
            </span>
            <p className="text-lg font-bold leading-tight truncate">{titleText}</p>
            <p className="text-xs text-white/75 truncate">{artistText}</p>
          </div>
        </div>
      );
    }

    // Soft Fade ("classic")
    return (
      <div className="relative w-full h-full flex flex-col justify-end p-5 text-white bg-[#141416] overflow-hidden">
        {coverSrc && (
          <img
            src={coverSrc}
            alt=""
            className="absolute inset-x-0 top-0 w-full h-[72%] object-cover"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-b from-black/10 via-[#141416]/70 to-[#141416]" />
        <div className="relative z-10 space-y-2 pb-2">
          <p className="text-lg font-bold leading-tight truncate">{titleText}</p>
          <p className="text-xs text-white/70 truncate">{artistText}</p>
          <div className="h-1 rounded-full bg-white/20 overflow-hidden mt-2">
            <div className="h-full w-1/3 bg-white rounded-full" />
          </div>
        </div>
      </div>
    );
  };

  const trackOffsetPad = Math.max(0, (viewportW - cardW) / 2);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="ios-style-picker"
          role="dialog"
          aria-modal="true"
          aria-label={isId ? "Pilih Gaya Pemutar" : "Choose Player Style"}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-[70] flex flex-col bg-black/72 backdrop-blur-xl select-none overflow-hidden"
        >
          {/* Minimal Top Header */}
          <header
            className="relative flex items-center justify-center px-5 pb-3 shrink-0"
            style={{ paddingTop: "calc(1rem + env(safe-area-inset-top, 0px))" }}
          >
            <div className="text-center">
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-white/60">
                {isId ? "Gaya Pemutar" : "Player Style"}
              </p>
              <h2 className="text-xl font-bold text-white tracking-tight mt-0.5">
                {focused.title}
              </h2>
              <p className="text-xs text-white/70 mt-0.5">
                {isId ? focused.descId : focused.descEn}
              </p>
            </div>

            <motion.button
              type="button"
              whileTap={{ scale: 0.92 }}
              onClick={onClose}
              aria-label={isId ? "Batal" : "Close"}
              className="absolute right-4 top-[calc(1rem+env(safe-area-inset-top,0px))] w-9 h-9 rounded-full bg-white/15 border border-white/20 text-white flex items-center justify-center cursor-pointer"
            >
              <X size={17} />
            </motion.button>
          </header>

          {/* Single-source GPU draggable carousel (zero per-pixel React re-renders) */}
          <div className="flex-1 min-h-0 flex flex-col justify-center overflow-hidden">
            <motion.div
              drag="x"
              dragElastic={0.14}
              dragMomentum={false}
              dragConstraints={{
                left: -(STYLE_OPTIONS.length - 1) * step,
                right: 0,
              }}
              onDragEnd={handleDragEnd}
              style={{
                x,
                gap: CARD_GAP,
                paddingLeft: trackOffsetPad,
                paddingRight: trackOffsetPad,
                willChange: "transform",
              }}
              className="flex items-center cursor-grab active:cursor-grabbing py-4 touch-pan-y"
            >
              {STYLE_OPTIONS.map((item, idx) => (
                <CarouselCard
                  key={item.id}
                  item={item}
                  idx={idx}
                  cardW={cardW}
                  step={step}
                  trackX={x}
                  isActiveIdx={idx === activeIdx}
                  isApplied={item.id === value}
                  onPress={() => snapTo(idx)}
                >
                  {renderPreviewCard(item)}
                </CarouselCard>
              ))}
            </motion.div>

            {/* Page Dots */}
            <div className="flex items-center justify-center gap-2 pt-3">
              {STYLE_OPTIONS.map((s, idx) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => snapTo(idx)}
                  aria-label={s.title}
                  className="h-1.5 rounded-full transition-all duration-200 cursor-pointer"
                  style={{
                    width: idx === activeIdx ? 22 : 6,
                    backgroundColor:
                      idx === activeIdx ? "#FFFFFF" : "rgba(255,255,255,0.35)",
                  }}
                />
              ))}
            </div>
          </div>

          {/* Bottom Safe-Area Pill CTA */}
          <div
            className="shrink-0 flex justify-center px-6 pt-3"
            style={{ paddingBottom: "max(1.5rem, env(safe-area-inset-bottom, 0px))" }}
          >
            {isCurrentActive ? (
              <div className="min-h-[50px] px-7 rounded-full bg-white/18 border border-white/25 text-white text-sm font-semibold inline-flex items-center gap-2">
                <Check size={16} strokeWidth={2.5} />
                <span>{isId ? "Sedang Digunakan" : "Currently Active"}</span>
              </div>
            ) : (
              <motion.button
                type="button"
                whileTap={{ scale: 0.96 }}
                onClick={() => {
                  onSelect(focused.id);
                  onClose();
                }}
                className="min-h-[50px] px-9 rounded-full bg-white text-[#111110] text-sm font-bold shadow-2xl cursor-pointer"
              >
                {isId ? `Gunakan ${focused.title}` : `Use ${focused.title}`}
              </motion.button>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
