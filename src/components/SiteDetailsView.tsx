import React, { useState } from 'react';
import {
  Activity,
  ChevronDown,
  ChevronRight,
  Cpu,
  Database,
  Globe,
  HardDrive,
  Laptop,
  Network,
  Power,
  RefreshCw,
  Server,
  Share2,
  ShieldAlert,
  Users,
  Waypoints,
  WifiOff,
  Wrench,
  Zap,
} from 'lucide-react';
import {
  InfrastructureState,
  ServerControlAction,
  SiteId,
} from '../types/infra';
import {
  formatBandwidth,
  formatUptime,
  getStatusLabel,
  getStatusSurfaceClass,
  getStatusTextClass,
} from '../utils/formatters';

interface SiteDetailsViewProps {
  state: InfrastructureState;
  selectedSiteId: SiteId;
  onSelectSiteId: (siteId: SiteId) => void;
  onServerAction: (serverId: string, action: ServerControlAction) => void;
  onToggleDevicePower: (deviceId: string) => void;
  onToggleDeviceCongestion: (deviceId: string) => void;
  onToggleSwitchPort: (deviceId: string, portNumber: number) => void;
  onToggleLinkAdmin: (linkId: string) => void;
  onToggleLinkCongestion: (linkId: string) => void;
  onToggleSiteInternet: (siteId: SiteId) => void;
  onVpnAction: (vpnId: string, action: 'establish' | 'disconnect' | 'restart' | 'fail') => void;
  onEndpointAction: (epId: string, action: 'toggle_connect' | 'renew_dhcp' | 'restart' | 'toggle_failure') => void;
  onAcknowledgeAlert: (id: string) => void;
  onResolveAlert: (id: string) => void;
  onOpenSiteTopology: (siteId: SiteId) => void;
}

const SITE_CODES: Record<SiteId, string> = {
  'site-hq': 'JNB',
  'site-plant': 'LBB',
  'site-mine-a': 'KWZ',
  'site-mine-b': 'OUZ',
  'site-admin': 'CMN',
  'site-remote': 'NBO',
  'site-dakar': 'DKR',
  'site-abidjan': 'ABJ',
  'site-lagos': 'LOS',
  'site-accra': 'ACC',
};

type SiteLayerTab = 'all' | 'compute' | 'network' | 'wan-vlan' | 'endpoints-apps';

function inferSiteVlanSubnet(siteCidr: string, vlanId: number): { subnet: string; gateway: string } {
  const parts = siteCidr.split('/')[0].split('.');
  const prefix = `${parts[0]}.${parts[1]}`;
  if (vlanId === 50) return { subnet: '192.168.100.0/24', gateway: '192.168.100.1' };
  if (vlanId === 100) return { subnet: '172.16.100.0/24', gateway: '172.16.100.1' };
  if (vlanId === 200) return { subnet: `${prefix === '10.20' ? '172.16.10' : `${prefix}.200`}.0/24`, gateway: `${prefix === '10.20' ? '172.16.10' : `${prefix}.200`}.1` };
  if (vlanId === 210) return { subnet: `${prefix === '10.20' ? '172.16.20' : `${prefix}.210`}.0/24`, gateway: `${prefix === '10.20' ? '172.16.20' : `${prefix}.210`}.1` };
  if (vlanId === 220) return { subnet: `${prefix === '10.20' ? '172.16.30' : `${prefix}.220`}.0/24`, gateway: `${prefix === '10.20' ? '172.16.30' : `${prefix}.220`}.1` };
  return { subnet: `${prefix}.${vlanId}.0/24`, gateway: `${prefix}.${vlanId}.1` };
}

export const SiteDetailsView: React.FC<SiteDetailsViewProps> = ({
  state,
  selectedSiteId,
  onSelectSiteId,
  onServerAction,
  onToggleDevicePower,
  onToggleDeviceCongestion,
  onToggleSwitchPort,
  onToggleLinkAdmin,
  onToggleLinkCongestion,
  onToggleSiteInternet,
  onVpnAction,
  onEndpointAction,
  onAcknowledgeAlert,
  onResolveAlert,
  onOpenSiteTopology,
}) => {
  const [layerTab, setLayerTab] = useState<SiteLayerTab>('all');
  const [expandedDeviceIds, setExpandedDeviceIds] = useState<Record<string, boolean>>({});

  const site = state.sites.find((s) => s.id === selectedSiteId) ?? state.sites[0];
  const siteMap = new Map(state.sites.map((s) => [s.id, s]));

  const siteRacks = state.racks.filter((r) => r.siteId === site.id);
  const siteServers = state.servers.filter((s) => s.siteId === site.id);
  const siteDevices = state.networkDevices.filter((d) => d.siteId === site.id);
  const siteLocalLinks = state.links.filter(
    (l) => !l.isWan && l.sourceSiteId === site.id && l.targetSiteId === site.id
  );
  const siteWanLinks = state.links.filter(
    (l) => l.isWan && (l.sourceSiteId === site.id || l.targetSiteId === site.id)
  );
  const siteVpns = state.vpns.filter(
    (v) => v.sourceSiteId === site.id || v.targetSiteId === site.id
  );
  const siteDhcpScopes = state.dhcpScopes.filter((d) => d.siteId === site.id);
  const siteDhcpLeases = state.dhcpLeases.filter((l) => l.siteId === site.id);
  const siteEndpoints = state.endpoints.filter((e) => e.siteId === site.id);
  const siteUsers = state.adUsers.filter((u) => u.siteId === site.id);
  const siteComputers = state.adComputers.filter((c) => c.siteId === site.id);
  const siteOt = state.otEquipment.filter((o) => o.siteId === site.id);
  const siteServerIds = new Set(siteServers.map((s) => s.id));
  const siteWebApps = state.webApps.filter((w) => siteServerIds.has(w.serverId));
  const siteBackups = state.backupJobs.filter(
    (b) => b.sourceSiteId === site.id || b.targetSiteId === site.id
  );
  const siteDrPlans = state.drPlans.filter(
    (d) => d.primarySiteId === site.id || d.drSiteId === site.id
  );
  const siteAlerts = state.alerts.filter((a) => a.siteId === site.id && !a.resolved);
  const siteSla = state.siteSla[site.id];

  // Build site-specific VLAN list cleanly
  const vlanMap = new Map<number, { id: number; name: string; subnet: string; gateway: string; zone: string }>();
  state.vlans
    .filter((v) => v.siteId === site.id)
    .forEach((v) => vlanMap.set(v.id, { id: v.id, name: v.name, subnet: v.subnet, gateway: v.gateway, zone: v.zone }));

  const globalVlanMeta = new Map(state.vlans.map((v) => [v.id, v]));
  const referencedVlanIds = new Set<number>([
    ...siteServers.map((s) => s.vlanId),
    ...siteEndpoints.map((e) => e.vlanId),
    ...siteDevices.flatMap((d) =>
      d.ports
        .filter((p) => p.linkUp && p.vlanId !== 900 && p.vlanId !== 999)
        .map((p) => p.vlanId)
    ),
  ]);
  referencedVlanIds.forEach((vid) => {
    if (!vlanMap.has(vid)) {
      const meta = globalVlanMeta.get(vid);
      const inferred = inferSiteVlanSubnet(site.subnetCidr, vid);
      vlanMap.set(vid, {
        id: vid,
        name: meta?.name ?? `SITE-VLAN-${vid}`,
        subnet: inferred.subnet,
        gateway: inferred.gateway,
        zone: meta?.zone ?? 'Corporate LAN',
      });
    }
  });
  const siteVlans = Array.from(vlanMap.values()).sort((a, b) => a.id - b.id);

  // Aggregate Site Metrics
  const serversOnline = siteServers.filter(
    (s) => s.serviceStatus === 'online' || s.serviceStatus === 'degraded'
  ).length;
  const avgCpu = siteServers.length
    ? Math.round(siteServers.reduce((acc, s) => acc + s.cpuUtilization, 0) / siteServers.length)
    : 0;
  const avgRam = siteServers.length
    ? Math.round(siteServers.reduce((acc, s) => acc + s.ramUtilization, 0) / siteServers.length)
    : 0;
  const totalStorageTb = siteServers.reduce((acc, s) => acc + s.storageTotalTb, 0);

  const devicesOnline = siteDevices.filter(
    (d) => d.status === 'online' || d.status === 'degraded'
  ).length;
  const totalPorts = siteDevices.reduce((acc, d) => acc + d.ports.length, 0);
  const activePorts = siteDevices.reduce(
    (acc, d) => acc + d.ports.filter((p) => p.linkUp).length,
    0
  );

  const endpointsOnline = siteEndpoints.filter((e) => e.connectionStatus === 'online').length;
  const totalRackUnits = siteRacks.reduce((acc, r) => acc + r.totalUnits, 0);
  const totalPowerKw = siteRacks.reduce((acc, r) => acc + r.powerDrawKw, 0).toFixed(1);
  const maxAmbientC = siteRacks.length
    ? Math.max(...siteRacks.map((r) => r.ambientTempC)).toFixed(1)
    : '0.0';

  const toggleExpandDevice = (devId: string) => {
    setExpandedDeviceIds((prev) => ({ ...prev, [devId]: !prev[devId] }));
  };

  const showCompute = layerTab === 'all' || layerTab === 'compute';
  const showNetwork = layerTab === 'all' || layerTab === 'network';
  const showWanVlan = layerTab === 'all' || layerTab === 'wan-vlan';
  const showEndpointsApps = layerTab === 'all' || layerTab === 'endpoints-apps';

  return (
    <div className="p-6 space-y-6">
      {/* 10 African Entities Selector Grid */}
      <div className="bg-[#111827] border border-slate-800 rounded-lg p-4 space-y-3">
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div>
            <h2 className="font-display text-sm font-semibold text-slate-100">
              Select African Entity ({state.sites.length} Sites)
            </h2>
            <p className="text-xs text-slate-400">
              Inspect servers, racks, switches, ports, VLANs, DHCP, WAN/VPN links, endpoints, and identity per site
            </p>
          </div>
          <div className="text-xs font-mono text-slate-400 tabular-nums">
            Active Focus: {SITE_CODES[site.id]} · {site.subnetCidr}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
          {state.sites.map((s) => {
            const isSelected = s.id === site.id;
            const sServers = state.servers.filter((x) => x.siteId === s.id).length;
            const sNet = state.networkDevices.filter((x) => x.siteId === s.id).length;
            const sAlerts = state.alerts.filter((a) => !a.resolved && a.siteId === s.id).length;

            return (
              <button
                key={s.id}
                type="button"
                onClick={() => onSelectSiteId(s.id)}
                className={`text-left p-3 rounded-md border transition-colors ${
                  isSelected
                    ? 'bg-sky-500/15 border-sky-500/50 text-slate-100'
                    : 'bg-slate-900/60 border-slate-800 text-slate-300 hover:bg-slate-800/70 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-semibold text-sky-300">
                    {SITE_CODES[s.id]}
                  </span>
                  <span className={`font-mono text-[10px] font-medium ${getStatusTextClass(s.wanStatus)}`}>
                    {getStatusLabel(s.wanStatus)}
                  </span>
                </div>
                <div className="mt-1 text-xs font-medium text-slate-100 truncate">
                  {s.shortName}
                </div>
                <div className="mt-1 flex items-center justify-between text-[11px] font-mono text-slate-400 tabular-nums">
                  <span>{sServers} srv · {sNet} net</span>
                  {sAlerts > 0 && (
                    <span className="text-amber-400 font-medium">{sAlerts} alt</span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected Site Identity Header */}
      <div className="bg-[#111827] border border-slate-800 rounded-lg p-5 space-y-4">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-2 text-xs text-slate-400 font-mono flex-wrap">
              <span className="text-sky-400 font-semibold">{SITE_CODES[site.id]}</span>
              <span aria-hidden="true">·</span>
              <span>{site.region}</span>
              <span aria-hidden="true">·</span>
              <span>{site.latitudeLabel}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                SLA {siteSla ? siteSla.availabilityPct.toFixed(2) : '100.00'}%
              </span>
            </div>
            <h2 className="font-display text-lg font-semibold text-slate-100">
              {site.name}
            </h2>
            <p className="text-xs text-slate-300 max-w-3xl">{site.description}</p>
          </div>

          <div className="flex items-center gap-2 flex-wrap shrink-0">
            <span
              className={`px-2.5 py-1 rounded border text-xs font-medium whitespace-nowrap ${getStatusSurfaceClass(
                site.wanStatus
              )}`}
            >
              WAN {getStatusLabel(site.wanStatus)}
            </span>
            <button
              type="button"
              onClick={() => onOpenSiteTopology(site.id)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-sky-600 text-white hover:bg-sky-500 text-xs font-medium whitespace-nowrap"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>Site Topology</span>
            </button>
            <button
              type="button"
              onClick={() => onToggleSiteInternet(site.id)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded border text-xs font-medium whitespace-nowrap ${
                site.internetUp
                  ? 'border-rose-500/30 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20'
                  : 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
              }`}
            >
              <WifiOff className="w-3.5 h-3.5" />
              <span>{site.internetUp ? 'Simulate ISP Outage' : 'Restore ISP Circuit'}</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-3 border-t border-slate-800 text-xs font-mono tabular-nums">
          <div>
            <div className="text-slate-400 text-[11px]">Local IPv4 Subnet</div>
            <div className="text-slate-100 mt-0.5">{site.subnetCidr}</div>
          </div>
          <div>
            <div className="text-slate-400 text-[11px]">Public WAN IPv4</div>
            <div className="text-slate-100 mt-0.5">{site.publicWanIp}</div>
          </div>
          <div>
            <div className="text-slate-400 text-[11px]">ISP & Undersea/Fiber Carrier</div>
            <div className="text-slate-100 mt-0.5 truncate">{site.ispProvider}</div>
          </div>
          <div>
            <div className="text-slate-400 text-[11px]">Internet Uplink Circuit</div>
            <div className={`mt-0.5 ${site.internetUp ? 'text-emerald-400' : 'text-rose-400'}`}>
              {site.internetUp ? 'Active (Carrier Up)' : 'Disconnected (Circuit Cut)'}
            </div>
          </div>
        </div>
      </div>

      {/* Site KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-[#111827] border border-slate-800 rounded-lg p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Compute & Storage Hosts</span>
            <Server className="w-4 h-4 text-sky-400" />
          </div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="font-mono text-2xl font-semibold text-slate-100 tabular-nums">
              {serversOnline}/{siteServers.length}
            </span>
            <span className="font-mono text-xs text-slate-400 tabular-nums">
              {totalStorageTb} TB total
            </span>
          </div>
          <div className="mt-1.5 text-xs font-mono text-slate-400 tabular-nums">
            Avg CPU {avgCpu}% · RAM {avgRam}%
          </div>
        </div>

        <div className="bg-[#111827] border border-slate-800 rounded-lg p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Switching & Routing Gear</span>
            <Network className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="font-mono text-2xl font-semibold text-slate-100 tabular-nums">
              {devicesOnline}/{siteDevices.length}
            </span>
            <span className="font-mono text-xs text-slate-400 tabular-nums">
              {siteLocalLinks.length} intra-links
            </span>
          </div>
          <div className="mt-1.5 text-xs font-mono text-slate-400 tabular-nums">
            Ports {activePorts}/{totalPorts} linked · {siteVlans.length} VLANs
          </div>
        </div>

        <div className="bg-[#111827] border border-slate-800 rounded-lg p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Endpoints & AD Accounts</span>
            <Laptop className="w-4 h-4 text-sky-400" />
          </div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="font-mono text-2xl font-semibold text-slate-100 tabular-nums">
              {endpointsOnline}/{siteEndpoints.length}
            </span>
            <span className="font-mono text-xs text-slate-400 tabular-nums">
              {siteDhcpLeases.length} DHCP leases
            </span>
          </div>
          <div className="mt-1.5 text-xs font-mono text-slate-400 tabular-nums">
            {siteUsers.length} AD users · {siteComputers.length} domain hosts
          </div>
        </div>

        <div className="bg-[#111827] border border-slate-800 rounded-lg p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Racks, Power & Incidents</span>
            <HardDrive className="w-4 h-4 text-amber-400" />
          </div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="font-mono text-2xl font-semibold text-slate-100 tabular-nums">
              {siteRacks.length} {siteRacks.length === 1 ? 'Rack' : 'Racks'}
            </span>
            <span className="font-mono text-xs text-slate-400 tabular-nums">
              {totalRackUnits}U total
            </span>
          </div>
          <div className="mt-1.5 text-xs font-mono text-slate-400 tabular-nums">
            {totalPowerKw} kW · {maxAmbientC} °C · {siteAlerts.length} open alerts
          </div>
        </div>
      </div>

      {/* Layer Segmented Filter */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-center bg-[#111827] border border-slate-800 rounded-md p-1 text-xs flex-wrap gap-1">
          {(
            [
              { id: 'all', label: 'All Site Layers' },
              { id: 'compute', label: `Compute & Racks (${siteServers.length})` },
              { id: 'network', label: `Network & Ports (${siteDevices.length})` },
              { id: 'wan-vlan', label: `WAN, VPN & VLANs (${siteWanLinks.length + siteVpns.length})` },
              { id: 'endpoints-apps', label: `Endpoints, AD & OT (${siteEndpoints.length + siteOt.length})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setLayerTab(tab.id)}
              className={`px-3 py-1.5 rounded font-medium transition-colors whitespace-nowrap ${
                layerTab === tab.id
                  ? 'bg-sky-600 text-white'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Active Alerts for this Site (if any) */}
      {siteAlerts.length > 0 && (
        <div className="bg-[#111827] border border-slate-800 rounded-lg overflow-hidden">
          <div className="px-5 py-3 border-b border-slate-800 flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-100">
              <ShieldAlert className="w-4 h-4 text-amber-400" />
              <span>Active Incidents at {site.shortName} ({siteAlerts.length})</span>
            </div>
          </div>
          <div className="divide-y divide-slate-800/80">
            {siteAlerts.map((al) => (
              <div key={al.id} className="px-5 py-3 flex items-center justify-between gap-4 flex-wrap text-xs">
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-2 font-mono">
                    <span className={al.severity === 'critical' ? 'text-rose-400 font-semibold' : 'text-amber-400 font-semibold'}>
                      {al.severity.toUpperCase()}
                    </span>
                    <span className="text-slate-500">·</span>
                    <span className="text-slate-300">{al.sourceName}</span>
                    <span className="text-slate-500">·</span>
                    <span className="text-slate-400 tabular-nums">{al.timestamp}</span>
                  </div>
                  <div className="text-slate-200">{al.message}</div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {!al.acknowledged && (
                    <button
                      type="button"
                      onClick={() => onAcknowledgeAlert(al.id)}
                      className="px-2.5 py-1 rounded border border-slate-700 text-slate-300 hover:bg-slate-800"
                    >
                      Acknowledge
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onResolveAlert(al.id)}
                    className="px-2.5 py-1 rounded border border-emerald-500/30 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20"
                  >
                    Resolve
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SECTION 1: Physical Racks & Compute Servers */}
      {showCompute && (
        <div className="space-y-4">
          {/* Physical Racks */}
          <div className="bg-[#111827] border border-slate-800 rounded-lg overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between">
              <h3 className="font-display text-sm font-semibold text-slate-100">
                Physical Racks & Facilities ({siteRacks.length})
              </h3>
              <span className="text-xs font-mono text-slate-400 tabular-nums">
                Total {totalPowerKw} kW · Peak {maxAmbientC} °C
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-800 bg-slate-900/60 text-slate-400">
                    <th className="py-2.5 px-4 font-medium">Rack ID</th>
                    <th className="py-2.5 px-4 font-medium">Facility Room</th>
                    <th className="py-2.5 px-4 font-medium">Capacity</th>
                    <th className="py-2.5 px-4 font-medium">Power Draw</th>
                    <th className="py-2.5 px-4 font-medium">Ambient Temp</th>
                    <th className="py-2.5 px-4 font-medium">Installed Hardware</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80">
                  {siteRacks.map((rack) => {
                    const rackDevs = siteDevices.filter((d) => d.rackId === rack.id);
                    const rackSrvs = siteServers.filter((s) => s.rackId === rack.id);
                    return (
                      <tr key={rack.id} className="hover:bg-slate-800/35">
                        <td className="py-2.5 px-4 font-mono font-medium text-slate-100">
                          {rack.name}
                        </td>
                        <td className="py-2.5 px-4 text-slate-300">{rack.room}</td>
                        <td className="py-2.5 px-4 font-mono text-slate-200 tabular-nums">
                          {rack.totalUnits}U
                        </td>
                        <td className="py-2.5 px-4 font-mono text-slate-200 tabular-nums">
                          {rack.powerDrawKw} kW
                        </td>
                        <td className="py-2.5 px-4 font-mono tabular-nums">
                          <span className={rack.ambientTempC >= 24.5 ? 'text-amber-400' : 'text-slate-200'}>
                            {rack.ambientTempC} °C
                          </span>
                        </td>
                        <td className="py-2.5 px-4 font-mono text-[11px] text-slate-400">
                          {rackDevs.length} net · {rackSrvs.length} servers
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Site Servers */}
          <div className="bg-[#111827] border border-slate-800 rounded-lg overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between">
              <h3 className="font-display text-sm font-semibold text-slate-100">
                Local Servers & Virtual Machines ({siteServers.length})
              </h3>
              <span className="text-xs font-mono text-slate-400 tabular-nums">
                {serversOnline}/{siteServers.length} online
              </span>
            </div>
            {siteServers.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-400">
                No dedicated servers deployed at this entity. Compute workloads route to Johannesburg Core DC.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-800 bg-slate-900/60 text-slate-400">
                      <th className="py-2.5 px-4 font-medium">Hostname & Role</th>
                      <th className="py-2.5 px-4 font-medium">IP / VLAN / OS</th>
                      <th className="py-2.5 px-4 font-medium">Hosted Services</th>
                      <th className="py-2.5 px-4 font-medium">CPU / RAM / Disk</th>
                      <th className="py-2.5 px-4 font-medium">Uptime & I/O</th>
                      <th className="py-2.5 px-4 font-medium">Status</th>
                      <th className="py-2.5 px-4 font-medium text-right">Controls</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/80">
                    {siteServers.map((srv) => (
                      <tr key={srv.id} className="hover:bg-slate-800/35">
                        <td className="py-2.5 px-4">
                          <div className="font-mono font-medium text-slate-100">{srv.hostname}</div>
                          <div className="text-[11px] text-slate-400">
                            {srv.role} · {srv.rackUnit}
                          </div>
                        </td>
                        <td className="py-2.5 px-4">
                          <div className="font-mono text-slate-200 tabular-nums">
                            {srv.ipAddress} · VLAN {srv.vlanId}
                          </div>
                          <div className="text-[11px] text-slate-400">{srv.os}</div>
                        </td>
                        <td className="py-2.5 px-4 text-[11px] text-slate-300">
                          {srv.services.join(' · ')}
                        </td>
                        <td className="py-2.5 px-4 font-mono tabular-nums text-slate-200">
                          <div>
                            CPU {srv.cpuUtilization}% · RAM {srv.ramUtilization}% ({srv.ramTotalGb}G)
                          </div>
                          <div className="text-[11px] text-slate-400">
                            Disk {srv.storageUtilization}% ({srv.storageTotalTb} TB) · {srv.temperatureC} °C
                          </div>
                        </td>
                        <td className="py-2.5 px-4 font-mono tabular-nums text-slate-300">
                          <div>{formatUptime(srv.uptimeSeconds)}</div>
                          <div className="text-[11px] text-slate-400">
                            {formatBandwidth(srv.networkThroughputMbps)}
                          </div>
                        </td>
                        <td className="py-2.5 px-4">
                          <span
                            className={`inline-flex px-2 py-0.5 rounded border text-[11px] font-medium whitespace-nowrap ${getStatusSurfaceClass(
                              srv.serviceStatus
                            )}`}
                          >
                            {getStatusLabel(srv.serviceStatus)}
                          </span>
                          {srv.monitoringSuppressed && (
                            <div className="mt-0.5 text-[10px] font-mono text-sky-400">
                              Alerts Suppressed
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 px-4 text-right">
                          <div className="flex items-center justify-end gap-1">
                            {srv.powerState !== 'running' ? (
                              <button
                                type="button"
                                onClick={() => onServerAction(srv.id, 'start')}
                                className="px-2 py-1 rounded border border-emerald-500/30 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20"
                              >
                                Start
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => onServerAction(srv.id, 'stop')}
                                title="Stop server"
                                className="p-1.5 rounded border border-slate-700 text-slate-300 hover:bg-rose-500/15 hover:text-rose-300"
                              >
                                <Power className="w-3.5 h-3.5" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => onServerAction(srv.id, 'restart')}
                              title="Restart server"
                              className="p-1.5 rounded border border-slate-700 text-slate-300 hover:bg-slate-800"
                            >
                              <RefreshCw className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onServerAction(srv.id, 'maintenance')}
                              title="Toggle maintenance mode"
                              className={`p-1.5 rounded border ${
                                srv.maintenanceMode || srv.scheduledMaintenance
                                  ? 'border-sky-500/40 bg-sky-500/15 text-sky-300'
                                  : 'border-slate-700 text-slate-300 hover:bg-slate-800'
                              }`}
                            >
                              <Wrench className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* SECTION 2: Network Equipment & Switch Port Matrix */}
      {showNetwork && (
        <div className="bg-[#111827] border border-slate-800 rounded-lg overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between flex-wrap gap-2">
            <div>
              <h3 className="font-display text-sm font-semibold text-slate-100">
                Network Equipment & Switch Ports ({siteDevices.length})
              </h3>
              <p className="text-xs text-slate-400">
                Routers, switches, firewalls, and access points deployed at {site.shortName} — expand any device to inspect and toggle ports
              </p>
            </div>
            <span className="text-xs font-mono text-slate-400 tabular-nums">
              {activePorts}/{totalPorts} active ports
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-800 bg-slate-900/60 text-slate-400">
                  <th className="py-2.5 px-4 font-medium">Device & Model</th>
                  <th className="py-2.5 px-4 font-medium">Mgmt IP / MAC</th>
                  <th className="py-2.5 px-4 font-medium">Zone & Protocols</th>
                  <th className="py-2.5 px-4 font-medium">CPU / Mem / Ports</th>
                  <th className="py-2.5 px-4 font-medium">Status</th>
                  <th className="py-2.5 px-4 font-medium text-right">Controls</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {siteDevices.map((dev) => {
                  const isExpanded = Boolean(expandedDeviceIds[dev.id]);
                  const linkedCount = dev.ports.filter((p) => p.linkUp).length;
                  return (
                    <React.Fragment key={dev.id}>
                      <tr className="hover:bg-slate-800/35">
                        <td className="py-2.5 px-4">
                          <button
                            type="button"
                            onClick={() => toggleExpandDevice(dev.id)}
                            className="flex items-center gap-1.5 text-left group"
                          >
                            {isExpanded ? (
                              <ChevronDown className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                            ) : (
                              <ChevronRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-sky-400 shrink-0" />
                            )}
                            <div>
                              <div className="font-mono font-medium text-slate-100">{dev.name}</div>
                              <div className="text-[11px] text-slate-400">
                                {dev.type} · {dev.model} ({dev.firmware})
                              </div>
                            </div>
                          </button>
                        </td>
                        <td className="py-2.5 px-4 font-mono tabular-nums">
                          <div className="text-slate-200">{dev.managementIp}</div>
                          <div className="text-[11px] text-slate-400">{dev.macAddress}</div>
                        </td>
                        <td className="py-2.5 px-4">
                          <div className="text-slate-200">{dev.zone}</div>
                          <div className="text-[11px] font-mono text-slate-400">
                            {dev.protocols.join(' · ')}
                          </div>
                        </td>
                        <td className="py-2.5 px-4 font-mono tabular-nums">
                          <div className="text-slate-200">
                            CPU {dev.cpuUsage}% · Mem {dev.memoryUsage}%
                          </div>
                          <div className="text-[11px] text-slate-400">
                            {linkedCount}/{dev.ports.length} ports up
                            {dev.ssid ? ` · SSID ${dev.ssid} (${dev.connectedClients ?? 0} clients)` : ''}
                          </div>
                        </td>
                        <td className="py-2.5 px-4">
                          <span
                            className={`inline-flex px-2 py-0.5 rounded border text-[11px] font-medium whitespace-nowrap ${getStatusSurfaceClass(
                              dev.status
                            )}`}
                          >
                            {getStatusLabel(dev.status)}
                          </span>
                        </td>
                        <td className="py-2.5 px-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => toggleExpandDevice(dev.id)}
                              className="px-2 py-1 rounded border border-slate-700 text-slate-300 hover:bg-slate-800 whitespace-nowrap"
                            >
                              {isExpanded ? 'Hide Ports' : 'Inspect Ports'}
                            </button>
                            <button
                              type="button"
                              onClick={() => onToggleDevicePower(dev.id)}
                              className={`px-2 py-1 rounded border text-[11px] font-medium whitespace-nowrap ${
                                dev.powerOn
                                  ? 'border-rose-500/30 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20'
                                  : 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
                              }`}
                            >
                              {dev.powerOn ? 'Power Off' : 'Power On'}
                            </button>
                            <button
                              type="button"
                              onClick={() => onToggleDeviceCongestion(dev.id)}
                              title="Toggle simulated congestion"
                              className={`p-1.5 rounded border ${
                                dev.congested
                                  ? 'border-amber-500/40 bg-amber-500/15 text-amber-300'
                                  : 'border-slate-700 text-slate-300 hover:bg-slate-800'
                              }`}
                            >
                              <Zap className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>

                      {isExpanded && (
                        <tr className="bg-slate-950/70">
                          <td colSpan={6} className="p-4">
                            <div className="text-[11px] font-mono text-slate-400 mb-2">
                              Port Allocation Table — {dev.name} ({dev.ports.length} interfaces)
                            </div>
                            <div className="overflow-x-auto border border-slate-800 rounded-md">
                              <table className="w-full text-left border-collapse text-[11px]">
                                <thead>
                                  <tr className="border-b border-slate-800 bg-slate-900 text-slate-400">
                                    <th className="py-2 px-3 font-medium">Port</th>
                                    <th className="py-2 px-3 font-medium">Mode / VLAN</th>
                                    <th className="py-2 px-3 font-medium">Connected Peer</th>
                                    <th className="py-2 px-3 font-medium">Speed / STP</th>
                                    <th className="py-2 px-3 font-medium">Traffic Rx / Tx</th>
                                    <th className="py-2 px-3 font-medium">Link State</th>
                                    <th className="py-2 px-3 font-medium text-right">Admin</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-800/70 font-mono tabular-nums">
                                  {dev.ports.slice(0, 12).map((p) => (
                                    <tr key={p.portNumber} className="hover:bg-slate-900/60">
                                      <td className="py-1.5 px-3 text-slate-200">
                                        #{p.portNumber} ({p.label})
                                      </td>
                                      <td className="py-1.5 px-3 text-slate-300">
                                        {p.mode} · V{p.vlanId}
                                      </td>
                                      <td className="py-1.5 px-3 text-slate-300">
                                        {p.connectedDeviceName ?? 'Unpatched'}
                                      </td>
                                      <td className="py-1.5 px-3 text-slate-400">
                                        {p.speedGbps}G · {p.stpState}
                                        {p.lacpGroup ? ` · ${p.lacpGroup}` : ''}
                                      </td>
                                      <td className="py-1.5 px-3 text-slate-300">
                                        {p.rxMbps} / {p.txMbps} Mbps
                                      </td>
                                      <td className="py-1.5 px-3">
                                        <span className={p.linkUp ? 'text-emerald-400' : 'text-slate-500'}>
                                          {p.linkUp ? 'UP' : 'DOWN'}
                                        </span>
                                      </td>
                                      <td className="py-1.5 px-3 text-right">
                                        <button
                                          type="button"
                                          onClick={() => onToggleSwitchPort(dev.id, p.portNumber)}
                                          className={`px-2 py-0.5 rounded border text-[10px] ${
                                            p.adminUp
                                              ? 'border-slate-700 text-slate-300 hover:bg-slate-800'
                                              : 'border-rose-500/40 bg-rose-500/15 text-rose-300'
                                          }`}
                                        >
                                          {p.adminUp ? 'Admin Up' : 'Shutdown'}
                                        </button>
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SECTION 3: VLANs, DHCP Scopes, WAN Links & VPN Tunnels */}
      {showWanVlan && (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
          {/* Site VLANs & DHCP Scopes */}
          <div className="bg-[#111827] border border-slate-800 rounded-lg overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Database className="w-4 h-4 text-sky-400" />
                <h3 className="font-display text-sm font-semibold text-slate-100">
                  Site VLANs ({siteVlans.length}) & DHCP Scopes ({siteDhcpScopes.length})
                </h3>
              </div>
            </div>
            <div className="p-4 space-y-4">
              <div className="overflow-x-auto border border-slate-800 rounded-md">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-800 bg-slate-900/60 text-slate-400">
                      <th className="py-2 px-3 font-medium">VLAN</th>
                      <th className="py-2 px-3 font-medium">Name</th>
                      <th className="py-2 px-3 font-medium">Subnet</th>
                      <th className="py-2 px-3 font-medium">Gateway</th>
                      <th className="py-2 px-3 font-medium">Zone</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/80 font-mono tabular-nums">
                    {siteVlans.map((v) => (
                      <tr key={v.id} className="hover:bg-slate-800/35">
                        <td className="py-2 px-3 text-sky-300 font-semibold">V{v.id}</td>
                        <td className="py-2 px-3 text-slate-100">{v.name}</td>
                        <td className="py-2 px-3 text-slate-200">{v.subnet}</td>
                        <td className="py-2 px-3 text-slate-300">{v.gateway}</td>
                        <td className="py-2 px-3 font-sans text-slate-400">{v.zone}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {siteDhcpScopes.length > 0 ? (
                <div className="space-y-2">
                  <div className="text-xs font-medium text-slate-300">DHCP Address Pools</div>
                  {siteDhcpScopes.map((sc) => {
                    const pct = Math.round((sc.activeLeases / Math.max(1, sc.totalAddresses)) * 100);
                    return (
                      <div key={sc.id} className="p-3 rounded-md bg-slate-900/70 border border-slate-800 text-xs space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-medium text-slate-100">{sc.name}</span>
                          <span className={`font-mono text-[11px] ${sc.enabled && state.services.dhcpOperational ? 'text-emerald-400' : 'text-rose-400'}`}>
                            {sc.enabled && state.services.dhcpOperational ? 'Active' : 'Disabled'}
                          </span>
                        </div>
                        <div className="font-mono text-[11px] text-slate-400 tabular-nums">
                          Pool {sc.rangeStart} – {sc.rangeEnd} · GW {sc.gateway} · DNS {sc.dnsServer}
                        </div>
                        <div className="flex items-center gap-2 font-mono text-[11px] tabular-nums">
                          <div className="flex-1 h-1.5 bg-slate-800 rounded overflow-hidden">
                            <div className="h-full bg-sky-500" style={{ width: `${pct}%` }} />
                          </div>
                          <span className="text-slate-300">
                            {sc.activeLeases}/{sc.totalAddresses} ({pct}%)
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="text-xs text-slate-400">
                  Static/OT addressing managed locally (no dynamic DHCP scope on this site).
                </div>
              )}
            </div>
          </div>

          {/* Site WAN Circuits & VPN Tunnels */}
          <div className="bg-[#111827] border border-slate-800 rounded-lg overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Waypoints className="w-4 h-4 text-sky-400" />
                <h3 className="font-display text-sm font-semibold text-slate-100">
                  WAN Circuits ({siteWanLinks.length}) & VPN Tunnels ({siteVpns.length})
                </h3>
              </div>
            </div>
            <div className="p-4 space-y-4">
              <div className="space-y-2">
                <div className="text-xs font-medium text-slate-300">Inter-Site WAN Links</div>
                <div className="divide-y divide-slate-800 border border-slate-800 rounded-md">
                  {siteWanLinks.map((lnk) => {
                    const peerId = lnk.sourceSiteId === site.id ? lnk.targetSiteId : lnk.sourceSiteId;
                    const peer = siteMap.get(peerId);
                    return (
                      <div key={lnk.id} className="p-3 flex items-center justify-between gap-3 text-xs flex-wrap">
                        <div className="min-w-0">
                          <div className="font-medium text-slate-100">
                            {SITE_CODES[site.id]} ↔ {SITE_CODES[peerId]} ({peer?.shortName})
                          </div>
                          <div className="font-mono text-[11px] text-slate-400 tabular-nums">
                            {lnk.mediaType} · {formatBandwidth(lnk.bandwidthMbps)} · {lnk.status === 'down' ? 'DOWN' : `${lnk.latencyMs} ms`} · Loss {lnk.packetLossPct}% · Load {lnk.utilizationPct}%
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className={`px-2 py-0.5 rounded border text-[11px] font-medium ${getStatusSurfaceClass(lnk.status)}`}>
                            {getStatusLabel(lnk.status)}
                          </span>
                          <button
                            type="button"
                            onClick={() => onToggleLinkAdmin(lnk.id)}
                            className={`px-2 py-1 rounded border text-[11px] font-medium ${
                              lnk.adminUp
                                ? 'border-rose-500/30 bg-rose-500/10 text-rose-300'
                                : 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300'
                            }`}
                          >
                            {lnk.adminUp ? 'Cut' : 'Restore'}
                          </button>
                          <button
                            type="button"
                            onClick={() => onToggleLinkCongestion(lnk.id)}
                            className="px-2 py-1 rounded border border-amber-500/30 bg-amber-500/10 text-amber-300 text-[11px] font-medium"
                          >
                            {lnk.congested ? 'Clear' : 'Congest'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <div className="text-xs font-medium text-slate-300">VPN Tunnels</div>
                <div className="divide-y divide-slate-800 border border-slate-800 rounded-md">
                  {siteVpns.map((vpn) => (
                    <div key={vpn.id} className="p-3 flex items-center justify-between gap-3 text-xs flex-wrap">
                      <div className="min-w-0">
                        <div className="font-mono font-medium text-slate-100">{vpn.name}</div>
                        <div className="text-[11px] text-slate-400 font-mono tabular-nums">
                          {vpn.localEndpoint} → {vpn.remoteEndpoint} · {vpn.encryption} · {vpn.latencyMs} ms
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className={`px-2 py-0.5 rounded border text-[11px] font-medium ${getStatusSurfaceClass(vpn.status)}`}>
                          {getStatusLabel(vpn.status)}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            onVpnAction(vpn.id, vpn.status === 'established' ? 'disconnect' : 'establish')
                          }
                          className="px-2 py-1 rounded border border-slate-700 text-slate-200 hover:bg-slate-800 text-[11px]"
                        >
                          {vpn.status === 'established' ? 'Disconnect' : 'Connect'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SECTION 4: Endpoints, Active Directory, Hosted Apps, Backups & Industrial OT */}
      {showEndpointsApps && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
            {/* Endpoints Table */}
            <div className="xl:col-span-7 bg-[#111827] border border-slate-800 rounded-lg overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Laptop className="w-4 h-4 text-sky-400" />
                  <h3 className="font-display text-sm font-semibold text-slate-100">
                    Workstations, HMIs & Printers ({siteEndpoints.length})
                  </h3>
                </div>
                <span className="text-xs font-mono text-slate-400 tabular-nums">
                  {endpointsOnline}/{siteEndpoints.length} online
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-800 bg-slate-900/60 text-slate-400">
                      <th className="py-2.5 px-4 font-medium">Hostname & Type</th>
                      <th className="py-2.5 px-4 font-medium">IP / VLAN / MAC</th>
                      <th className="py-2.5 px-4 font-medium">Activity</th>
                      <th className="py-2.5 px-4 font-medium">Status</th>
                      <th className="py-2.5 px-4 font-medium text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/80">
                    {siteEndpoints.map((ep) => (
                      <tr key={ep.id} className="hover:bg-slate-800/35">
                        <td className="py-2.5 px-4">
                          <div className="font-mono font-medium text-slate-100">{ep.hostname}</div>
                          <div className="text-[11px] text-slate-400">{ep.type} · {ep.os}</div>
                        </td>
                        <td className="py-2.5 px-4 font-mono tabular-nums">
                          <div className="text-slate-200">{ep.ipAddress} · V{ep.vlanId}</div>
                          <div className="text-[11px] text-slate-400">{ep.macAddress}</div>
                        </td>
                        <td className="py-2.5 px-4 font-mono tabular-nums text-slate-300">
                          {(ep.networkActivityKbps / 1000).toFixed(2)} Mbps
                        </td>
                        <td className="py-2.5 px-4">
                          <span className={`inline-flex px-2 py-0.5 rounded border text-[11px] font-medium ${getStatusSurfaceClass(ep.connectionStatus)}`}>
                            {getStatusLabel(ep.connectionStatus)}
                          </span>
                        </td>
                        <td className="py-2.5 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => onEndpointAction(ep.id, 'toggle_connect')}
                            className={`px-2 py-1 rounded border text-[11px] font-medium ${
                              ep.adminConnected
                                ? 'border-rose-500/30 bg-rose-500/10 text-rose-300'
                                : 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300'
                            }`}
                          >
                            {ep.adminConnected ? 'Disconnect' : 'Connect'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Active Directory & Local Identity */}
            <div className="xl:col-span-5 bg-[#111827] border border-slate-800 rounded-lg overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Users className="w-4 h-4 text-sky-400" />
                  <h3 className="font-display text-sm font-semibold text-slate-100">
                    Active Directory Identity ({siteUsers.length} Users · {siteComputers.length} Computers)
                  </h3>
                </div>
              </div>
              <div className="p-4 space-y-3 text-xs">
                {siteUsers.map((u) => (
                  <div key={u.id} className="p-3 rounded-md bg-slate-900/70 border border-slate-800 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-slate-100">{u.displayName}</span>
                      <span className="font-mono text-[11px] text-sky-300">{u.accessLevel}</span>
                    </div>
                    <div className="font-mono text-[11px] text-slate-400">
                      {u.username}@company.local · OU {u.ou} · {u.mfaEnabled ? 'MFA On' : 'No MFA'}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      Groups: {u.groups.join(', ')}
                    </div>
                  </div>
                ))}

                {siteComputers.length > 0 && (
                  <div className="pt-2 border-t border-slate-800">
                    <div className="text-[11px] text-slate-400 mb-1.5">Domain-Joined Computer Objects</div>
                    <div className="space-y-1 font-mono text-[11px]">
                      {siteComputers.map((c) => (
                        <div key={c.id} className="flex items-center justify-between text-slate-300">
                          <span>{c.name} ({c.ou})</span>
                          <span className="text-slate-400 tabular-nums">Check-in {c.lastCheckIn}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Web Apps, Backups/DR & Industrial OT at this Site */}
          {(siteWebApps.length > 0 || siteBackups.length > 0 || siteDrPlans.length > 0 || siteOt.length > 0) && (
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
              {/* Hosted Web Apps & Backups/DR */}
              <div className="bg-[#111827] border border-slate-800 rounded-lg overflow-hidden">
                <div className="px-5 py-3.5 border-b border-slate-800 flex items-center gap-2">
                  <Globe className="w-4 h-4 text-sky-400" />
                  <h3 className="font-display text-sm font-semibold text-slate-100">
                    Applications, Replication & DR Plans
                  </h3>
                </div>
                <div className="p-4 space-y-4 text-xs">
                  {siteWebApps.length > 0 && (
                    <div className="space-y-1.5">
                      <div className="text-slate-300 font-medium">
                        Locally Hosted Applications ({siteWebApps.length})
                      </div>
                      <div className="divide-y divide-slate-800 border border-slate-800 rounded-md">
                        {siteWebApps.map((app) => (
                          <div key={app.id} className="px-3 py-2 flex items-center justify-between gap-2">
                            <div>
                              <div className="font-medium text-slate-100">{app.name}</div>
                              <div className="font-mono text-[11px] text-slate-400">
                                {app.domain} · {app.engine} · v{app.deployVersion} · SSL {app.sslStatus}
                              </div>
                            </div>
                            <span className={`px-2 py-0.5 rounded border text-[11px] font-medium ${getStatusSurfaceClass(app.status)}`}>
                              {getStatusLabel(app.status)}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {siteBackups.length > 0 && (
                    <div className="space-y-1.5">
                      <div className="text-slate-300 font-medium">
                        Backup & Replication Jobs ({siteBackups.length})
                      </div>
                      <div className="divide-y divide-slate-800 border border-slate-800 rounded-md">
                        {siteBackups.map((b) => (
                          <div key={b.id} className="px-3 py-2 flex items-center justify-between gap-2">
                            <div>
                              <div className="font-mono font-medium text-slate-100">{b.name}</div>
                              <div className="font-mono text-[11px] text-slate-400 tabular-nums">
                                {b.workload} · {b.snapshotSizeTb} TB · RPO lag {b.currentRpoLagMin}m / {b.rpoTargetMin}m
                              </div>
                            </div>
                            <span className="font-mono text-[11px] text-slate-200">{b.status}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {siteDrPlans.length > 0 && (
                    <div className="space-y-1.5">
                      <div className="text-slate-300 font-medium">
                        Disaster Recovery Participation ({siteDrPlans.length})
                      </div>
                      <div className="divide-y divide-slate-800 border border-slate-800 rounded-md">
                        {siteDrPlans.map((d) => (
                          <div key={d.id} className="px-3 py-2 flex items-center justify-between gap-2">
                            <div>
                              <div className="font-medium text-slate-100">{d.workloadName}</div>
                              <div className="font-mono text-[11px] text-slate-400">
                                Role: {d.primarySiteId === site.id ? 'Primary Site' : 'DR Failover Site'} · RTO {d.rtoMin}m
                              </div>
                            </div>
                            <span className="font-mono text-[11px] text-sky-300">{d.status}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Industrial OT Equipment (if present, or summary) */}
              <div className="bg-[#111827] border border-slate-800 rounded-lg overflow-hidden">
                <div className="px-5 py-3.5 border-b border-slate-800 flex items-center gap-2">
                  <Cpu className="w-4 h-4 text-amber-400" />
                  <h3 className="font-display text-sm font-semibold text-slate-100">
                    Industrial OT & Telemetry Systems ({siteOt.length})
                  </h3>
                </div>
                {siteOt.length === 0 ? (
                  <div className="p-6 text-xs text-slate-400 space-y-2">
                    <div className="flex items-center gap-2 text-slate-300 font-medium">
                      <Activity className="w-4 h-4 text-sky-400" />
                      <span>Corporate / Edge IT Entity</span>
                    </div>
                    <p>
                      This site operates pure Corporate IT / Edge workloads without direct Level 1-2 PLC control loops. Field HMI terminals (if any) isolate into VLAN 220.
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-slate-800/80 text-xs">
                    {siteOt.map((ot) => (
                      <div key={ot.id} className="px-5 py-3 flex items-center justify-between gap-3">
                        <div>
                          <div className="font-mono font-medium text-slate-100">
                            {ot.name} · {ot.role}
                          </div>
                          <div className="text-[11px] text-slate-400 font-mono tabular-nums">
                            {ot.zone} · {ot.ipAddress} · {ot.protocol} → {ot.dataFlowTarget}
                          </div>
                          <div className="text-[11px] text-slate-300 mt-0.5">
                            {ot.processArea} · {ot.telemetryLabel}: <span className="font-mono text-sky-300">{ot.telemetryValue}</span>
                          </div>
                        </div>
                        <span className={`px-2 py-0.5 rounded border text-[11px] font-medium shrink-0 ${getStatusSurfaceClass(ot.status)}`}>
                          {getStatusLabel(ot.status)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
