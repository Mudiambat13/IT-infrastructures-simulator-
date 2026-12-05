import React, { useState } from 'react';
import {
  Cpu,
  Globe,
  Laptop,
  Network,
  Radio,
  Router,
  Server,
  Shield,
  Waypoints,
} from 'lucide-react';
import {
  InfrastructureState,
  NetworkDevice,
  NetworkLink,
  ServerNode,
  SiteId,
} from '../types/infra';
import { getStatusLabel, getStatusStrokeColor, getStatusSurfaceClass } from '../utils/formatters';

export type InspectTarget =
  | { kind: 'device'; id: string }
  | { kind: 'server'; id: string }
  | { kind: 'link'; id: string }
  | { kind: 'site'; id: SiteId }
  | { kind: 'endpoint'; id: string }
  | null;

interface TopologyViewProps {
  state: InfrastructureState;
  selectedSiteId: SiteId;
  onSelectSiteId: (id: SiteId) => void;
  onInspect: (target: InspectTarget) => void;
}

function getDeviceGlyph(type: NetworkDevice['type']) {
  switch (type) {
    case 'Firewall':
      return Shield;
    case 'Router':
      return Router;
    case 'Wireless Access Point':
      return Radio;
    default:
      return Network;
  }
}

export const TopologyView: React.FC<TopologyViewProps> = ({
  state,
  selectedSiteId,
  onSelectSiteId,
  onInspect,
}) => {
  const [viewMode, setViewMode] = useState<'wan' | 'site'>('wan');

  const siteDevices = state.networkDevices.filter((d) => d.siteId === selectedSiteId);
  const siteLinks = state.links.filter(
    (l) => !l.isWan && l.sourceSiteId === selectedSiteId && l.targetSiteId === selectedSiteId
  );
  const siteServers = state.servers.filter((s) => s.siteId === selectedSiteId);
  const siteEndpoints = state.endpoints.filter((e) => e.siteId === selectedSiteId);
  const siteOt = state.otEquipment.filter((o) => o.siteId === selectedSiteId);

  const activeSite = state.sites.find((s) => s.id === selectedSiteId) ?? state.sites[0];

  const renderWanMap = () => {
    const wanLinks = state.links.filter((l) => l.isWan);
    const siteMap = new Map(state.sites.map((s) => [s.id, s]));

    return (
      <div className="bg-[#0D1424] border border-slate-800 rounded-lg overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-4 text-xs text-slate-300">
            <span className="font-medium text-slate-100">
              Enterprise Multi-Site WAN & VPN Backbone
            </span>
            <span className="text-slate-500">·</span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-0.5 bg-emerald-400 inline-block" /> Active Fiber / IPsec
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-0.5 bg-amber-400 inline-block" /> Congested
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-0.5 bg-rose-500 inline-block" /> Link / VPN Down
            </span>
          </div>
          <span className="text-xs text-slate-400">
            Click any site node to drill down or click any WAN link to toggle/inspect
          </span>
        </div>

        <svg
          viewBox="0 0 920 530"
          className="w-full h-[530px] block select-none"
          role="img"
          aria-label="Carte topologique WAN pan-africaine des 10 entités"
        >
          <defs>
            <pattern id="noc-grid" width="32" height="32" patternUnits="userSpaceOnUse">
              <path
                d="M 32 0 L 0 0 0 32"
                fill="none"
                stroke="#1E293B"
                strokeWidth="0.6"
                strokeOpacity="0.55"
              />
            </pattern>
          </defs>
          <rect width="920" height="530" fill="url(#noc-grid)" />

          {/* Stylized African Continent Silhouette */}
          <path
            d="M 275 34 L 415 36 L 545 55 L 665 62 L 735 125 L 845 190 L 820 265 L 775 320 L 755 395 L 690 465 L 605 505 L 545 485 L 495 405 L 470 315 L 405 268 L 285 268 L 195 278 L 118 242 L 88 188 L 115 125 L 185 72 Z"
            fill="#111A2E"
            stroke="#1E293B"
            strokeWidth="1.8"
          />

          {/* WAN & VPN Connection Paths */}
          {wanLinks.map((link) => {
            const s1 = siteMap.get(link.sourceSiteId);
            const s2 = siteMap.get(link.targetSiteId);
            if (!s1 || !s2) return null;

            const strokeColor =
              link.status === 'down'
                ? '#EF4444'
                : link.status === 'degraded'
                ? '#F59E0B'
                : '#10B981';
            const midX = (s1.mapX + s2.mapX) / 2;
            const midY = (s1.mapY + s2.mapY) / 2;

            return (
              <g
                key={link.id}
                onClick={() => onInspect({ kind: 'link', id: link.id })}
                className="cursor-pointer group"
              >
                <line
                  x1={s1.mapX}
                  y1={s1.mapY}
                  x2={s2.mapX}
                  y2={s2.mapY}
                  stroke={strokeColor}
                  strokeWidth={link.status === 'down' ? 2 : 2.2}
                  strokeOpacity={link.status === 'down' ? 0.55 : 0.35}
                  strokeDasharray={link.status === 'down' ? '6 6' : undefined}
                />
                {link.status !== 'down' && state.simRunning && (
                  <line
                    x1={s1.mapX}
                    y1={s1.mapY}
                    x2={s2.mapX}
                    y2={s2.mapY}
                    stroke={link.status === 'degraded' ? '#FBBF24' : '#38BDF8'}
                    strokeWidth={1.8}
                    className="animate-packet-flow"
                  />
                )}
                <rect
                  x={midX - 42}
                  y={midY - 10}
                  width={84}
                  height={20}
                  rx={4}
                  fill="#0F172A"
                  stroke={strokeColor}
                  strokeWidth={0.85}
                />
                <text
                  x={midX}
                  y={midY + 3.5}
                  textAnchor="middle"
                  className="fill-slate-200 font-mono text-[9.5px]"
                >
                  {link.status === 'down'
                    ? 'LINK DOWN'
                    : `${link.latencyMs}ms · ${link.utilizationPct}%`}
                </text>
              </g>
            );
          })}

          {/* 10 African Entity Nodes */}
          {state.sites.map((site) => {
            const stroke = getStatusStrokeColor(site.wanStatus);
            const siteSrvs = state.servers.filter((s) => s.siteId === site.id).length;
            const siteDevs = state.networkDevices.filter((d) => d.siteId === site.id);
            const siteDevsUp = siteDevs.filter(
              (d) => d.status === 'online' || d.status === 'degraded'
            ).length;

            return (
              <g
                key={site.id}
                transform={`translate(${site.mapX - 76}, ${site.mapY - 33})`}
                onClick={() => onInspect({ kind: 'site', id: site.id })}
                className="cursor-pointer"
              >
                <rect
                  width={152}
                  height={66}
                  rx={7}
                  fill="#111827"
                  stroke={stroke}
                  strokeWidth={1.6}
                />
                <text
                  x={10}
                  y={18}
                  className="fill-slate-100 font-display text-[11px] font-semibold"
                >
                  {site.shortName}
                </text>
                <text x={10} y={32} className="fill-slate-400 font-mono text-[9.5px]">
                  {site.subnetCidr}
                </text>
                <text x={10} y={45} className="fill-slate-400 font-mono text-[9px]">
                  {site.publicWanIp}
                </text>
                <text x={10} y={58} className="fill-slate-300 font-mono text-[9px]">
                  {siteDevsUp}/{siteDevs.length} net · {siteSrvs} srv
                </text>
                <text
                  x={142}
                  y={58}
                  textAnchor="end"
                  fill={stroke}
                  className="font-mono text-[9px] font-semibold"
                >
                  {getStatusLabel(site.wanStatus).toUpperCase()}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    );
  };

  const renderSiteMap = () => {
    const devMap = new Map(siteDevices.map((d) => [d.id, d]));

    // Position servers & endpoints cleanly below their connected switches
    const attachedServers: Array<{ server: ServerNode; x: number; y: number; sw: NetworkDevice }> = [];
    const srvBySwitch = new Map<string, ServerNode[]>();
    for (const s of siteServers) {
      const arr = srvBySwitch.get(s.connectedSwitchId) ?? [];
      arr.push(s);
      srvBySwitch.set(s.connectedSwitchId, arr);
    }
    srvBySwitch.forEach((list, swId) => {
      const sw = devMap.get(swId);
      if (!sw) return;
      list.forEach((srv, idx) => {
        const offsetX = (idx - (list.length - 1) / 2) * 110;
        attachedServers.push({
          server: srv,
          x: Math.max(85, Math.min(830, sw.mapX + offsetX)),
          y: Math.min(460, sw.mapY + 125),
          sw,
        });
      });
    });

    const epBySwitch = new Map<string, typeof siteEndpoints>();
    for (const ep of siteEndpoints) {
      const arr = epBySwitch.get(ep.connectedSwitchId) ?? [];
      arr.push(ep);
      epBySwitch.set(ep.connectedSwitchId, arr);
    }
    const attachedEndpoints: Array<{ ep: (typeof siteEndpoints)[number]; x: number; y: number; sw: NetworkDevice }> = [];
    epBySwitch.forEach((list, swId) => {
      const sw = devMap.get(swId);
      if (!sw) return;
      list.forEach((ep, idx) => {
        const offsetX = (idx - (list.length - 1) / 2) * 116;
        attachedEndpoints.push({
          ep,
          x: Math.max(85, Math.min(830, sw.mapX + offsetX)),
          y: Math.min(485, sw.mapY + 108),
          sw,
        });
      });
    });

    return (
      <div className="bg-[#0D1424] border border-slate-800 rounded-lg overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-3 text-xs">
            <span className="font-semibold text-slate-100">{activeSite.name}</span>
            <span className="text-slate-500">·</span>
            <span className="font-mono text-slate-400">{activeSite.subnetCidr}</span>
            <span className="text-slate-500">·</span>
            <span className={`px-2 py-0.5 rounded border ${getStatusSurfaceClass(activeSite.wanStatus)}`}>
              {getStatusLabel(activeSite.wanStatus)}
            </span>
          </div>
          <span className="text-xs text-slate-400">
            Click any switch, router, firewall, server, or endpoint to inspect and control
          </span>
        </div>

        <svg
          viewBox="0 0 920 520"
          className="w-full h-[520px] block select-none"
          role="img"
          aria-label={`Detailed topology for ${activeSite.name}`}
        >
          <defs>
            <pattern id="site-grid" width="28" height="28" patternUnits="userSpaceOnUse">
              <path
                d="M 28 0 L 0 0 0 28"
                fill="none"
                stroke="#1E293B"
                strokeWidth="0.6"
                strokeOpacity="0.55"
              />
            </pattern>
          </defs>
          <rect width="920" height="520" fill="url(#site-grid)" />

          {/* Network Links */}
          {siteLinks.map((link: NetworkLink) => {
            const d1 = devMap.get(link.sourceId);
            const d2 = devMap.get(link.targetId);
            if (!d1 || !d2) return null;
            const stroke =
              link.status === 'down'
                ? '#EF4444'
                : link.status === 'degraded'
                ? '#F59E0B'
                : '#10B981';
            return (
              <g
                key={link.id}
                onClick={() => onInspect({ kind: 'link', id: link.id })}
                className="cursor-pointer"
              >
                <line
                  x1={d1.mapX}
                  y1={d1.mapY}
                  x2={d2.mapX}
                  y2={d2.mapY}
                  stroke={stroke}
                  strokeWidth={2.2}
                  strokeOpacity={0.45}
                  strokeDasharray={link.status === 'down' ? '5 5' : undefined}
                />
                {link.status !== 'down' && state.simRunning && (
                  <line
                    x1={d1.mapX}
                    y1={d1.mapY}
                    x2={d2.mapX}
                    y2={d2.mapY}
                    stroke="#38BDF8"
                    strokeWidth={1.8}
                    className="animate-packet-flow"
                  />
                )}
              </g>
            );
          })}

          {/* Server connection lines */}
          {attachedServers.map(({ server, x, y, sw }) => {
            const up = server.serviceStatus === 'online' || server.serviceStatus === 'degraded';
            return (
              <line
                key={`sl-${server.id}`}
                x1={sw.mapX}
                y1={sw.mapY + 24}
                x2={x}
                y2={y - 22}
                stroke={up ? '#38BDF8' : '#EF4444'}
                strokeWidth={1.4}
                strokeOpacity={0.5}
                strokeDasharray={up ? undefined : '4 4'}
              />
            );
          })}

          {/* Endpoint connection lines */}
          {attachedEndpoints.map(({ ep, x, y, sw }) => {
            const up = ep.connectionStatus === 'online' || ep.connectionStatus === 'degraded';
            return (
              <line
                key={`el-${ep.id}`}
                x1={sw.mapX}
                y1={sw.mapY + 24}
                x2={x}
                y2={y - 20}
                stroke={up ? '#64748B' : '#EF4444'}
                strokeWidth={1.3}
                strokeDasharray={up ? undefined : '4 4'}
              />
            );
          })}

          {/* Network Devices */}
          {siteDevices.map((dev) => {
            const stroke = getStatusStrokeColor(dev.status);
            const Icon = getDeviceGlyph(dev.type);
            return (
              <g
                key={dev.id}
                transform={`translate(${dev.mapX - 72}, ${dev.mapY - 26})`}
                onClick={() => onInspect({ kind: 'device', id: dev.id })}
                className="cursor-pointer"
              >
                <rect
                  width={144}
                  height={52}
                  rx={6}
                  fill="#111827"
                  stroke={stroke}
                  strokeWidth={1.5}
                />
                <foreignObject x={8} y={8} width={18} height={18}>
                  <Icon className="w-4 h-4 text-sky-400" />
                </foreignObject>
                <text x={30} y={20} className="fill-slate-100 font-mono text-[10px] font-semibold">
                  {dev.name.slice(0, 17)}
                </text>
                <text x={10} y={36} className="fill-slate-400 font-mono text-[9px]">
                  {dev.managementIp}
                </text>
                <text
                  x={134}
                  y={36}
                  textAnchor="end"
                  fill={stroke}
                  className="font-mono text-[9px] font-semibold"
                >
                  {getStatusLabel(dev.status)}
                </text>
              </g>
            );
          })}

          {/* Servers */}
          {attachedServers.map(({ server, x, y }) => {
            const stroke = getStatusStrokeColor(server.serviceStatus);
            return (
              <g
                key={server.id}
                transform={`translate(${x - 52}, ${y - 22})`}
                onClick={() => onInspect({ kind: 'server', id: server.id })}
                className="cursor-pointer"
              >
                <rect
                  width={104}
                  height={44}
                  rx={5}
                  fill="#151F32"
                  stroke={stroke}
                  strokeWidth={1.3}
                />
                <foreignObject x={6} y={6} width={14} height={14}>
                  <Server className="w-3.5 h-3.5 text-emerald-400" />
                </foreignObject>
                <text x={24} y={16} className="fill-slate-100 font-mono text-[9px] font-semibold">
                  {server.hostname.slice(0, 13)}
                </text>
                <text x={6} y={32} className="fill-slate-400 font-mono text-[8.5px]">
                  {server.ipAddress}
                </text>
                <text x={98} y={32} textAnchor="end" fill={stroke} className="font-mono text-[8.5px]">
                  {server.cpuUtilization}%
                </text>
              </g>
            );
          })}

          {/* Workstations / Endpoints */}
          {attachedEndpoints.map(({ ep, x, y }) => {
            const stroke = getStatusStrokeColor(ep.connectionStatus);
            return (
              <g
                key={ep.id}
                transform={`translate(${x - 54}, ${y - 20})`}
                onClick={() => onInspect({ kind: 'endpoint', id: ep.id })}
                className="cursor-pointer"
              >
                <rect
                  width={108}
                  height={40}
                  rx={5}
                  fill="#0F172A"
                  stroke={stroke}
                  strokeWidth={1.2}
                />
                <foreignObject x={6} y={6} width={14} height={14}>
                  <Laptop className="w-3.5 h-3.5 text-slate-300" />
                </foreignObject>
                <text x={23} y={16} className="fill-slate-200 font-mono text-[9px]">
                  {ep.hostname.slice(0, 13)}
                </text>
                <text x={6} y={31} className="fill-slate-400 font-mono text-[8.5px]">
                  VLAN {ep.vlanId} · {getStatusLabel(ep.connectionStatus)}
                </text>
              </g>
            );
          })}

          {/* Industrial OT Zone Callout at Main Plant */}
          {siteOt.length > 0 && (
            <g transform="translate(690, 290)">
              <rect
                width={210}
                height={195}
                rx={6}
                fill="#0F172A"
                stroke="#334155"
                strokeWidth={1}
                strokeDasharray="4 4"
              />
              <foreignObject x={10} y={8} width={16} height={16}>
                <Cpu className="w-4 h-4 text-amber-400" />
              </foreignObject>
              <text x={30} y={20} className="fill-amber-300 font-display text-[11px] font-semibold">
                Industrial OT Zone (172.16.x)
              </text>
              {siteOt.slice(0, 5).map((ot, i) => (
                <g key={ot.id} transform={`translate(10, ${34 + i * 30})`}>
                  <rect
                    width={190}
                    height={24}
                    rx={4}
                    fill="#162032"
                    stroke={getStatusStrokeColor(ot.status)}
                    strokeWidth={1}
                  />
                  <text x={8} y={15} className="fill-slate-200 font-mono text-[9px]">
                    {ot.name}
                  </text>
                  <text
                    x={182}
                    y={15}
                    textAnchor="end"
                    fill={getStatusStrokeColor(ot.status)}
                    className="font-mono text-[9px]"
                  >
                    {getStatusLabel(ot.status)}
                  </text>
                </g>
              ))}
            </g>
          )}
        </svg>
      </div>
    );
  };

  return (
    <div className="p-6 space-y-5">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-center bg-slate-900 border border-slate-800 rounded-md p-1">
          <button
            type="button"
            onClick={() => setViewMode('wan')}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded transition-colors ${
              viewMode === 'wan'
                ? 'bg-sky-600 text-white'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Globe className="w-3.5 h-3.5" />
            <span>Multi-Site WAN Map</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('site')}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded transition-colors ${
              viewMode === 'site'
                ? 'bg-sky-600 text-white'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Waypoints className="w-3.5 h-3.5" />
            <span>Site & IT/OT Topology</span>
          </button>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {state.sites.map((site) => (
            <button
              key={site.id}
              type="button"
              onClick={() => {
                onSelectSiteId(site.id);
                setViewMode('site');
              }}
              className={`px-2.5 py-1.5 rounded text-xs font-medium border transition-colors whitespace-nowrap ${
                viewMode === 'site' && selectedSiteId === site.id
                  ? 'bg-sky-500/20 text-sky-300 border-sky-500/40'
                  : 'bg-[#111827] text-slate-300 border-slate-800 hover:border-slate-700'
              }`}
            >
              {site.shortName}
            </button>
          ))}
        </div>
      </div>

      {viewMode === 'wan' ? renderWanMap() : renderSiteMap()}
    </div>
  );
};
