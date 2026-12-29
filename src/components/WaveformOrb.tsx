import { motion } from 'framer-motion';

export type OrbState = 'idle' | 'listening' | 'processing' | 'speaking' | 'error';

const STATE_PALETTES: Record<OrbState, { a: string; b: string; c: string; halo: string }> = {
  idle: { a: '#FF6B61', b: '#36C9A5', c: '#8B7CF6', halo: 'rgba(255, 107, 97, 0.22)' },
  listening: { a: '#36C9A5', b: '#24A888', c: '#8B7CF6', halo: 'rgba(54, 201, 165, 0.36)' },
  processing: { a: '#8B7CF6', b: '#FFD166', c: '#5B4BC4', halo: 'rgba(139, 124, 246, 0.34)' },
  speaking: { a: '#FF6B61', b: '#36C9A5', c: '#8B7CF6', halo: 'rgba(255, 107, 97, 0.38)' },
  error: { a: '#EF554F', b: '#FFD166', c: '#C93B3B', halo: 'rgba(239, 85, 79, 0.32)' },
};

export function WaveformOrb({
  energy = 0.25,
  speaking = false,
  state,
  colorA,
  colorB,
  colorC,
  size = 190,
  label,
}: {
  energy?: number;
  speaking?: boolean;
  state?: OrbState;
  colorA?: string;
  colorB?: string;
  colorC?: string;
  size?: number;
  label?: string;
}) {
  const resolvedState: OrbState = state ?? (speaking ? 'speaking' : 'idle');
  const palette = STATE_PALETTES[resolvedState];
  const cA = colorA ?? palette.a;
  const cB = colorB ?? palette.b;
  const cC = colorC ?? palette.c;

  const isActive = resolvedState === 'speaking' || resolvedState === 'listening';
  const scale = isActive ? 1 + Math.min(0.14, energy * 0.18) : resolvedState === 'processing' ? 1.03 : 1;

  return (
    <div
      className="relative flex items-center justify-center select-none"
      style={{ width: size, height: size }}
      aria-label={label ?? `AI speaking orb (${resolvedState})`}
      data-orb-state={resolvedState}
    >
      {/* Reactive outer wave ring */}
      {(resolvedState === 'listening' || resolvedState === 'speaking') && (
        <span
          className="absolute inset-3 rounded-full border-2 animate-orb-ring pointer-events-none"
          style={{ borderColor: resolvedState === 'listening' ? '#36C9A5' : '#FF6B61' }}
          aria-hidden="true"
        />
      )}

      {/* Soft ambient acoustic halo */}
      <motion.div
        animate={{ scale: isActive ? 1.16 : 1.04, opacity: isActive ? 0.8 : 0.45 }}
        transition={{ duration: 0.28, ease: 'easeOut' }}
        className="absolute inset-1 rounded-full blur-2xl pointer-events-none"
        style={{ background: `radial-gradient(circle, ${palette.halo}, transparent 72%)` }}
      />

      {/* Core gradient sphere */}
      <motion.div
        animate={{
          scale,
          rotate: resolvedState === 'processing' ? [0, 360] : 0,
        }}
        transition={
          resolvedState === 'processing'
            ? { rotate: { repeat: Infinity, duration: 8, ease: 'linear' }, scale: { duration: 0.3 } }
            : { type: 'spring', stiffness: 260, damping: 20 }
        }
        className={`relative w-[78%] h-[78%] rounded-full shadow-2xl flex items-center justify-center overflow-hidden ${
          resolvedState === 'idle' ? 'animate-orb-breathe' : ''
        }`}
        style={{
          background: `radial-gradient(circle at 30% 24%, ${cA}, ${cC} 58%, ${cB} 100%)`,
          boxShadow: `0 18px 40px -12px ${palette.halo}, inset 0 1px 12px rgba(255,255,255,0.35)`,
        }}
      >
        {/* Subtle specular sheen */}
        <div
          className="absolute top-2.5 left-4 w-1/2 h-1/3 rounded-full blur-md opacity-40 pointer-events-none"
          style={{ background: 'linear-gradient(135deg, #FFFFFF, transparent)' }}
        />

        {/* Equalizer wave bars */}
        <div className="relative z-10 flex items-center gap-1.5 h-12">
          {[0.42, 0.82, 1, 0.72, 0.5, 0.88, 0.4].map((factor, i) => {
            const barHeight = isActive
              ? Math.max(8, Math.round(14 + factor * 30 * Math.max(0.42, energy)))
              : resolvedState === 'processing'
                ? 14
                : resolvedState === 'error'
                  ? 8
                  : Math.round(8 + factor * 11);
            return (
              <motion.span
                key={i}
                animate={{
                  scaleY: isActive ? [0.62, 1.16, 0.76] : resolvedState === 'processing' ? [0.5, 1, 0.5] : 1,
                }}
                transition={{
                  repeat: isActive || resolvedState === 'processing' ? Infinity : 0,
                  duration: resolvedState === 'processing' ? 0.9 + i * 0.08 : 0.52 + i * 0.05,
                  ease: 'easeInOut',
                }}
                className="w-1.5 rounded-full bg-white/95 origin-center"
                style={{ height: barHeight }}
              />
            );
          })}
        </div>
      </motion.div>
    </div>
  );
}
