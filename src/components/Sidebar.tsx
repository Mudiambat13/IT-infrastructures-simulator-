import React from 'react';
import {
  Activity,
  Building2,
  CalendarClock,
  Cpu,
  Database,
  Globe,
  HardDrive,
  Laptop,
  MapPin,
  Network,
  RefreshCw,
  Server,
  ShieldAlert,
  ShieldCheck,
  Share2,
  Terminal,
  Users,
  Waypoints,
} from 'lucide-react';

export type NavSectionId =
  | 'noc'
  | 'geographic'
  | 'site-details'
  | 'topology'
  | 'diagnostics'
  | 'drills'
  | 'datacenter'
  | 'network'
  | 'vpn'
  | 'backup-dr'
  | 'maintenance'
  | 'endpoints'
  | 'directory'
  | 'dns-dhcp'
  | 'web'
  | 'firewall'
  | 'it-ot';

interface SidebarProps {
  activeSection: NavSectionId;
  onSelect: (id: NavSectionId) => void;
  openAlertCount: number;
  criticalCount: number;
  otExposed: boolean;
  activeMaintCount?: number;
}

interface NavGroup {
  label: string;
  items: Array<{
    id: NavSectionId;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    count?: number;
    warn?: boolean;
  }>;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeSection,
  onSelect,
  openAlertCount,
  criticalCount,
  otExposed,
  activeMaintCount = 0,
}) => {
  const groups: NavGroup[] = [
    {
      label: 'Operations & Map',
      items: [
        { id: 'noc', label: 'NOC Monitoring', icon: Activity, count: openAlertCount > 0 ? openAlertCount : undefined, warn: criticalCount > 0 },
        { id: 'geographic', label: 'Geographic Deployment', icon: MapPin },
        { id: 'site-details', label: 'Site Infrastructure', icon: Building2 },
        { id: 'topology', label: 'Network Topology', icon: Share2 },
        { id: 'diagnostics', label: 'Network Diagnostics', icon: Terminal },
        { id: 'drills', label: 'Crisis Drills & SLA', icon: ShieldCheck },
      ],
    },
    {
      label: 'Infrastructure',
      items: [
        { id: 'datacenter', label: 'Data Center Servers', icon: Server },
        { id: 'network', label: 'Switches & Routing', icon: Network },
        { id: 'vpn', label: 'VPN & Multi-Site WAN', icon: Waypoints },
        { id: 'backup-dr', label: 'Backup & DR (PRA)', icon: RefreshCw },
        { id: 'maintenance', label: 'Maintenance Scheduler', icon: CalendarClock, count: activeMaintCount > 0 ? activeMaintCount : undefined },
        { id: 'endpoints', label: 'Workstations & Endpoints', icon: Laptop },
      ],
    },
    {
      label: 'Enterprise Services',
      items: [
        { id: 'directory', label: 'Active Directory', icon: Users },
        { id: 'dns-dhcp', label: 'DNS & DHCP Services', icon: Database },
        { id: 'web', label: 'Web & App Hosting', icon: Globe },
      ],
    },
    {
      label: 'Security & Industrial OT',
      items: [
        { id: 'firewall', label: 'Firewall & Security', icon: ShieldAlert },
        { id: 'it-ot', label: 'Industrial IT/OT Zones', icon: Cpu, warn: otExposed },
      ],
    },
  ];

  return (
    <aside className="w-64 shrink-0 border-r border-slate-800 bg-[#0F172A] flex flex-col h-full select-none">
      <div className="px-5 py-4 border-b border-slate-800 flex items-center gap-3">
        <div className="w-8 h-8 rounded-md bg-sky-600/20 border border-sky-500/40 flex items-center justify-center text-sky-400 shrink-0">
          <HardDrive className="w-4 h-4" />
        </div>
        <div className="min-w-0">
          <div className="font-display text-sm font-semibold tracking-tight text-slate-100 truncate">
            Mon IT Infrastructures
          </div>
          <div className="text-xs text-slate-400 truncate">company.local · 10 Entités Afrique</div>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
        {groups.map((group) => (
          <div key={group.label}>
            <div className="px-2.5 mb-2 text-[11px] font-medium tracking-wide text-slate-400">
              {group.label}
            </div>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelect(item.id)}
                    className={`w-full flex items-center justify-between px-2.5 py-2 rounded-md text-[13px] font-medium transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-sky-500/15 text-sky-300 border border-sky-500/30'
                        : 'text-slate-300 hover:bg-slate-800/70 hover:text-slate-100 border border-transparent'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-sky-400' : 'text-slate-400'}`} />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {item.count !== undefined && (
                      <span
                        className={`font-mono text-[11px] tabular-nums px-1.5 py-0.5 rounded ${
                          item.warn
                            ? 'bg-rose-500/20 text-rose-300'
                            : 'bg-amber-500/20 text-amber-300'
                        }`}
                      >
                        {item.count}
                      </span>
                    )}
                    {item.warn && item.count === undefined && (
                      <span className="font-mono text-[11px] text-rose-400">ALERT</span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="px-4 py-3 border-t border-slate-800 text-xs text-slate-400">
        <div className="flex items-center justify-between">
          <span>Purdue IT/OT Model</span>
          <span className={otExposed ? 'text-rose-400 font-medium' : 'text-emerald-400 font-medium'}>
            {otExposed ? 'Policy Alert' : 'Segmented'}
          </span>
        </div>
      </div>
    </aside>
  );
};
