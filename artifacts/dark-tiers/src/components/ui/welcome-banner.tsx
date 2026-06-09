import { useState, useEffect } from "react";
import { useGetMe } from "@workspace/api-client-react";
import { motion, AnimatePresence } from "framer-motion";
import { Link } from "wouter";
import { X, Sparkles } from "lucide-react";

const STORAGE_KEY = "dt_welcome_dismissed_v1";
const EASE = [0.25, 0.1, 0.25, 1] as const;


export function WelcomeBanner() {
  const { data: user, isLoading } = useGetMe();
  const [dismissed, setDismissed] = useState(true);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    const d = localStorage.getItem(STORAGE_KEY);
    if (!d) setDismissed(false);
  }, []);

  const dismiss = () => {
    setDismissed(true);
    localStorage.setItem(STORAGE_KEY, "1");
  };

  const show = mounted && !isLoading && !user && !dismissed;

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: "auto", opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={{ duration: 0.4, ease: EASE }}
          className="overflow-hidden relative z-40"
        >
          {/* Animated shimmer border */}
          <div className="h-px w-full bg-gradient-to-r from-transparent via-primary/60 to-transparent" />

          <div className="relative bg-gradient-to-r from-violet-950/90 via-purple-950/90 to-violet-950/90 backdrop-blur-sm border-b border-primary/20 overflow-hidden">
            {/* Animated background glow */}
            <div className="absolute inset-0 pointer-events-none">
              <motion.div
                className="absolute top-0 left-1/4 w-64 h-8 rounded-full bg-primary/20 blur-2xl"
                animate={{ x: [0, 40, 0], opacity: [0.4, 0.8, 0.4] }}
                transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
              />
              <motion.div
                className="absolute top-0 right-1/4 w-48 h-8 rounded-full bg-violet-500/20 blur-2xl"
                animate={{ x: [0, -30, 0], opacity: [0.3, 0.7, 0.3] }}
                transition={{ duration: 3.5, repeat: Infinity, ease: "easeInOut", delay: 0.5 }}
              />
            </div>

            <div className="relative max-w-7xl mx-auto px-4 py-3 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3 flex-1 min-w-0">
                {/* Pulsing icon */}
                <motion.div
                  className="flex-shrink-0 w-8 h-8 rounded-lg bg-primary/20 border border-primary/30 flex items-center justify-center"
                  animate={{ boxShadow: ["0 0 0px rgba(139,92,246,0.4)", "0 0 16px rgba(139,92,246,0.7)", "0 0 0px rgba(139,92,246,0.4)"] }}
                  transition={{ duration: 2, repeat: Infinity }}
                >
                  <Sparkles className="w-4 h-4 text-primary" />
                </motion.div>

                <div className="min-w-0 flex items-center gap-3 flex-wrap">
                  <span className="text-sm font-bold text-white whitespace-nowrap">
                    Welcome to DARK TIERS
                  </span>
                  <span className="text-xs text-white/50 hidden sm:inline">—</span>
                  <span className="text-xs text-white/60 hidden sm:inline">
                    Track your ELO, earn your tier, compete in ranked 1v1s.
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2 flex-shrink-0">
                <Link
                  href="/login"
                  className="inline-flex items-center gap-2 bg-primary hover:bg-primary/90 text-white text-xs font-bold px-4 py-1.5 rounded-lg transition-all duration-200 shadow-[0_0_16px_rgba(139,92,246,0.5)] hover:shadow-[0_0_24px_rgba(139,92,246,0.7)] hover:-translate-y-px whitespace-nowrap"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Register Free
                </Link>
                <button
                  onClick={dismiss}
                  className="w-7 h-7 flex items-center justify-center rounded-md text-white/40 hover:text-white hover:bg-white/10 transition-colors flex-shrink-0"
                  aria-label="Dismiss"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          <div className="h-px w-full bg-gradient-to-r from-transparent via-primary/20 to-transparent" />
        </motion.div>
      )}
    </AnimatePresence>
  );
}
