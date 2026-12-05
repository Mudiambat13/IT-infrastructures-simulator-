import React, { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Building2,
  Globe,
  Layers,
  MapPin,
  Network,
  Route,
  Server,
  Share2,
  WifiOff,
  Zap,
} from 'lucide-react';
import { traceWanBetweenSites } from '../engine/diagnosticsEngine';
import {
  EnterpriseSite,
  InfrastructureState,
  NetworkLink,
  SiteId,
} from '../types/infra';
import {
  formatBandwidth,
  getStatusLabel,
  getStatusStrokeColor,
  getStatusSurfaceClass,
} from '../utils/formatters';

interface GeographicDeploymentViewProps {
  state: InfrastructureState;
  onToggleLinkAdmin: (linkId: string) => void;
  onToggleLinkCongestion: (linkId: string) => void;
  onToggleSiteInternet: (siteId: SiteId) => void;
  onOpenSiteTopology: (siteId: SiteId) => void;
  onOpenSiteDetails: (siteId: SiteId) => void;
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

export const GeographicDeploymentView: React.FC<GeographicDeploymentViewProps> = ({
  state,
  onToggleLinkAdmin,
  onToggleLinkCongestion,
  onToggleSiteInternet,
  onOpenSiteTopology,
  onOpenSiteDetails,
}) => {
  const [selectedSiteId, setSelectedSiteId] = useState<SiteId>('site-hq');
  const [selectedLinkId, setSelectedLinkId] = useState<string | null>(null);
  const [hoveredSiteId, setHoveredSiteId] = useState<SiteId | null>(null);
  const [circuitFilter, setCircuitFilter] = useState<'all' | 'issues' | 'mpls' | 'ipsec'>('all');
  const [pathTraceEnabled, setPathTraceEnabled] = useState(false);
  const [traceFromSite, setTraceFromSite] = useState<SiteId>('site-dakar');
  const [traceToSite, setTraceToSite] = useState<SiteId>('site-plant');

  const wanLinks = state.links.filter((l) => l.isWan);
  const siteMap = new Map(state.sites.map((s) => [s.id, s]));
  const tracedPath = pathTraceEnabled
    ? traceWanBetweenSites(state, traceFromSite, traceToSite)
    : null;
  const tracedLinkIds = new Set(tracedPath?.linkIds ?? []);

  const activeFocusSiteId = hoveredSiteId ?? selectedSiteId;
  const focusedSite: EnterpriseSite =
    siteMap.get(activeFocusSiteId) ?? state.sites[0];
  const focusedSiteLinks = wanLinks.filter(
    (l) => l.sourceSiteId === focusedSite.id || l.targetSiteId === focusedSite.id
  );
  const siteServers = state.servers.filter((s) => s.siteId === focusedSite.id);
  const siteServersOnline = siteServers.filter(
    (s) => s.serviceStatus === 'online' || s.serviceStatus === 'degraded'
  ).length;
  const siteDevices = state.networkDevices.filter((d) => d.siteId === focusedSite.id);
  const siteDevicesOnline = siteDevices.filter(
    (d) => d.status === 'online' || d.status === 'degraded'
  ).length;
  const siteEndpoints = state.endpoints.filter((e) => e.siteId === focusedSite.id);
  const siteActiveAlerts = state.alerts.filter(
    (a) => !a.resolved && a.siteId === focusedSite.id
  );
  const siteCriticalAlerts = siteActiveAlerts.filter((a) => a.severity === 'critical').length;
  const siteVlanSet = new Set<number>([
    ...state.vlans.filter((v) => v.siteId === focusedSite.id).map((v) => v.id),
    ...siteDevices.flatMap((d) =>
      d.ports
        .filter((p) => p.linkUp && p.vlanId !== 900 && p.vlanId !== 999)
        .map((p) => p.vlanId)
    ),
    ...siteServers.map((s) => s.vlanId),
    ...siteEndpoints.map((e) => e.vlanId),
  ]);
  const siteVlansSorted = Array.from(siteVlanSet).sort((a, b) => a - b);

  const selectedLink: NetworkLink | undefined = selectedLinkId
    ? wanLinks.find((l) => l.id === selectedLinkId)
    : undefined;

  const upWanCount = wanLinks.filter((l) => l.status === 'up').length;
  const degradedWanCount = wanLinks.filter((l) => l.status === 'degraded').length;
  const downWanCount = wanLinks.filter((l) => l.status === 'down').length;
  const activeWan = wanLinks.filter((l) => l.status !== 'down');
  const avgWanLatency =
    activeWan.length > 0
      ? (activeWan.reduce((acc, l) => acc + l.latencyMs, 0) / activeWan.length).toFixed(1)
      : '0.0';

  const filteredLinks = wanLinks.filter((l) => {
    if (circuitFilter === 'issues') return l.status !== 'up';
    if (circuitFilter === 'mpls') return l.mediaType === 'WAN MPLS' || l.mediaType === 'Fiber Optic';
    if (circuitFilter === 'ipsec') return l.mediaType === 'IPsec Overlay' || l.mediaType === 'Satellite Backup';
    return true;
  });

  return (
    <div className="p-6 space-y-6">
      {/* KPI Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-[#111827] border border-slate-800 rounded-lg p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>African Entities Online</span>
            <Globe className="w-4 h-4 text-sky-400" />
          </div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="font-mono text-2xl font-semibold text-slate-100 tabular-nums">
              {state.sites.filter((s) => s.wanStatus === 'online' || s.wanStatus === 'degraded').length}/{state.sites.length}
            </span>
            <span className="font-mono text-xs text-slate-400">Pan-Africa Footprint</span>
          </div>
        </div>

        <div className="bg-[#111827] border border-slate-800 rounded-lg p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>WAN Links Health</span>
            <Network className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="font-mono text-2xl font-semibold text-slate-100 tabular-nums">
              {upWanCount}/{wanLinks.length}
            </span>
            <span className="font-mono text-xs text-slate-400 tabular-nums">
              {degradedWanCount} degraded · {downWanCount} down
            </span>
          </div>
        </div>

        <div className="bg-[#111827] border border-slate-800 rounded-lg p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Mean Inter-Site Latency</span>
            <Activity className="w-4 h-4 text-amber-400" />
          </div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="font-mono text-2xl font-semibold text-slate-100 tabular-nums">
              {avgWanLatency} ms
            </span>
            <span className="font-mono text-xs text-slate-400">Round-Trip RTT</span>
          </div>
        </div>

        <div className="bg-[#111827] border border-slate-800 rounded-lg p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Active VPN Overlay Tunnels</span>
            <MapPin className="w-4 h-4 text-sky-400" />
          </div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="font-mono text-2xl font-semibold text-slate-100 tabular-nums">
              {state.vpns.filter((v) => v.status === 'established').length}/{state.vpns.length}
            </span>
            <span className="font-mono text-xs text-slate-400">IPsec / SSL / MPLS</span>
          </div>
        </div>
      </div>

      {/* Interactive SVG Map + Right Site/Link Inspector */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-8 bg-[#0D1424] border border-slate-800 rounded-lg overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between gap-4 flex-wrap">
            <div className="flex items-center gap-3 text-xs text-slate-300 flex-wrap">
              <span className="font-semibold text-slate-100">
                Continental Africa WAN Deployment (10 Entities)
              </span>
              <span className="text-slate-600">·</span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-0.5 bg-emerald-400 inline-block" /> Optimal WAN
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-0.5 bg-amber-400 inline-block" /> High Latency / Congested
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-0.5 bg-rose-500 inline-block" /> Link Down
              </span>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => setPathTraceEnabled((v) => !v)}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded border text-xs font-medium transition-colors whitespace-nowrap ${
                  pathTraceEnabled
                    ? 'bg-sky-600 border-sky-500 text-white'
                    : 'bg-slate-900 border-slate-700 text-slate-300 hover:text-slate-100'
                }`}
              >
                <Route className="w-3.5 h-3.5" />
                <span>{pathTraceEnabled ? 'Hide Path Trace' : 'Trace WAN Path'}</span>
              </button>
            </div>
          </div>

          {pathTraceEnabled && (
            <div className="px-4 py-2.5 border-b border-slate-800 bg-slate-900/70 flex items-center justify-between gap-3 flex-wrap text-xs">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-slate-400">From:</span>
                <select
                  value={traceFromSite}
                  onChange={(e) => setTraceFromSite(e.target.value as SiteId)}
                  className="bg-slate-950 border border-slate-700 rounded px-2 py-1 text-slate-100 font-mono text-xs"
                >
                  {state.sites.map((s) => (
                    <option key={s.id} value={s.id}>
                      {SITE_CODES[s.id]} · {s.shortName.split(' (')[0]}
                    </option>
                  ))}
                </select>
                <span className="text-slate-400">To:</span>
                <select
                  value={traceToSite}
                  onChange={(e) => setTraceToSite(e.target.value as SiteId)}
                  className="bg-slate-950 border border-slate-700 rounded px-2 py-1 text-slate-100 font-mono text-xs"
                >
                  {state.sites.map((s) => (
                    <option key={s.id} value={s.id}>
                      {SITE_CODES[s.id]} · {s.shortName.split(' (')[0]}
                    </option>
                  ))}
                </select>
              </div>
              {tracedPath && (
                <div className="flex items-center gap-3 font-mono tabular-nums">
                  <span
                    className={
                      tracedPath.status === 'optimal'
                        ? 'text-emerald-400'
                        : tracedPath.status === 'degraded'
                        ? 'text-amber-400'
                        : 'text-rose-400'
                    }
                  >
                    {tracedPath.reachable
                      ? `${tracedPath.siteSequence.map((id) => SITE_CODES[id]).join(' → ')} · ${tracedPath.totalLatencyMs} ms RTT · Max Util ${tracedPath.maxUtilizationPct}%`
                      : tracedPath.reason}
                  </span>
                </div>
              )}
            </div>
          )}

          <svg
            viewBox="0 0 920 540"
            className="w-full h-[540px] block select-none"
            role="img"
            aria-label="Interactive SVG map of 10 African enterprise sites and WAN links"
          >
            <defs>
              <pattern id="geo-grid" width="40" height="40" patternUnits="userSpaceOnUse">
                <path
                  d="M 40 0 L 0 0 0 40"
                  fill="none"
                  stroke="#1E293B"
                  strokeWidth="0.6"
                  strokeOpacity="0.45"
                />
              </pattern>
            </defs>

            <rect width="920" height="540" fill="url(#geo-grid)" />

            {/* Latitude / Longitude Reference Lines */}
            <line x1="0" y1="265" x2="920" y2="265" stroke="#1E293B" strokeDasharray="4 6" strokeWidth="1" />
            <text x="14" y="259" className="fill-slate-600 font-mono text-[9px]">
              Equator 0°
            </text>
            <line x1="410" y1="0" x2="410" y2="540" stroke="#1E293B" strokeDasharray="4 6" strokeWidth="1" />
            <text x="416" y="18" className="fill-slate-600 font-mono text-[9px]">
              Meridian 0°E
            </text>

            {/* Detailed Stylized African Continent Silhouette + Madagascar */}
            <path
              d="M 272 34 L 352 28 L 430 34 L 515 48 L 598 54 L 664 62 L 692 94 L 742 152 L 848 188 L 838 228 L 790 278 L 774 334 L 758 400 L 705 454 L 642 496 L 584 510 L 542 478 L 518 416 L 494 345 L 474 282 L 420 264 L 330 265 L 245 276 L 178 272 L 116 238 L 84 188 L 106 130 L 164 82 L 224 50 Z"
              fill="#111B30"
              stroke="#27364F"
              strokeWidth="1.8"
            />
            <path
              d="M 804 374 L 826 364 L 832 406 L 814 446 L 796 442 L 794 404 Z"
              fill="#111B30"
              stroke="#27364F"
              strokeWidth="1.4"
            />

            {/* WAN Links with Latency Metrics */}
            {wanLinks.map((link) => {
              const s1 = siteMap.get(link.sourceSiteId);
              const s2 = siteMap.get(link.targetSiteId);
              if (!s1 || !s2) return null;

              const isConnectedToFocus =
                link.sourceSiteId === activeFocusSiteId ||
                link.targetSiteId === activeFocusSiteId;
              const isSelected = selectedLinkId === link.id;
              const isTraced = tracedLinkIds.has(link.id);
              const strokeColor =
                link.status === 'down'
                  ? '#EF4444'
                  : isTraced
                  ? '#38BDF8'
                  : link.status === 'degraded'
                  ? '#F59E0B'
                  : '#10B981';

              const midX = (s1.mapX + s2.mapX) / 2;
              const midY = (s1.mapY + s2.mapY) / 2;

              return (
                <g
                  key={link.id}
                  onClick={() => setSelectedLinkId(link.id)}
                  className="cursor-pointer"
                >
                  <line
                    x1={s1.mapX}
                    y1={s1.mapY}
                    x2={s2.mapX}
                    y2={s2.mapY}
                    stroke={strokeColor}
                    strokeWidth={isTraced || isSelected ? 3.8 : isConnectedToFocus ? 2.6 : 1.6}
                    strokeOpacity={isTraced || isConnectedToFocus || isSelected ? 0.9 : 0.32}
                    strokeDasharray={link.status === 'down' ? '6 6' : undefined}
                  />
                  {link.status !== 'down' && state.simRunning && (
                    <line
                      x1={s1.mapX}
                      y1={s1.mapY}
                      x2={s2.mapX}
                      y2={s2.mapY}
                      stroke={link.status === 'degraded' ? '#FBBF24' : '#38BDF8'}
                      strokeWidth={isConnectedToFocus ? 2.2 : 1.4}
                      strokeOpacity={isConnectedToFocus ? 0.95 : 0.45}
                      className="animate-packet-flow"
                    />
                  )}
                  <g transform={`translate(${midX}, ${midY})`}>
                    <rect
                      x={-36}
                      y={-10}
                      width={72}
                      height={20}
                      rx={4}
                      fill={isSelected ? '#1E293B' : '#0B1120'}
                      stroke={isSelected ? '#38BDF8' : strokeColor}
                      strokeWidth={isSelected ? 1.4 : 0.9}
                    />
                    <text
                      y={3.5}
                      textAnchor="middle"
                      className="fill-slate-200 font-mono text-[9.5px]"
                    >
                      {link.status === 'down'
                        ? 'DOWN'
                        : `${link.latencyMs}ms · ${link.utilizationPct}%`}
                    </text>
                  </g>
                </g>
              );
            })}

            {/* 10 African Entity Locations */}
            {state.sites.map((site) => {
              const stroke = getStatusStrokeColor(site.wanStatus);
              const isSelected = selectedSiteId === site.id && !selectedLinkId;
              const isHq = site.id === 'site-hq';
              const code = SITE_CODES[site.id];

              return (
                <g
                  key={site.id}
                  transform={`translate(${site.mapX}, ${site.mapY})`}
                  onMouseEnter={() => setHoveredSiteId(site.id)}
                  onMouseLeave={() => setHoveredSiteId(null)}
                  onClick={() => {
                    setSelectedSiteId(site.id);
                    setSelectedLinkId(null);
                  }}
                  className="cursor-pointer"
                >
                  {/* Node Outer Halo */}
                  <circle
                    r={isHq ? 19 : 15}
                    fill={stroke}
                    fillOpacity={isSelected ? 0.25 : 0.12}
                    stroke={isSelected ? '#38BDF8' : stroke}
                    strokeWidth={isSelected ? 2 : 1.2}
                  />
                  {/* Core Pin */}
                  <circle r={isHq ? 8 : 6} fill={stroke} />

                  {/* Location Label Pill */}
                  <g transform="translate(0, 26)">
                    <rect
                      x={-68}
                      y={-11}
                      width={136}
                      height={34}
                      rx={5}
                      fill="#0F172A"
                      stroke={isSelected ? '#38BDF8' : '#334155'}
                      strokeWidth={isSelected ? 1.4 : 1}
                    />
                    <text
                      y={1}
                      textAnchor="middle"
                      className="fill-slate-100 font-display text-[10.5px] font-semibold"
                    >
                      {code} · {site.shortName.split(' (')[0]}
                    </text>
                    <text
                      y={15}
                      textAnchor="middle"
                      className="fill-slate-400 font-mono text-[9px]"
                    >
                      {site.subnetCidr} · {getStatusLabel(site.wanStatus)}
                    </text>
                  </g>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Right Detail Panel: Selected Link or Selected African Site */}
        <div className="xl:col-span-4 bg-[#111827] border border-slate-800 rounded-lg p-5 flex flex-col justify-between gap-4">
          {selectedLink ? (
            <div className="space-y-4 text-xs">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-[11px] font-mono text-sky-400">Selected WAN Circuit</div>
                  <h2 className="font-display text-base font-semibold text-slate-100 mt-0.5">
                    {selectedLink.name}
                  </h2>
                </div>
                <span
                  className={`px-2 py-0.5 rounded border text-[11px] font-medium shrink-0 ${getStatusSurfaceClass(
                    selectedLink.status
                  )}`}
                >
                  {getStatusLabel(selectedLink.status)}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 bg-slate-900/70 border border-slate-800 rounded-md p-3 font-mono tabular-nums">
                <div>
                  <div className="text-slate-400 text-[11px]">Media Type</div>
                  <div className="text-slate-100 mt-0.5">{selectedLink.mediaType}</div>
                </div>
                <div>
                  <div className="text-slate-400 text-[11px]">Capacity</div>
                  <div className="text-slate-100 mt-0.5">{formatBandwidth(selectedLink.bandwidthMbps)}</div>
                </div>
                <div>
                  <div className="text-slate-400 text-[11px]">Latency (RTT)</div>
                  <div className="text-slate-100 mt-0.5">{selectedLink.latencyMs} ms</div>
                </div>
                <div>
                  <div className="text-slate-400 text-[11px]">Packet Loss</div>
                  <div className="text-slate-100 mt-0.5">{selectedLink.packetLossPct}%</div>
                </div>
                <div className="col-span-2">
                  <div className="text-slate-400 text-[11px]">Current Load</div>
                  <div className="mt-1 flex items-center gap-2">
                    <div className="flex-1 h-2 bg-slate-800 rounded overflow-hidden">
                      <div
                        className={`h-full ${
                          selectedLink.status === 'down'
                            ? 'bg-rose-500'
                            : selectedLink.status === 'degraded'
                            ? 'bg-amber-500'
                            : 'bg-sky-500'
                        }`}
                        style={{ width: `${selectedLink.utilizationPct}%` }}
                      />
                    </div>
                    <span className="text-slate-100">{selectedLink.utilizationPct}%</span>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => onToggleLinkAdmin(selectedLink.id)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded border font-medium ${
                    selectedLink.adminUp
                      ? 'border-rose-500/30 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20'
                      : 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
                  }`}
                >
                  <WifiOff className="w-3.5 h-3.5" />
                  <span>{selectedLink.adminUp ? 'Cut / Fail WAN Link' : 'Restore WAN Link'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onToggleLinkCongestion(selectedLink.id)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded border border-amber-500/30 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20 font-medium"
                >
                  <Zap className="w-3.5 h-3.5" />
                  <span>{selectedLink.congested ? 'Clear Congestion' : 'Inject Congestion'}</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => setSelectedLinkId(null)}
                className="text-xs text-slate-400 hover:text-slate-200 underline"
              >
                Return to {focusedSite.shortName} details
              </button>
            </div>
          ) : (
            <div className="space-y-4 text-xs">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-[11px] font-mono text-sky-400">
                    {SITE_CODES[focusedSite.id]} · {focusedSite.region}
                  </div>
                  <h2 className="font-display text-base font-semibold text-slate-100 mt-0.5">
                    {focusedSite.name}
                  </h2>
                </div>
                <span
                  className={`px-2 py-0.5 rounded border text-[11px] font-medium shrink-0 ${getStatusSurfaceClass(
                    focusedSite.wanStatus
                  )}`}
                >
                  {getStatusLabel(focusedSite.wanStatus)}
                </span>
              </div>

              <p className="text-slate-300 leading-relaxed">{focusedSite.description}</p>

              {/* Site Summary Metrics (Total Servers, Active Alerts, VLAN Count) */}
              <div className="grid grid-cols-3 gap-2.5">
                <div className="bg-slate-900/80 border border-slate-800 rounded-md p-2.5">
                  <div className="flex items-center justify-between text-[11px] text-slate-400">
                    <span>Total Servers</span>
                    <Server className="w-3.5 h-3.5 text-sky-400" />
                  </div>
                  <div className="mt-1 font-mono text-base font-semibold text-slate-100 tabular-nums">
                    {siteServers.length}
                  </div>
                  <div className="text-[10px] font-mono text-slate-400 tabular-nums">
                    {siteServersOnline}/{siteServers.length} online
                  </div>
                </div>

                <div className="bg-slate-900/80 border border-slate-800 rounded-md p-2.5">
                  <div className="flex items-center justify-between text-[11px] text-slate-400">
                    <span>Active Alerts</span>
                    <AlertTriangle
                      className={`w-3.5 h-3.5 ${
                        siteCriticalAlerts > 0
                          ? 'text-rose-400'
                          : siteActiveAlerts.length > 0
                          ? 'text-amber-400'
                          : 'text-emerald-400'
                      }`}
                    />
                  </div>
                  <div
                    className={`mt-1 font-mono text-base font-semibold tabular-nums ${
                      siteCriticalAlerts > 0
                        ? 'text-rose-400'
                        : siteActiveAlerts.length > 0
                        ? 'text-amber-400'
                        : 'text-emerald-400'
                    }`}
                  >
                    {siteActiveAlerts.length}
                  </div>
                  <div className="text-[10px] font-mono text-slate-400 tabular-nums">
                    {siteCriticalAlerts} critical
                  </div>
                </div>

                <div className="bg-slate-900/80 border border-slate-800 rounded-md p-2.5">
                  <div className="flex items-center justify-between text-[11px] text-slate-400">
                    <span>VLAN Count</span>
                    <Layers className="w-3.5 h-3.5 text-sky-400" />
                  </div>
                  <div className="mt-1 font-mono text-base font-semibold text-slate-100 tabular-nums">
                    {siteVlansSorted.length}
                  </div>
                  <div className="text-[10px] font-mono text-slate-400 truncate">
                    {siteVlansSorted.length > 0 ? `V${siteVlansSorted.join(', V')}` : 'None'}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 bg-slate-900/70 border border-slate-800 rounded-md p-3 font-mono tabular-nums">
                <div>
                  <div className="text-slate-400 text-[11px]">Subnet CIDR</div>
                  <div className="text-slate-100 mt-0.5">{focusedSite.subnetCidr}</div>
                </div>
                <div>
                  <div className="text-slate-400 text-[11px]">Public WAN IP</div>
                  <div className="text-slate-100 mt-0.5">{focusedSite.publicWanIp}</div>
                </div>
                <div>
                  <div className="text-slate-400 text-[11px]">Network / Endpoints</div>
                  <div className="text-slate-100 mt-0.5">
                    {siteDevicesOnline}/{siteDevices.length} net · {siteEndpoints.length} ep
                  </div>
                </div>
                <div>
                  <div className="text-slate-400 text-[11px]">Carrier</div>
                  <div className="text-slate-100 mt-0.5 truncate">{focusedSite.ispProvider}</div>
                </div>
              </div>

              <div>
                <div className="text-slate-300 font-medium mb-2">
                  Connected WAN Circuits ({focusedSiteLinks.length})
                </div>
                <div className="divide-y divide-slate-800 border border-slate-800 rounded-md max-h-44 overflow-y-auto">
                  {focusedSiteLinks.map((lnk) => {
                    const peerId =
                      lnk.sourceSiteId === focusedSite.id
                        ? lnk.targetSiteId
                        : lnk.sourceSiteId;
                    const peer = siteMap.get(peerId);
                    return (
                      <button
                        key={lnk.id}
                        type="button"
                        onClick={() => setSelectedLinkId(lnk.id)}
                        className="w-full text-left px-3 py-2 flex items-center justify-between gap-2 hover:bg-slate-800/60 transition-colors"
                      >
                        <div className="min-w-0">
                          <div className="text-slate-200 font-medium truncate">
                            ↔ {peer?.shortName}
                          </div>
                          <div className="text-[11px] font-mono text-slate-400">
                            {lnk.mediaType} · {formatBandwidth(lnk.bandwidthMbps)}
                          </div>
                        </div>
                        <div className="text-right font-mono tabular-nums shrink-0">
                          <div className="text-slate-100">
                            {lnk.status === 'down' ? 'DOWN' : `${lnk.latencyMs} ms`}
                          </div>
                          <div className="text-[10px] text-slate-400">
                            Loss {lnk.packetLossPct}%
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => onOpenSiteDetails(focusedSite.id)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-sky-600 text-white hover:bg-sky-500 font-medium"
                >
                  <Building2 className="w-3.5 h-3.5" />
                  <span>Full Site Infrastructure</span>
                </button>
                <button
                  type="button"
                  onClick={() => onOpenSiteTopology(focusedSite.id)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded border border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800 font-medium"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>Site Topology</span>
                </button>
                <button
                  type="button"
                  onClick={() => onToggleSiteInternet(focusedSite.id)}
                  className={`px-3 py-1.5 rounded border font-medium ${
                    focusedSite.internetUp
                      ? 'border-rose-500/30 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20'
                      : 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
                  }`}
                >
                  {focusedSite.internetUp ? 'Simulate ISP Outage' : 'Restore ISP Circuit'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* WAN Link Latency & Status Matrix Table */}
      <div className="bg-[#111827] border border-slate-800 rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between gap-4 flex-wrap">
          <div>
            <h2 className="font-display text-sm font-semibold text-slate-100">
              Inter-Site WAN Latency & Link Matrix
            </h2>
            <p className="text-xs text-slate-400">
              Real-time RTT latency, packet loss, and bandwidth utilization across all African WAN circuits
            </p>
          </div>
          <div className="flex items-center bg-slate-900 border border-slate-800 rounded-md p-0.5 text-xs">
            {(
              [
                { id: 'all', label: 'All Circuits' },
                { id: 'issues', label: 'Degraded / Down' },
                { id: 'mpls', label: 'MPLS / Fiber' },
                { id: 'ipsec', label: 'IPsec / Satellite' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setCircuitFilter(f.id)}
                className={`px-2.5 py-1 rounded transition-colors ${
                  circuitFilter === f.id
                    ? 'bg-sky-600 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-800 bg-slate-900/60 text-slate-400">
                <th className="py-3 px-4 font-medium">WAN Circuit</th>
                <th className="py-3 px-4 font-medium">Media / Capacity</th>
                <th className="py-3 px-4 font-medium">Latency (RTT)</th>
                <th className="py-3 px-4 font-medium">Packet Loss</th>
                <th className="py-3 px-4 font-medium">Utilization</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-4 font-medium text-right">Controls</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {filteredLinks.map((lnk) => (
                <tr
                  key={lnk.id}
                  onClick={() => setSelectedLinkId(lnk.id)}
                  className="hover:bg-slate-800/35 cursor-pointer"
                >
                  <td className="py-3 px-4 font-medium text-slate-100">{lnk.name}</td>
                  <td className="py-3 px-4 font-mono text-slate-300 tabular-nums">
                    {lnk.mediaType} · {formatBandwidth(lnk.bandwidthMbps)}
                  </td>
                  <td className="py-3 px-4 font-mono text-slate-200 tabular-nums">
                    {lnk.status === 'down' ? '—' : `${lnk.latencyMs} ms`}
                  </td>
                  <td className="py-3 px-4 font-mono text-slate-300 tabular-nums">
                    {lnk.packetLossPct}%
                  </td>
                  <td className="py-3 px-4 font-mono text-slate-200 tabular-nums">
                    {lnk.utilizationPct}%
                  </td>
                  <td className="py-3 px-4">
                    <span
                      className={`inline-flex px-2 py-0.5 rounded border text-[11px] font-medium ${getStatusSurfaceClass(
                        lnk.status
                      )}`}
                    >
                      {getStatusLabel(lnk.status)}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => onToggleLinkAdmin(lnk.id)}
                        className={`px-2 py-1 rounded border text-[11px] font-medium ${
                          lnk.adminUp
                            ? 'border-rose-500/30 bg-rose-500/10 text-rose-300'
                            : 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300'
                        }`}
                      >
                        {lnk.adminUp ? 'Cut Link' : 'Restore'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleLinkCongestion(lnk.id)}
                        className="px-2 py-1 rounded border border-amber-500/30 bg-amber-500/10 text-amber-300 text-[11px] font-medium"
                      >
                        {lnk.congested ? 'Normal' : 'Congest'}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {filteredLinks.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-400">
                    No WAN circuits match this filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
