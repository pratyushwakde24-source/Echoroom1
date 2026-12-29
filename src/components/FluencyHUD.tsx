import { useEffect, useRef } from 'react';
import { Activity, Clock, Gauge, MessageSquareWarning } from 'lucide-react';
import { getWpmBand } from '../lib/fluency/wpm.ts';
import type { FluencyMetricsSnapshot } from '../types/echoroom.ts';

export function FluencyHUD({
  metrics,
  energy = 0.2,
  fillerFlash = false,
  compact = false,
}: {
  metrics: FluencyMetricsSnapshot;
  energy?: number;
  fillerFlash?: boolean;
  compact?: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const wpmBand = getWpmBand(metrics.wpm);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let phase = 0;

    const draw = () => {
      const width = canvas.width;
      const height = canvas.height;
      ctx.clearRect(0, 0, width, height);

      const grad = ctx.createLinearGradient(0, 0, width, height);
      grad.addColorStop(0, '#2EC4B6');
      grad.addColorStop(0.5, '#8B7CF6');
      grad.addColorStop(1, '#FF6B6B');

      ctx.beginPath();
      const mid = height / 2;
      const amp = Math.max(4, Math.min(height * 0.4, energy * height * 0.45 + 3));
      for (let x = 0; x <= width; x += 4) {
        const y =
          mid +
          Math.sin(x * 0.045 + phase) * amp * Math.sin((x / width) * Math.PI) +
          Math.cos(x * 0.09 - phase * 1.4) * (amp * 0.32);
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = grad;
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.stroke();

      // Filled soft ribbon underneath
      ctx.lineTo(width, height);
      ctx.lineTo(0, height);
      ctx.closePath();
      const fillGrad = ctx.createLinearGradient(0, 0, 0, height);
      fillGrad.addColorStop(0, 'rgba(46, 196, 182, 0.22)');
      fillGrad.addColorStop(1, 'rgba(46, 196, 182, 0.0)');
      ctx.fillStyle = fillGrad;
      ctx.fill();

      phase += energy > 0.25 ? 0.16 : 0.05;
      rafId = requestAnimationFrame(draw);
    };

    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      draw();
      cancelAnimationFrame(rafId);
    } else {
      rafId = requestAnimationFrame(draw);
    }

    return () => cancelAnimationFrame(rafId);
  }, [energy]);

  const scorePct = Math.min(100, Math.max(0, metrics.fluencyScore || 0));
  const radius = compact ? 28 : 34;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (scorePct / 100) * circumference;
  const ringColor = scorePct >= 75 ? '#2EC4B6' : scorePct >= 55 ? '#FFD166' : '#FF6B6B';
  const wpmPct = Math.min(100, Math.round((metrics.wpm / 200) * 100));

  return (
    <div
      className={`rounded-2xl bg-white dark:bg-[#182338] border border-[#1A2E4A]/10 dark:border-white/10 shadow-sm ${
        compact ? 'p-4' : 'p-5'
      } space-y-4`}
    >
      <div className="flex items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <p className="text-xs font-semibold text-[#4D617D] dark:text-[#A9B8CF]">Live Fluency Score</p>
            <span
              title={
                metrics.estimatedFromTap
                  ? 'Estimated from tap-to-speak chip length because microphone timing was not used.'
                  : 'Calculated locally from utterance words, fillers, and pauses.'
              }
              className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold uppercase ${
                metrics.estimatedFromTap
                  ? 'bg-[#FFD166]/25 text-[#92400E] dark:text-[#FFD166]'
                  : 'bg-[#2EC4B6]/15 text-[#1E9E92] dark:text-[#2EC4B6]'
              }`}
            >
              {metrics.estimatedFromTap ? 'Estimated' : 'Local calc'}
            </span>
          </div>
          <div className="flex items-baseline gap-2 mt-0.5">
            <span className="font-mono text-2xl font-bold tabular-nums text-[#1A2E4A] dark:text-white">
              {scorePct}
            </span>
            <span className="text-xs font-mono text-[#4D617D] dark:text-[#A9B8CF]">/ 100</span>
            <span className="text-xs font-bold text-[#2EC4B6] ml-1">{metrics.cefrEstimate}</span>
          </div>
        </div>

        <div className="relative flex items-center justify-center shrink-0">
          <svg width={radius * 2 + 12} height={radius * 2 + 12} className="-rotate-90">
            <circle
              cx={radius + 6}
              cy={radius + 6}
              r={radius}
              fill="none"
              stroke="currentColor"
              strokeWidth={7}
              className="text-[#1A2E4A]/10 dark:text-white/10"
            />
            <circle
              cx={radius + 6}
              cy={radius + 6}
              r={radius}
              fill="none"
              stroke={ringColor}
              strokeWidth={7}
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              className="transition-all duration-300"
            />
          </svg>
          <span className="absolute font-mono text-xs font-bold tabular-nums text-[#1A2E4A] dark:text-white">
            {metrics.confidenceScore}%
          </span>
        </div>
      </div>

      {/* WPM Target Band Gauge */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs">
          <span className="inline-flex items-center gap-1.5 font-semibold text-[#1A2E4A] dark:text-white">
            <Gauge className="w-3.5 h-3.5 text-[#2EC4B6]" />
            Pace
          </span>
          <span className="font-mono tabular-nums text-[#4D617D] dark:text-[#A9B8CF]">
            <strong className="text-[#1A2E4A] dark:text-white">{metrics.wpm}</strong> WPM ·{' '}
            <span className={wpmBand === 'target' ? 'text-[#1E9E92] dark:text-[#2EC4B6] font-semibold' : 'text-[#D97706]'}>
              {wpmBand === 'target' ? 'Optimal (100–150)' : wpmBand === 'fast' ? 'Fast' : 'Warm-up'}
            </span>
          </span>
        </div>
        <div className="relative h-2.5 rounded-full bg-[#F5EDE0] dark:bg-[#1E2C45] overflow-hidden">
          {/* Target sweet spot 100-150 WPM (50%-75% of 200 scale) */}
          <div
            className="absolute top-0 bottom-0 bg-[#2EC4B6]/25"
            style={{ left: '50%', width: '25%' }}
            aria-hidden="true"
          />
          <div
            className={`absolute top-0 bottom-0 left-0 rounded-full transition-all duration-200 ${
              wpmBand === 'target' ? 'bg-[#2EC4B6]' : wpmBand === 'fast' ? 'bg-[#FF6B6B]' : 'bg-[#FFD166]'
            }`}
            style={{ width: `${wpmPct}%` }}
          />
        </div>
      </div>

      {/* Fillers + Pause tiles */}
      <div className="grid grid-cols-2 gap-3">
        <div
          className={`rounded-xl p-3 border transition-colors duration-200 ${
            fillerFlash
              ? 'bg-[#FF6B6B]/18 border-[#FF6B6B] text-[#C93B3B] dark:text-[#FFB3B3]'
              : 'bg-[#FFF9F0] dark:bg-[#1E2C45]/70 border-[#1A2E4A]/8 dark:border-white/8'
          }`}
        >
          <div className="flex items-center justify-between text-xs text-[#4D617D] dark:text-[#A9B8CF]">
            <span>Fillers</span>
            <MessageSquareWarning className="w-3.5 h-3.5 text-[#FF6B6B]" />
          </div>
          <p className="font-mono text-lg font-bold tabular-nums mt-0.5 text-[#1A2E4A] dark:text-white">
            {metrics.fillerCount}
          </p>
          {metrics.recentFillers.length > 0 && (
            <p className="text-[11px] text-[#E85555] dark:text-[#FF9E9E] truncate mt-0.5">
              {metrics.recentFillers.slice(-3).join(', ')}
            </p>
          )}
        </div>

        <div className="rounded-xl p-3 border bg-[#FFF9F0] dark:bg-[#1E2C45]/70 border-[#1A2E4A]/8 dark:border-white/8">
          <div className="flex items-center justify-between text-xs text-[#4D617D] dark:text-[#A9B8CF]">
            <span>Pauses</span>
            <Clock className="w-3.5 h-3.5 text-[#8B7CF6]" />
          </div>
          <p className="font-mono text-lg font-bold tabular-nums mt-0.5 text-[#1A2E4A] dark:text-white">
            {metrics.pauseCount}
          </p>
          <p className="text-[11px] font-mono tabular-nums text-[#4D617D] dark:text-[#A9B8CF] mt-0.5">
            max {metrics.longestPauseSec.toFixed(1)}s{metrics.currentPauseSec >= 1.5 ? ` · now ${metrics.currentPauseSec.toFixed(1)}s` : ''}
          </p>
        </div>
      </div>

      {/* Live waveform canvas */}
      <div className="space-y-1">
        <div className="flex items-center justify-between text-[11px] text-[#4D617D] dark:text-[#A9B8CF]">
          <span className="inline-flex items-center gap-1">
            <Activity className="w-3 h-3 text-[#8B7CF6]" />
            Confidence Waveform
          </span>
          <span className="font-mono tabular-nums">
            vocab {Math.round(metrics.uniqueWordRatio * 100)}%
          </span>
        </div>
        <canvas
          ref={canvasRef}
          width={320}
          height={52}
          className="w-full h-12 rounded-xl bg-[#FFF9F0] dark:bg-[#101828]"
        />
      </div>
    </div>
  );
}
