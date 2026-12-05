import React, { useState } from 'react';
import {
  ChevronDown,
  Pause,
  Play,
  RotateCcw,
  StepForward,
  Zap,
} from 'lucide-react';
import { NavSectionId } from './Sidebar';

interface TopBarProps {
  activeSection: NavSectionId;
  simRunning: boolean;
  simSpeed: 0.5 | 1 | 2 | 5;
  simClockIso: string;
  onToggleRun: () => void;
  onStepTick: () => void;
  onChangeSpeed: (speed: 0.5 | 1 | 2 | 5) => void;
  onInjectFault: (faultType: string) => void;
  onRecoverAll: () => void;
}

const SECTION_TITLES: Record<NavSectionId, string> = {
  noc: 'Network Operations Center',
  geographic: 'Geographic Deployment · Africa WAN',
  'site-details': 'Individual Site Infrastructure Details',
  topology: 'Enterprise & Site Topology',
  diagnostics: 'Network Diagnostics & Path Trace',
  drills: 'Crisis Drills, SLA & Scenarios',
  datacenter: 'Data Center Infrastructure',
  network: 'Switching, Routing & Ports',
  vpn: 'VPN & Multi-Site WAN',
  'backup-dr': 'Backup Replication & Disaster Recovery',
  maintenance: 'Maintenance Scheduler & Suppression',
  directory: 'Active Directory (company.local)',
  'dns-dhcp': 'DNS & DHCP Services',
  web: 'Web & Application Hosting',
  endpoints: 'Workstations & Endpoints',
  firewall: 'Firewall & Security Policies',
  'it-ot': 'Industrial IT/OT Integration',
};

const FAULT_SCENARIOS = [
  { id: 'fail-core', label: 'Panne Core Switch HQ (JNB-CORE-SW-01)' },
  { id: 'fail-vpn-dakar', label: 'Couper VPN IPsec Dakar (Port Atlantique)' },
  { id: 'fail-vpn-minea', label: 'Couper VPN IPsec Kolwezi (Failover Lubumbashi)' },
  { id: 'fail-dns', label: 'Panne Service DNS (company.local)' },
  { id: 'fail-dhcp', label: 'Panne Serveur DHCP Multi-Sites' },
  { id: 'fail-fw', label: 'Panne Firewall Périmètre (JNB-FW-PERIMETER-01)' },
  { id: 'overload-db', label: 'Surcharge Base de Données ERP (DC-DB-ORACLE-01)' },
  { id: 'congest-wan', label: 'Congestion WAN Johannesburg <-> Lubumbashi' },
];

export const TopBar: React.FC<TopBarProps> = ({
  activeSection,
  simRunning,
  simSpeed,
  simClockIso,
  onToggleRun,
  onStepTick,
  onChangeSpeed,
  onInjectFault,
  onRecoverAll,
}) => {
  const [faultMenuOpen, setFaultMenuOpen] = useState(false);

  return (
    <header className="h-14 shrink-0 border-b border-slate-800 bg-[#0F172A] px-6 flex items-center justify-between gap-6">
      <div className="flex items-center gap-2 text-sm min-w-0">
        <span className="text-slate-400 whitespace-nowrap">Mon IT Infrastructures</span>
        <span className="text-slate-600">/</span>
        <h1 className="font-display font-semibold text-slate-100 truncate">
          {SECTION_TITLES[activeSection]}
        </h1>
      </div>

      <div className="flex items-center gap-3 shrink-0">
        <div className="hidden lg:flex items-center gap-2 px-3 py-1.5 rounded-md bg-slate-900 border border-slate-800 text-xs text-slate-300 font-mono tabular-nums whitespace-nowrap">
          <span>{simClockIso.slice(0, 10)}</span>
          <span className="text-slate-600">·</span>
          <span>{simClockIso.slice(11, 19)} UTC</span>
        </div>

        <div className="flex items-center bg-slate-900 border border-slate-800 rounded-md p-0.5">
          {([0.5, 1, 2, 5] as const).map((spd) => (
            <button
              key={spd}
              type="button"
              onClick={() => onChangeSpeed(spd)}
              className={`px-2 py-1 text-xs font-mono tabular-nums rounded transition-colors whitespace-nowrap ${
                simSpeed === spd
                  ? 'bg-sky-600 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {spd}x
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={onToggleRun}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
            simRunning
              ? 'bg-amber-500/10 text-amber-300 border-amber-500/30 hover:bg-amber-500/20'
              : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30 hover:bg-emerald-500/25'
          }`}
        >
          {simRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
          <span>{simRunning ? 'Pause' : 'Start'}</span>
        </button>

        <button
          type="button"
          onClick={onStepTick}
          title="Advance one simulation step"
          className="flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium bg-slate-900 text-slate-200 border border-slate-700 hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
        >
          <StepForward className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Step</span>
        </button>

        <div className="relative">
          <button
            type="button"
            onClick={() => setFaultMenuOpen((v) => !v)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium bg-rose-500/10 text-rose-300 border border-rose-500/30 hover:bg-rose-500/20 transition-colors whitespace-nowrap shrink-0"
          >
            <Zap className="w-3.5 h-3.5" />
            <span>Simulate Fault</span>
            <ChevronDown className="w-3.5 h-3.5" />
          </button>

          {faultMenuOpen && (
            <>
              <div
                className="fixed inset-0 z-30"
                onClick={() => setFaultMenuOpen(false)}
              />
              <div className="absolute right-0 mt-1.5 w-80 rounded-md bg-[#111827] border border-slate-700 shadow-xl z-40 py-1.5">
                <div className="px-3 py-1.5 text-[11px] font-medium text-slate-400 border-b border-slate-800">
                  Inject Infrastructure Fault Scenario
                </div>
                {FAULT_SCENARIOS.map((sc) => (
                  <button
                    key={sc.id}
                    type="button"
                    onClick={() => {
                      onInjectFault(sc.id);
                      setFaultMenuOpen(false);
                    }}
                    className="w-full text-left px-3 py-2 text-xs text-slate-200 hover:bg-slate-800 transition-colors"
                  >
                    {sc.label}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={onRecoverAll}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium bg-sky-600 text-white hover:bg-sky-500 transition-colors whitespace-nowrap shrink-0"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Recover All</span>
        </button>
      </div>
    </header>
  );
};
