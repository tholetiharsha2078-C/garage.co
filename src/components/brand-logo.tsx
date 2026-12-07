import { Wrench } from 'lucide-react';
import { cn } from '@/lib/utils';

export function BrandLogo({
  compact = false,
  className,
}: {
  compact?: boolean;
  className?: string;
}) {
  return (
    <div className={cn('inline-flex items-center gap-2.5', className)}>
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
        <Wrench className="h-5 w-5" />
      </div>
      {!compact && (
        <div className="flex flex-col leading-none">
          <span className="text-base font-extrabold tracking-tight text-foreground">
            Garage<span className="text-primary">.co</span>
          </span>
        </div>
      )}
    </div>
  );
}
