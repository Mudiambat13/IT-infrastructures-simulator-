import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Cpu,
  Globe,
  HardDrive,
  Network,
  Server,
  ShieldAlert,
  Waypoints,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { InfrastructureState, SiteId } from '../types/infra';
import { getStatusLabel, getStatusSurfaceClass } from '../utils/formatters';

interface NocDashboardProps {
  state: InfrastructureState;
  onAcknowledgeAlert: (id: string) => void;
  onResolveAlert: (id: string) => void;
  onSelectSite: (siteId: SiteId) => void;
  onNavigate: (tab: 'topology' | 'datacenter' | 'vpn' | 'firewall') => void;
}

export const NocDashboard: React.FC<NocDashboardProps> = ({
  state,
  onAcknowledgeAlert,
  onResolveAlert,
  onSelectSite,
  onNavigate,
}) => {
  const [alertFilter, setAlertFilter] = useState<'open' | 'all'>('open');

  const onlineNet = state.networkDevices.filter(
    (d) => d.status === 'online' || d.status === 'degraded'
  ).length;
  const netAvail = ((onlineNet / Math.max(1, state.networkDevices.length)) * 100).toFixed(1);

  const onlineSrv = state.servers.filter(
    (s) => s.serviceStatus === 'online' || s.serviceStatus === 'degraded'
  ).length;
  const srvAvail = ((onlineSrv / Math.max(1, state.servers.length)) * 100).toFixed(1);

  const activeVpns = state.vpns.filter((v) => v.status === 'established').length;
  const activeWan = state.links.filter((l) => l.isWan && l.status !== 'down').length;
  const totalWan = state.links.filter((l) => l.isWan).length;

  const totalThroughputGbps = (
    state.servers.reduce((acc, s) => acc + s.networkThroughputMbps, 0) / 1000
  ).toFixed(2);

  const avgCpu = Math.round(
    state.servers.reduce((a, s) => a + s.cpuUtilization, 0) / Math.max(1, state.servers.length)
  );
  const avgRam = Math.round(
    state.servers.reduce((a, s) => a + s.ramUtilization, 0) / Math.max(1, state.servers.length)
  );
  const avgDisk = Math.round(
    state.servers.reduce((a, s) => a + s.storageUtilization, 0) / Math.max(1, state.servers.length)
  );

  const latestTelemetry = state.telemetryHistory[state.telemetryHistory.length - 1];
  const openAlerts = state.alerts.filter((a) => !a.resolved);
  const displayedAlerts = alertFilter === 'open' ? openAlerts : state.alerts;

  return (
    <div className="p-6 space-y-6">
      {/* Primary KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-[#111827] border border-slate-800 rounded-lg p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Network Availability</span>
            <Network className="w-4 h-4 text-sky-400" />
          </div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="font-mono text-2xl font-semibold text-slate-100 tabular-nums">
              {netAvail}%
            </span>
            <span className="font-mono text-xs text-slate-400 tabular-nums">
              {onlineNet}/{state.networkDevices.length} devices up
            </span>
          </div>
          <div className="mt-2 text-xs text-slate-400">
            Latency {latestTelemetry?.latencyMs ?? 14.5} ms · Loss {latestTelemetry?.packetLossPct ?? 0.02}%
          </div>
        </div>

        <div className="bg-[#111827] border border-slate-800 rounded-lg p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Server Fleet Availability</span>
            <Server className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="font-mono text-2xl font-semibold text-slate-100 tabular-nums">
              {srvAvail}%
            </span>
            <span className="font-mono text-xs text-slate-400 tabular-nums">
              {onlineSrv}/{state.servers.length} hosts active
            </span>
          </div>
          <div className="mt-2 text-xs text-slate-400">
            Avg CPU {avgCpu}% · RAM {avgRam}% · Disk {avgDisk}%
          </div>
        </div>

        <div className="bg-[#111827] border border-slate-800 rounded-lg p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>WAN & VPN Connectivity</span>
            <Waypoints className="w-4 h-4 text-sky-400" />
          </div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="font-mono text-2xl font-semibold text-slate-100 tabular-nums">
              {activeVpns}/{state.vpns.length}
            </span>
            <span className="font-mono text-xs text-slate-400 tabular-nums">
              WAN {activeWan}/{totalWan} links
            </span>
          </div>
          <div className="mt-2 text-xs text-slate-400">
            Aggregate DC I/O {totalThroughputGbps} Gbps
          </div>
        </div>

        <div className="bg-[#111827] border border-slate-800 rounded-lg p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Active NOC Incidents</span>
            <ShieldAlert
              className={`w-4 h-4 ${openAlerts.some((a) => a.severity === 'critical') ? 'text-rose-400' : 'text-amber-400'}`}
            />
          </div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="font-mono text-2xl font-semibold text-slate-100 tabular-nums">
              {openAlerts.length}
            </span>
            <span className="font-mono text-xs text-rose-400 tabular-nums">
              {openAlerts.filter((a) => a.severity === 'critical').length} critical
            </span>
          </div>
          <div className="mt-2 text-xs text-slate-400">
            DNS {state.services.dnsOperational ? 'Online' : 'Down'} · DHCP {state.services.dhcpOperational ? 'Online' : 'Down'}
          </div>
        </div>
      </div>

      {/* Real-Time Historical Telemetry Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-[#111827] border border-slate-800 rounded-lg p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-display text-sm font-semibold text-slate-100">
                Aggregate Throughput & Compute Load
              </h2>
              <p className="text-xs text-slate-400">
                Data center bandwidth (Gbps) vs fleet CPU & RAM utilization (%)
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('datacenter')}
              className="text-xs text-sky-400 hover:text-sky-300 font-medium whitespace-nowrap"
            >
              Inspect Servers
            </button>
          </div>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={state.telemetryHistory}>
                <defs>
                  <linearGradient id="bwGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0EA5E9" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#0EA5E9" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
                <XAxis dataKey="time" stroke="#64748B" fontSize={11} tickLine={false} />
                <YAxis stroke="#64748B" fontSize={11} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0F172A',
                    borderColor: '#334155',
                    fontSize: '12px',
                    color: '#F1F5F9',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="avgCpuPct"
                  name="Avg CPU (%)"
                  stroke="#0EA5E9"
                  fill="url(#bwGrad)"
                  strokeWidth={2}
                />
                <Line
                  type="monotone"
                  dataKey="avgRamPct"
                  name="Avg RAM (%)"
                  stroke="#10B981"
                  dot={false}
                  strokeWidth={1.8}
                />
                <Line
                  type="monotone"
                  dataKey="bandwidthGbps"
                  name="Throughput (Gbps)"
                  stroke="#F59E0B"
                  dot={false}
                  strokeWidth={1.8}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-[#111827] border border-slate-800 rounded-lg p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-display text-sm font-semibold text-slate-100">
                WAN Latency & Infrastructure Availability
              </h2>
              <p className="text-xs text-slate-400">
                Inter-site round-trip latency (ms) and network/server SLA (%)
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('vpn')}
              className="text-xs text-sky-400 hover:text-sky-300 font-medium whitespace-nowrap"
            >
              Inspect WAN & VPN
            </button>
          </div>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={state.telemetryHistory}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
                <XAxis dataKey="time" stroke="#64748B" fontSize={11} tickLine={false} />
                <YAxis stroke="#64748B" fontSize={11} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0F172A',
                    borderColor: '#334155',
                    fontSize: '12px',
                    color: '#F1F5F9',
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="networkAvailabilityPct"
                  name="Network Avail (%)"
                  stroke="#10B981"
                  dot={false}
                  strokeWidth={2}
                />
                <Line
                  type="monotone"
                  dataKey="serverAvailabilityPct"
                  name="Server Avail (%)"
                  stroke="#38BDF8"
                  dot={false}
                  strokeWidth={1.8}
                />
                <Line
                  type="monotone"
                  dataKey="latencyMs"
                  name="WAN Latency (ms)"
                  stroke="#F59E0B"
                  dot={false}
                  strokeWidth={1.8}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Multi-Site Matrix + Incident Log */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="xl:col-span-5 bg-[#111827] border border-slate-800 rounded-lg p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-sm font-semibold text-slate-100">
              Multi-Site Enterprise Health (10 Entités Afrique)
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('topology')}
              className="text-xs text-sky-400 hover:text-sky-300 font-medium whitespace-nowrap"
            >
              Open Topology Map
            </button>
          </div>
          <div className="divide-y divide-slate-800/80 max-h-80 overflow-y-auto pr-1">
            {state.sites.map((site) => {
              const siteDevs = state.networkDevices.filter((d) => d.siteId === site.id);
              const siteDevsUp = siteDevs.filter(
                (d) => d.status === 'online' || d.status === 'degraded'
              ).length;
              const siteSrvs = state.servers.filter((s) => s.siteId === site.id);
              return (
                <div
                  key={site.id}
                  onClick={() => onSelectSite(site.id)}
                  className="py-3 flex items-center justify-between gap-3 hover:bg-slate-800/40 px-2 -mx-2 rounded cursor-pointer transition-colors"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-100 truncate">
                      {site.name}
                    </div>
                    <div className="text-xs text-slate-400 font-mono tabular-nums truncate">
                      {site.subnetCidr} · {site.publicWanIp}
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <div className="text-right font-mono text-xs text-slate-400 tabular-nums">
                      <div>{siteDevsUp}/{siteDevs.length} net</div>
                      <div>{siteSrvs.length} srv</div>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-xs font-medium whitespace-nowrap ${getStatusSurfaceClass(
                        site.wanStatus
                      )}`}
                    >
                      {getStatusLabel(site.wanStatus)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="xl:col-span-7 bg-[#111827] border border-slate-800 rounded-lg p-5 flex flex-col">
          <div className="flex items-center justify-between gap-4 mb-4">
            <div>
              <h2 className="font-display text-sm font-semibold text-slate-100">
                Alert Management & Incident History
              </h2>
              <p className="text-xs text-slate-400">
                Real-time fault propagation events across switches, WAN/VPN, servers, and security zones
              </p>
            </div>
            <div className="flex items-center bg-slate-900 border border-slate-800 rounded-md p-0.5 shrink-0">
              <button
                type="button"
                onClick={() => setAlertFilter('open')}
                className={`px-2.5 py-1 text-xs rounded transition-colors ${
                  alertFilter === 'open' ? 'bg-slate-800 text-slate-100' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Active ({openAlerts.length})
              </button>
              <button
                type="button"
                onClick={() => setAlertFilter('all')}
                className={`px-2.5 py-1 text-xs rounded transition-colors ${
                  alertFilter === 'all' ? 'bg-slate-800 text-slate-100' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                History ({state.alerts.length})
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto max-h-80 divide-y divide-slate-800/80">
            {displayedAlerts.length === 0 ? (
              <div className="py-12 text-center text-sm text-slate-400 flex flex-col items-center gap-2">
                <CheckCircle2 className="w-6 h-6 text-emerald-400" />
                <span>All enterprise systems nominal. No active incidents.</span>
              </div>
            ) : (
              displayedAlerts.map((alert) => (
                <div key={alert.id} className="py-3 flex items-start justify-between gap-4">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <AlertTriangle
                      className={`w-4 h-4 mt-0.5 shrink-0 ${
                        alert.resolved
                          ? 'text-slate-500'
                          : alert.severity === 'critical'
                          ? 'text-rose-400'
                          : 'text-amber-400'
                      }`}
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-xs text-slate-400 flex-wrap">
                        <span className="font-mono tabular-nums">{alert.timestamp}</span>
                        <span>·</span>
                        <span className="font-medium text-slate-200">{alert.sourceName}</span>
                        <span>·</span>
                        <span>{alert.category}</span>
                        {alert.resolved && (
                          <>
                            <span>·</span>
                            <span className="text-emerald-400 font-medium">Resolved</span>
                          </>
                        )}
                      </div>
                      <p className={`mt-1 text-xs ${alert.resolved ? 'text-slate-500' : 'text-slate-200'}`}>
                        {alert.message}
                      </p>
                    </div>
                  </div>
                  {!alert.resolved && (
                    <div className="flex items-center gap-1.5 shrink-0">
                      {!alert.acknowledged && (
                        <button
                          type="button"
                          onClick={() => onAcknowledgeAlert(alert.id)}
                          className="px-2 py-1 text-xs rounded border border-slate-700 text-slate-300 hover:bg-slate-800 whitespace-nowrap"
                        >
                          Acknowledge
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onResolveAlert(alert.id)}
                        className="px-2 py-1 text-xs rounded border border-slate-700 text-slate-300 hover:bg-slate-800 whitespace-nowrap"
                      >
                        Dismiss
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Core Platform Service Health Bar */}
      <div className="bg-[#111827] border border-slate-800 rounded-lg p-4 grid grid-cols-2 md:grid-cols-5 gap-4 text-xs">
        <div className="flex items-center gap-2.5">
          <Globe className="w-4 h-4 text-sky-400 shrink-0" />
          <div>
            <div className="text-slate-400">DNS (company.local)</div>
            <div className={state.services.dnsOperational ? 'text-emerald-400 font-medium' : 'text-rose-400 font-medium'}>
              {state.services.dnsOperational ? 'Resolving Queries' : 'Service Failed'}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2.5">
          <HardDrive className="w-4 h-4 text-sky-400 shrink-0" />
          <div>
            <div className="text-slate-400">DHCP Scope Pool</div>
            <div className={state.services.dhcpOperational ? 'text-emerald-400 font-medium' : 'text-rose-400 font-medium'}>
              {state.services.dhcpOperational ? 'Issuing Leases' : 'Pool Offline'}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2.5">
          <Cpu className="w-4 h-4 text-sky-400 shrink-0" />
          <div>
            <div className="text-slate-400">Active Directory</div>
            <div className={state.services.adDomainOperational ? 'text-emerald-400 font-medium' : 'text-rose-400 font-medium'}>
              {state.services.adDomainOperational ? 'DC01 Replicating' : 'DC Unreachable'}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2.5">
          <Network className="w-4 h-4 text-sky-400 shrink-0" />
          <div>
            <div className="text-slate-400">Routing / OSPF / STP</div>
            <div className="text-emerald-400 font-medium">Converged</div>
          </div>
        </div>
        <div className="flex items-center gap-2.5">
          <ShieldAlert className="w-4 h-4 text-sky-400 shrink-0" />
          <div>
            <div className="text-slate-400">Web Apps Online</div>
            <div className="font-mono text-slate-200 tabular-nums">
              {state.webApps.filter((w) => w.status === 'online').length}/{state.webApps.length} healthy
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
