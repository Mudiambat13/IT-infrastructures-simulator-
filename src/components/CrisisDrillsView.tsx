import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Circle,
  Download,
  FileSpreadsheet,
  Play,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import { InfrastructureState } from '../types/infra';
import { getStatusLabel } from '../utils/formatters';
import { NavSectionId } from './Sidebar';

interface CrisisDrillsViewProps {
  state: InfrastructureState;
  onStartDrill: (drillId: string) => void;
  onCompleteDrill: (drillId: string) => void;
  onImportScenario: (imported: InfrastructureState) => void;
  onNavigate: (tab: NavSectionId) => void;
}

interface DrillCheck {
  id: string;
  label: string;
  passed: (state: InfrastructureState) => boolean;
}

interface CrisisDrillDefinition {
  id: string;
  title: string;
  severity: 'Critical' | 'High';
  summary: string;
  recommendedTabs: Array<{ tab: NavSectionId; label: string }>;
  checks: DrillCheck[];
}

const CRISIS_DRILLS: CrisisDrillDefinition[] = [
  {
    id: 'drill-west-africa',
    title: '01. West Africa WAN & IPsec Disruption (Dakar / Abidjan)',
    severity: 'High',
    summary:
      'Simulates an IPsec tunnel drop to Dakar Port Terminal alongside high congestion on the Abidjan UEMOA circuit.',
    recommendedTabs: [
      { tab: 'diagnostics', label: 'Open Diagnostics' },
      { tab: 'vpn', label: 'Open VPN & WAN' },
      { tab: 'geographic', label: 'Open Africa Map' },
    ],
    checks: [
      {
        id: 'd1-vpn',
        label: 'Restore IPSEC-JNB-DAKAR tunnel to established state',
        passed: (s) =>
          s.vpns.find((v) => v.id === 'vpn-s2s-dakar')?.status === 'established',
      },
      {
        id: 'd1-abj',
        label: 'Clear congestion on Abidjan WAN circuit (wan-hq-abidjan)',
        passed: (s) =>
          s.links.find((l) => l.id === 'wan-hq-abidjan')?.status === 'up',
      },
      {
        id: 'd1-sites',
        label: 'Confirm Dakar and Abidjan sites both report Online',
        passed: (s) => {
          const dkr = s.sites.find((x) => x.id === 'site-dakar');
          const abj = s.sites.find((x) => x.id === 'site-abidjan');
          return dkr?.wanStatus === 'online' && abj?.wanStatus === 'online';
        },
      },
    ],
  },
  {
    id: 'drill-ot-breach',
    title: '02. Lubumbashi Industrial OT Exposure & DB Overload',
    severity: 'Critical',
    summary:
      'Simulates a misconfigured perimeter rule exposing Katanga OT PLCs to the Internet while saturating DC-DB-ORACLE-01.',
    recommendedTabs: [
      { tab: 'it-ot', label: 'Open IT/OT Zones' },
      { tab: 'firewall', label: 'Open Firewall Rules' },
      { tab: 'datacenter', label: 'Open Data Center' },
    ],
    checks: [
      {
        id: 'd2-fw',
        label: 'Enforce DENY on firewall rule fw-4 (Internet -> Industrial OT)',
        passed: (s) => {
          const r = s.firewallRules.find((x) => x.id === 'fw-4');
          return Boolean(r && r.action === 'DENY' && r.enabled);
        },
      },
      {
        id: 'd2-ot',
        label: 'Verify zero OT assets report Internet exposure',
        passed: (s) => s.otEquipment.every((o) => !o.internetExposed),
      },
      {
        id: 'd2-db',
        label: 'Recover DC-DB-ORACLE-01 from CPU/memory overload',
        passed: (s) => {
          const db = s.servers.find((x) => x.id === 'srv-db-01');
          return Boolean(db && !db.overloaded && db.serviceStatus === 'online');
        },
      },
    ],
  },
  {
    id: 'drill-hq-dns',
    title: '03. HQ Perimeter Firewall, DNS & TLS Expiration Cascade',
    severity: 'Critical',
    summary:
      'Simulates a perimeter firewall outage, primary DNS service failure for company.local, and expired TLS on CMMS.',
    recommendedTabs: [
      { tab: 'network', label: 'Open Switches & Routing' },
      { tab: 'dns-dhcp', label: 'Open DNS & DHCP' },
      { tab: 'web', label: 'Open Web Hosting' },
    ],
    checks: [
      {
        id: 'd3-fw',
        label: 'Power on JNB-FW-PERIMETER-01 (dev-hq-fw01)',
        passed: (s) =>
          Boolean(s.networkDevices.find((d) => d.id === 'dev-hq-fw01')?.powerOn),
      },
      {
        id: 'd3-dns',
        label: 'Restore primary Enterprise DNS service (company.local)',
        passed: (s) => s.services.dnsOperational,
      },
      {
        id: 'd3-ssl',
        label: 'Renew TLS certificate on cmms.company.local',
        passed: (s) =>
          s.webApps.find((w) => w.id === 'web-cmms')?.sslStatus === 'Valid',
      },
    ],
  },
  {
    id: 'drill-ransomware-pra',
    title: '04. ERP Ransomware Containment & Lagos DR Failover',
    severity: 'Critical',
    summary:
      'Simulates a primary ERP server outage combined with backup integrity tampering, requiring clean snapshot restore and DR failover to Lagos.',
    recommendedTabs: [
      { tab: 'backup-dr', label: 'Open Backup & DR' },
      { tab: 'web', label: 'Open Web Hosting' },
      { tab: 'diagnostics', label: 'Open Diagnostics' },
    ],
    checks: [
      {
        id: 'd4-snap',
        label: 'Restore JNB-ERP-ORACLE -> LOS-OFFSITE from immutable snapshot',
        passed: (s) =>
          !s.backupJobs.find((b) => b.id === 'bkp-erp-lagos')?.compromised,
      },
      {
        id: 'd4-dr',
        label: 'Failover ERP to Lagos Cloud Hub OR restore DC-APP-ERP-01 online',
        passed: (s) => {
          const plan = s.drPlans.find((p) => p.id === 'dr-erp');
          const primary = s.servers.find((x) => x.id === 'srv-app-01');
          return (
            plan?.activeSite === 'dr' || primary?.serviceStatus === 'online'
          );
        },
      },
      {
        id: 'd4-app',
        label: 'Verify erp.company.local is Online',
        passed: (s) =>
          s.webApps.find((w) => w.id === 'web-erp')?.status === 'online',
      },
    ],
  },
];

export const CrisisDrillsView: React.FC<CrisisDrillsViewProps> = ({
  state,
  onStartDrill,
  onCompleteDrill,
  onImportScenario,
  onNavigate,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [ioMessage, setIoMessage] = useState<{
    kind: 'ok' | 'err';
    text: string;
  } | null>(null);

  const activeDrill = CRISIS_DRILLS.find((d) => d.id === state.activeDrillId) ?? null;

  const handleExportJson = () => {
    const payload = JSON.stringify(state, null, 2);
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mon-it-infrastructures-scenario-${state.simClockIso.slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setIoMessage({ kind: 'ok', text: 'Exported full infrastructure scenario JSON.' });
  };

  const handleExportSlaCsv = () => {
    const headers = [
      'Site ID',
      'Entity Name',
      'Region',
      'Subnet CIDR',
      'WAN Status',
      'Availability %',
      'Uptime Ticks',
      'Total Ticks',
      'Open Alerts',
      'Last Outage',
    ];
    const rows = state.sites.map((site) => {
      const sla = state.siteSla?.[site.id];
      const alerts = state.alerts.filter((a) => !a.resolved && a.siteId === site.id).length;
      return [
        site.id,
        `"${site.name}"`,
        `"${site.region}"`,
        site.subnetCidr,
        getStatusLabel(site.wanStatus),
        (sla?.availabilityPct ?? 100).toFixed(2),
        sla?.uptimeTicks ?? 100,
        sla?.totalTicks ?? 100,
        alerts,
        sla?.lastOutageTime ?? 'None',
      ].join(',');
    });
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mon-it-infrastructures-sla-${state.simClockIso.slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    setIoMessage({ kind: 'ok', text: 'Exported Pan-Africa Entity SLA report CSV.' });
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as InfrastructureState;
        if (
          !parsed ||
          !Array.isArray(parsed.sites) ||
          !Array.isArray(parsed.networkDevices) ||
          !Array.isArray(parsed.servers) ||
          !Array.isArray(parsed.links)
        ) {
          setIoMessage({
            kind: 'err',
            text: 'Invalid scenario file: missing core infrastructure arrays.',
          });
          return;
        }
        onImportScenario(parsed);
        setIoMessage({
          kind: 'ok',
          text: `Loaded scenario "${file.name}" (${parsed.sites.length} entities, ${parsed.servers.length} servers).`,
        });
      } catch {
        setIoMessage({
          kind: 'err',
          text: 'Could not parse JSON file. Ensure it is a valid exported scenario.',
        });
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="p-6 space-y-6">
      {/* Active Drill Banner (if running) */}
      {activeDrill && (
        <div className="bg-[#111827] border border-sky-500/40 rounded-lg p-5 space-y-4">
          <div className="flex items-start justify-between gap-4 flex-wrap">
            <div>
              <div className="text-xs font-medium text-sky-400">
                Active Incident Drill · Live Verification
              </div>
              <h2 className="font-display text-base font-semibold text-slate-100 mt-0.5">
                {activeDrill.title}
              </h2>
              <p className="text-xs text-slate-300 mt-1">{activeDrill.summary}</p>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              {activeDrill.recommendedTabs.map((t) => (
                <button
                  key={t.tab}
                  type="button"
                  onClick={() => onNavigate(t.tab)}
                  className="px-3 py-1.5 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-xs text-slate-200 font-medium whitespace-nowrap"
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2 border-t border-slate-800">
            {activeDrill.checks.map((chk) => {
              const ok = chk.passed(state);
              return (
                <div
                  key={chk.id}
                  className={`p-3 rounded-md border text-xs flex items-start gap-2.5 ${
                    ok
                      ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-200'
                      : 'bg-slate-900/80 border-slate-800 text-slate-300'
                  }`}
                >
                  {ok ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  ) : (
                    <Circle className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
                  )}
                  <span>{chk.label}</span>
                </div>
              );
            })}
          </div>

          <div className="flex items-center justify-end gap-2">
            {activeDrill.checks.every((c) => c.passed(state)) && (
              <button
                type="button"
                onClick={() => onCompleteDrill(activeDrill.id)}
                className="flex items-center gap-1.5 px-4 py-2 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium whitespace-nowrap"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>Mark Drill Completed</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Crisis Drills Catalog */}
      <div className="bg-[#111827] border border-slate-800 rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between gap-4 flex-wrap">
          <div>
            <h2 className="font-display text-sm font-semibold text-slate-100">
              Guided Pan-African NOC Crisis Drills
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Inject multi-layer failures and resolve them using Diagnostics, Firewall, VPN, and Backup &amp; DR controls ({state.completedDrillIds.length}/{CRISIS_DRILLS.length} completed)
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:grid-rows-2">
          {CRISIS_DRILLS.map((drill, idx) => {
            const isCompleted = state.completedDrillIds.includes(drill.id);
            const isActive = state.activeDrillId === drill.id;
            return (
              <div
                key={drill.id}
                className={`p-5 flex flex-col justify-between gap-4 border-slate-800 ${
                  idx % 2 === 1 ? 'md:border-l' : ''
                } ${idx >= 2 ? 'md:border-t' : ''}`}
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-display text-sm font-semibold text-slate-100">
                      {drill.title}
                    </h3>
                    <span
                      className={`text-[11px] font-medium shrink-0 ${
                        isCompleted
                          ? 'text-emerald-400'
                          : isActive
                          ? 'text-sky-400'
                          : drill.severity === 'Critical'
                          ? 'text-rose-400'
                          : 'text-amber-400'
                      }`}
                    >
                      {isCompleted ? 'Completed' : isActive ? 'In Progress' : drill.severity}
                    </span>
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">{drill.summary}</p>
                  <div className="text-[11px] text-slate-400 font-mono">
                    {drill.checks.length} automated verification checks
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-slate-800/80">
                  <span className="text-xs text-slate-400">
                    {isActive ? 'Verification checklist active above' : 'Ready to launch'}
                  </span>
                  <button
                    type="button"
                    onClick={() => onStartDrill(drill.id)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-sky-600 hover:bg-sky-500 text-white text-xs font-medium whitespace-nowrap"
                  >
                    <Play className="w-3.5 h-3.5" />
                    <span>{isActive ? 'Restart Drill' : 'Launch Drill'}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Per-Entity SLA Table & Scenario Export/Import */}
      <div className="bg-[#111827] border border-slate-800 rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between gap-4 flex-wrap">
          <div>
            <h2 className="font-display text-sm font-semibold text-slate-100">
              Pan-African Entity SLA &amp; Scenario Portability
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Live availability metrics tracked across simulation ticks for all 10 African entities
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={handleExportSlaCsv}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-700 bg-slate-900 hover:bg-slate-800 text-xs text-slate-200 font-medium whitespace-nowrap"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400" />
              <span>Export SLA CSV</span>
            </button>
            <button
              type="button"
              onClick={handleExportJson}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-700 bg-slate-900 hover:bg-slate-800 text-xs text-slate-200 font-medium whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5 text-sky-400" />
              <span>Export Scenario JSON</span>
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-sky-600 hover:bg-sky-500 text-white text-xs font-medium whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Import Scenario JSON</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleFileChange}
              className="hidden"
            />
          </div>
        </div>

        {ioMessage && (
          <div
            className={`mx-5 mt-4 p-3 rounded border text-xs flex items-center gap-2 ${
              ioMessage.kind === 'ok'
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                : 'border-rose-500/30 bg-rose-500/10 text-rose-300'
            }`}
          >
            {ioMessage.kind === 'ok' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{ioMessage.text}</span>
          </div>
        )}

        <div className="overflow-x-auto mt-2">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-800 bg-slate-900/60 text-slate-400">
                <th className="py-3 px-4 font-medium">Entity</th>
                <th className="py-3 px-4 font-medium">Region</th>
                <th className="py-3 px-4 font-medium">Subnet CIDR</th>
                <th className="py-3 px-4 font-medium">WAN Status</th>
                <th className="py-3 px-4 font-medium text-right">Uptime Ticks</th>
                <th className="py-3 px-4 font-medium text-right">SLA Availability</th>
                <th className="py-3 px-4 font-medium text-right">Open Alerts</th>
                <th className="py-3 px-4 font-medium text-right">Last Outage</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {state.sites.map((site) => {
                const sla = state.siteSla?.[site.id] ?? {
                  siteId: site.id,
                  uptimeTicks: 100,
                  totalTicks: 100,
                  availabilityPct: 100,
                };
                const openAlerts = state.alerts.filter(
                  (a) => !a.resolved && a.siteId === site.id
                ).length;

                return (
                  <tr key={site.id} className="hover:bg-slate-800/30">
                    <td className="py-2.5 px-4 font-medium text-slate-100">{site.name}</td>
                    <td className="py-2.5 px-4 text-slate-400">{site.region}</td>
                    <td className="py-2.5 px-4 font-mono text-slate-300 tabular-nums">
                      {site.subnetCidr}
                    </td>
                    <td className="py-2.5 px-4">
                      <span
                        className={`font-medium ${
                          site.wanStatus === 'online'
                            ? 'text-emerald-400'
                            : site.wanStatus === 'degraded'
                            ? 'text-amber-400'
                            : 'text-rose-400'
                        }`}
                      >
                        {getStatusLabel(site.wanStatus)}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 font-mono tabular-nums text-right text-slate-300">
                      {sla.uptimeTicks}/{sla.totalTicks}
                    </td>
                    <td className="py-2.5 px-4 font-mono tabular-nums text-right font-semibold text-slate-100">
                      {sla.availabilityPct.toFixed(2)}%
                    </td>
                    <td className="py-2.5 px-4 font-mono tabular-nums text-right text-slate-300">
                      {openAlerts}
                    </td>
                    <td className="py-2.5 px-4 font-mono tabular-nums text-right text-slate-400">
                      {sla.lastOutageTime ?? 'None'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
