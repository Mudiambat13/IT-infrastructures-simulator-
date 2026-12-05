import React from 'react';
import {
  ArrowRight,
  Cpu,
  Lock,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { InfrastructureState, ItOtZone } from '../types/infra';
import { getStatusLabel, getStatusSurfaceClass } from '../utils/formatters';

interface ItOtIntegrationViewProps {
  state: InfrastructureState;
  onEnforceOtIsolation: () => void;
  onInspectDevice: (deviceId: string) => void;
}

const PURDUE_ZONES: Array<{ zone: ItOtZone; level: string; subnet: string; description: string }> = [
  {
    zone: 'Corporate IT',
    level: 'Level 4 · Enterprise Business',
    subnet: '10.10.0.0/16',
    description: 'ERP, Business Intelligence & Corporate Reporting applications consuming aggregated plant metrics.',
  },
  {
    zone: 'Data Center',
    level: 'Level 4 · Core Services',
    subnet: '10.10.10.0/24',
    description: 'Centralized Databases (DC-DB-ORACLE-01) and Analytics servers behind enterprise firewall.',
  },
  {
    zone: 'Industrial DMZ',
    level: 'Level 3.5 · IT/OT Boundary',
    subnet: '172.16.100.0/24',
    description: 'Segmented Historian mirror & OPC UA broker isolating plant floor from corporate LAN.',
  },
  {
    zone: 'SCADA Network',
    level: 'Level 3 · Supervisory Control',
    subnet: '172.16.10.0/24',
    description: 'Supervisory SCADA servers polling field PLCs and feeding Industrial DMZ Historian.',
  },
  {
    zone: 'HMI Network',
    level: 'Level 2 · Operator Interface',
    subnet: '172.16.30.0/24',
    description: 'Control room & plant floor HMI stations visualizing real-time process states.',
  },
  {
    zone: 'Engineering Workstation Network',
    level: 'Level 2 · Maintenance & Logic',
    subnet: '172.16.40.0/24',
    description: 'Authorized engineering workstations for PLC ladder/SCL verification and firmware updates.',
  },
  {
    zone: 'PLC Network',
    level: 'Level 1 · Field Control',
    subnet: '172.16.20.0/24',
    description: 'Deterministic Crusher & Smelter PLCs running Modbus TCP and PROFINET with zero Internet route.',
  },
];

export const ItOtIntegrationView: React.FC<ItOtIntegrationViewProps> = ({
  state,
  onEnforceOtIsolation,
  onInspectDevice,
}) => {
  const otExposed = state.otEquipment.some((e) => e.internetExposed);

  return (
    <div className="p-6 space-y-6">
      {/* OT Security Posture Banner */}
      <div
        className={`rounded-lg border p-5 flex flex-wrap items-center justify-between gap-4 ${
          otExposed
            ? 'bg-rose-950/30 border-rose-500/40'
            : 'bg-[#111827] border-slate-800'
        }`}
      >
        <div className="flex items-start gap-3">
          {otExposed ? (
            <ShieldAlert className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
          ) : (
            <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
          )}
          <div>
            <h2 className="font-display text-base font-semibold text-slate-100">
              {otExposed
                ? 'OT Perimeter Policy Violation Detected'
                : 'Industrial IT/OT Segmentation Enforced (Purdue Model)'}
            </h2>
            <p className="text-xs text-slate-300 mt-1">
              {otExposed
                ? 'Firewall rule fw-4 currently permits direct Internet -> Industrial OT traffic. PLCs must never be directly exposed to the public Internet.'
                : 'PLCs, SCADA servers, and HMIs communicate exclusively through PLANT-OT-FW-01 and the Industrial DMZ Historian. Direct Internet routing is blocked.'}
            </p>
          </div>
        </div>

        {otExposed && (
          <button
            type="button"
            onClick={onEnforceOtIsolation}
            className="px-3.5 py-2 rounded bg-emerald-600 text-white hover:bg-emerald-500 text-xs font-medium shrink-0"
          >
            Re-Enforce OT Isolation (DENY fw-4)
          </button>
        )}
      </div>

      {/* Controlled Purdue Data Flow */}
      <div className="bg-[#111827] border border-slate-800 rounded-lg p-5">
        <h3 className="font-display text-sm font-semibold text-slate-100 mb-3">
          Controlled IT/OT Communication Pipeline
        </h3>
        <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
          <span className="px-3 py-2 rounded bg-slate-900 border border-slate-700 text-slate-200">
            PLCs (Modbus/PROFINET)
          </span>
          <ArrowRight className="w-4 h-4 text-sky-400" />
          <span className="px-3 py-2 rounded bg-slate-900 border border-slate-700 text-slate-200">
            SCADA & HMIs (VLAN 200/220)
          </span>
          <ArrowRight className="w-4 h-4 text-sky-400" />
          <button
            type="button"
            onClick={() => onInspectDevice('dev-plant-otfw01')}
            className="px-3 py-2 rounded bg-sky-500/10 border border-sky-500/30 text-sky-300 hover:bg-sky-500/20"
          >
            PLANT-OT-FW-01 (IDMZ)
          </button>
          <ArrowRight className="w-4 h-4 text-sky-400" />
          <span className="px-3 py-2 rounded bg-slate-900 border border-slate-700 text-slate-200">
            IDMZ-HISTORIAN-01
          </span>
          <ArrowRight className="w-4 h-4 text-sky-400" />
          <span className="px-3 py-2 rounded bg-slate-900 border border-slate-700 text-slate-200">
            Corporate ERP & BI (10.10.10.25)
          </span>
        </div>
      </div>

      {/* 7 Network Zones Architecture */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {PURDUE_ZONES.map((pz) => (
          <div key={pz.zone} className="bg-[#111827] border border-slate-800 rounded-lg p-4 space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-100">{pz.zone}</span>
              <span className="font-mono text-sky-300">{pz.subnet}</span>
            </div>
            <div className="text-[11px] font-mono text-slate-400">{pz.level}</div>
            <p className="text-xs text-slate-300 pt-1">{pz.description}</p>
          </div>
        ))}
      </div>

      {/* OT Devices Table */}
      <div className="bg-[#111827] border border-slate-800 rounded-lg overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-800 text-xs font-semibold text-slate-200">
          Industrial OT Equipment & Process Telemetry
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-800 bg-slate-900/60 text-slate-400">
                <th className="py-3 px-4 font-medium">OT Asset & Role</th>
                <th className="py-3 px-4 font-medium">Purdue Zone</th>
                <th className="py-3 px-4 font-medium">IP / Protocol</th>
                <th className="py-3 px-4 font-medium">Live Process Telemetry</th>
                <th className="py-3 px-4 font-medium">Data Broker Target</th>
                <th className="py-3 px-4 font-medium">Internet Exposure</th>
                <th className="py-3 px-4 font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {state.otEquipment.map((eq) => (
                <tr key={eq.id} className="hover:bg-slate-800/35">
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-2">
                      <Cpu className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                      <span className="font-mono font-semibold text-slate-100">{eq.name}</span>
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      {eq.role} · {eq.processArea}
                    </div>
                  </td>
                  <td className="py-3 px-4 text-slate-300">{eq.zone}</td>
                  <td className="py-3 px-4 font-mono">
                    <div className="text-slate-100">{eq.ipAddress}</div>
                    <div className="text-[11px] text-slate-400">{eq.protocol}</div>
                  </td>
                  <td className="py-3 px-4 font-mono">
                    <div className="text-slate-400 text-[11px]">{eq.telemetryLabel}</div>
                    <div className="text-sky-300 font-semibold">{eq.telemetryValue}</div>
                  </td>
                  <td className="py-3 px-4 font-mono text-slate-300">{eq.dataFlowTarget}</td>
                  <td className="py-3 px-4 font-mono text-[11px]">
                    {eq.internetExposed ? (
                      <span className="text-rose-400 font-semibold">EXPOSED (Violation)</span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-emerald-400">
                        <Lock className="w-3 h-3" /> Air-Gapped / Blocked
                      </span>
                    )}
                  </td>
                  <td className="py-3 px-4">
                    <span
                      className={`inline-flex px-2 py-0.5 rounded border text-[11px] font-medium ${getStatusSurfaceClass(
                        eq.status
                      )}`}
                    >
                      {getStatusLabel(eq.status)}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
