import React from 'react';
import { AlertCircle, Cpu, Radio } from 'lucide-react';

interface DataProvenanceBadgeProps {
  source?: string;
  isLive?: boolean;
  disclaimer?: string;
  size?: 'sm' | 'md';
}

export const DataProvenanceBadge: React.FC<DataProvenanceBadgeProps> = ({
  source,
  isLive = true,
  disclaimer,
  size = 'sm'
}) => {
  const isFallbackOrMock =
    !isLive ||
    (disclaimer && disclaimer.toLowerCase().includes('fallback')) ||
    (source && source.toLowerCase().includes('mock'));
  const isSimulation = source === 'SIMULATION' || (disclaimer && disclaimer.toLowerCase().includes('simulation'));

  if (isSimulation) {
    return (
      <span
        className="badge badge-secondary"
        style={{ fontSize: size === 'sm' ? 9.5 : 11 }}
        title={disclaimer || 'Simulation drill'}
      >
        <Cpu size={size === 'sm' ? 10 : 12} />
        Simulated
      </span>
    );
  }

  if (isFallbackOrMock) {
    return (
      <span
        className="badge badge-warning"
        style={{ fontSize: size === 'sm' ? 9.5 : 11 }}
        title={disclaimer || 'Fallback baseline'}
      >
        <AlertCircle size={size === 'sm' ? 10 : 12} />
        Fallback
      </span>
    );
  }

  return (
    <span
      className="badge badge-success"
      style={{ fontSize: size === 'sm' ? 9.5 : 11 }}
      title={disclaimer || 'Live feed'}
    >
      <Radio size={size === 'sm' ? 10 : 12} />
      Live
    </span>
  );
};
