import React from "react";
import { motion } from "framer-motion";

interface CurtainRevealProps {
  children: React.ReactNode;
  delay?: number;
  className?: string;
  immediate?: boolean;
}

/**
 * Masked Curtain Reveal editorial: teks meluncur naik keluar dari garis potong
 * tak terlihat (overflow-hidden + transform y), bukan sekadar fade-in.
 */
export const CurtainReveal: React.FC<CurtainRevealProps> = ({
  children,
  delay = 0,
  className = "",
  immediate = false,
}) => {
  return (
    <div className={`overflow-hidden ${className}`}>
      {immediate ? (
        <motion.div
          initial={{ y: "100%" }}
          animate={{ y: "0%" }}
          transition={{ duration: 0.55, delay, ease: [0.22, 1, 0.36, 1] }}
          style={{ willChange: "transform" }}
        >
          {children}
        </motion.div>
      ) : (
        <motion.div
          initial={{ y: "100%" }}
          whileInView={{ y: "0%" }}
          viewport={{ once: true, amount: 0.25 }}
          transition={{ duration: 0.55, delay, ease: [0.22, 1, 0.36, 1] }}
          style={{ willChange: "transform" }}
        >
          {children}
        </motion.div>
      )}
    </div>
  );
};
