import { Compass, Cpu, Layers, Microscope, Radar, Zap } from 'lucide-react';
import type { Category } from '../types/catalog';

interface CategoryIconProps {
  icon: Category['icon'];
  className?: string;
}

export function CategoryIcon({ icon, className = 'w-5 h-5' }: CategoryIconProps) {
  switch (icon) {
    case 'radar':
      return <Radar className={className} />;
    case 'zap':
      return <Zap className={className} />;
    case 'compass':
      return <Compass className={className} />;
    case 'layers':
      return <Layers className={className} />;
    case 'cpu':
      return <Cpu className={className} />;
    case 'microscope':
      return <Microscope className={className} />;
  }
}
