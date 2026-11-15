import type { CSSProperties } from 'react';
import { cn } from '@/lib/utils';

type VascorMarkProps = {
  active?: boolean;
  className?: string;
  progress: number;
  size?: 'compact' | 'large' | 'hero';
};

export function VascorMark({ active = false, className, progress, size = 'compact' }: VascorMarkProps) {
  const normalized = Math.min(1, Math.max(0, progress));
  const style = { '--vascor-progress': `${normalized * 100}%` } as CSSProperties;
  return (
    <span
      aria-hidden="true"
      className={cn('vascor-mark', active && 'vascor-gain-active', className)}
      data-size={size}
      style={style}
    >
      <span className="vascor-mark__well">
        <span className="vascor-coin" />
      </span>
    </span>
  );
}
