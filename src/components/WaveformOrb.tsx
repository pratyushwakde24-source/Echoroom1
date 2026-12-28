import { motion } from 'framer-motion';

export function WaveformOrb({
  energy = 0.25,
  speaking = false,
  colorA = '#FF6B6B',
  colorB = '#2EC4B6',
  colorC = '#8B7CF6',
  size = 190,
  label,
}: {
  energy?: number;
  speaking?: boolean;
  colorA?: string;
  colorB?: string;
  colorC?: string;
  size?: number;
  label?: string;
}) {
  const scale = speaking ? 1 + Math.min(0.18, energy * 0.22) : 1;
  const ringScale = speaking ? 1.18 + Math.min(0.24, energy * 0.28) : 1.06;

  return (
    <div
      className="relative flex items-center justify-center select-none"
      style={{ width: size, height: size }}
      aria-label={label ?? (speaking ? 'Speaker active waveform' : 'Idle waveform orb')}
    >
      {/* Outer acoustic halo */}
      <motion.div
        animate={{ scale: ringScale, opacity: speaking ? 0.42 : 0.16 }}
        transition={{ duration: 0.22, ease: 'easeOut' }}
        className="absolute inset-2 rounded-full blur-2xl"
        style={{ background: `radial-gradient(circle, ${colorA}88, ${colorB}44, transparent 70%)` }}
      />

      {/* Core gradient breathing orb */}
      <motion.div
        animate={{ scale }}
        transition={{ type: 'spring', stiffness: 260, damping: 18 }}
        className={`relative w-[78%] h-[78%] rounded-full shadow-2xl flex items-center justify-center overflow-hidden ${
          speaking ? '' : 'animate-orb-breathe'
        }`}
        style={{
          background: `radial-gradient(circle at 30% 25%, ${colorA}, ${colorC} 58%, ${colorB} 100%)`,
        }}
      >
        {/* Subtle specular highlight */}
        <div
          className="absolute top-3 left-5 w-1/2 h-1/3 rounded-full blur-md opacity-40"
          style={{ background: 'linear-gradient(135deg, #FFFFFF, transparent)' }}
        />

        {/* Animated equalizer mouth-wave bars */}
        <div className="relative z-10 flex items-center gap-1.5 h-12">
          {[0.45, 0.85, 1, 0.72, 0.5, 0.9, 0.42].map((factor, i) => {
            const barHeight = speaking
              ? Math.max(8, Math.round(14 + factor * 30 * Math.max(0.45, energy)))
              : Math.round(8 + factor * 10);
            return (
              <motion.span
                key={i}
                animate={{
                  scaleY: speaking ? [0.6, 1.15, 0.75] : 1,
                }}
                transition={{
                  repeat: speaking ? Infinity : 0,
                  duration: 0.55 + i * 0.06,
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
