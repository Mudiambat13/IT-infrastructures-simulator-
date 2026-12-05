import { OperationalState } from '../types/infra';

export function formatUptime(totalSeconds: number): string {
  if (totalSeconds <= 0) return '0m';
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${mins}m`;
  return `${mins}m`;
}

export function formatBandwidth(mbps: number): string {
  if (mbps >= 1000) {
    return `${(mbps / 1000).toFixed(1)} Gbps`;
  }
  return `${Math.round(mbps)} Mbps`;
}

export function getStatusLabel(status: OperationalState | 'up' | 'down' | 'established' | 'disconnected' | 'failed'): string {
  switch (status) {
    case 'online':
    case 'up':
      return 'Online';
    case 'established':
      return 'Established';
    case 'degraded':
      return 'Degraded';
    case 'maintenance':
      return 'Maintenance';
    case 'offline':
    case 'down':
      return 'Offline';
    case 'disconnected':
      return 'Disconnected';
    case 'failed':
      return 'Failed';
    case 'unreachable':
      return 'Unreachable';
    default:
      return String(status);
  }
}

export function getStatusTextClass(status: OperationalState | 'up' | 'down' | 'established' | 'disconnected' | 'failed'): string {
  switch (status) {
    case 'online':
    case 'up':
    case 'established':
      return 'text-emerald-400';
    case 'degraded':
      return 'text-amber-400';
    case 'maintenance':
      return 'text-sky-400';
    case 'offline':
    case 'down':
    case 'disconnected':
    case 'failed':
    case 'unreachable':
      return 'text-rose-400';
    default:
      return 'text-slate-400';
  }
}

export function getStatusSurfaceClass(status: OperationalState | 'up' | 'down' | 'established' | 'disconnected' | 'failed'): string {
  switch (status) {
    case 'online':
    case 'up':
    case 'established':
      return 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30';
    case 'degraded':
      return 'bg-amber-500/10 text-amber-300 border-amber-500/30';
    case 'maintenance':
      return 'bg-sky-500/10 text-sky-300 border-sky-500/30';
    case 'offline':
    case 'down':
    case 'disconnected':
    case 'failed':
    case 'unreachable':
      return 'bg-rose-500/10 text-rose-300 border-rose-500/30';
    default:
      return 'bg-slate-800 text-slate-300 border-slate-700';
  }
}

export function getStatusStrokeColor(status: OperationalState | 'up' | 'down' | 'established' | 'disconnected' | 'failed'): string {
  switch (status) {
    case 'online':
    case 'up':
    case 'established':
      return '#10B981';
    case 'degraded':
      return '#F59E0B';
    case 'maintenance':
      return '#38BDF8';
    case 'offline':
    case 'down':
    case 'disconnected':
    case 'failed':
    case 'unreachable':
      return '#EF4444';
    default:
      return '#64748B';
  }
}
