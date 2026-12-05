import {
  DnsRecord,
  FirewallRule,
  InfrastructureState,
  NetworkDevice,
  NetworkLink,
  SecurityZone,
  SiteId,
} from '../types/infra';

export interface DiagnosticNode {
  id: string;
  label: string;
  kind: 'Endpoint' | 'Server' | 'OT Equipment' | 'Network Device' | 'External';
  ipAddress: string;
  fqdn?: string;
  siteId: SiteId | 'external';
  siteName: string;
  switchId: string;
  zone: SecurityZone;
  operational: boolean;
  vlanId?: number;
}

export interface DiagnosticHop {
  hop: number;
  deviceId: string;
  name: string;
  ipAddress: string;
  siteName: string;
  mediaType: string;
  rttMs: number;
  status: 'ok' | 'degraded' | 'blocked' | 'unreachable';
  note?: string;
}

export interface DiagnosticTraceResult {
  mode: 'ping' | 'traceroute';
  reachable: boolean;
  source: DiagnosticNode;
  targetLabel: string;
  resolvedIp: string;
  dnsResolvedBy?: string;
  firewallVerdict: string;
  failureReason?: string;
  rttMinMs: number;
  rttAvgMs: number;
  rttMaxMs: number;
  packetLossPct: number;
  hops: DiagnosticHop[];
  cliTranscript: string[];
}

export interface SitePathTraceResult {
  reachable: boolean;
  sourceSiteId: SiteId;
  targetSiteId: SiteId;
  linkIds: string[];
  siteSequence: SiteId[];
  totalLatencyMs: number;
  maxUtilizationPct: number;
  status: 'optimal' | 'degraded' | 'broken';
  reason?: string;
}

export interface DnsQueryResult {
  serverUsed: string;
  dnsOperational: boolean;
  query: string;
  recordType: string;
  answers: DnsRecord[];
  latencyMs: number;
  error?: string;
}

export interface FirewallProbeResult {
  firewallUp: boolean;
  matchedRule: FirewallRule | null;
  action: 'ALLOW' | 'DENY';
  reason: string;
}

function mapDeviceZoneToSecurityZone(zone: string, vlanId?: number): SecurityZone {
  if (vlanId === 40) return 'Guest Network';
  if (vlanId === 50 || zone === 'DMZ') return 'DMZ';
  if (
    vlanId === 200 ||
    vlanId === 210 ||
    vlanId === 220 ||
    zone === 'Industrial OT Network' ||
    zone === 'SCADA Network' ||
    zone === 'PLC Network' ||
    zone === 'HMI Network' ||
    zone === 'Industrial DMZ' ||
    zone === 'Engineering Workstation Network'
  ) {
    return 'Industrial OT Network';
  }
  if (zone === 'Data Center' || vlanId === 10) return 'Server Network';
  if (zone === 'Internet') return 'Internet';
  return 'Corporate LAN';
}

export function listDiagnosticNodes(state: InfrastructureState): DiagnosticNode[] {
  const siteMap = new Map(state.sites.map((s) => [s.id, s]));
  const dnsByIp = new Map<string, string>();
  for (const r of state.dnsRecords) {
    if (r.type === 'A' && !dnsByIp.has(r.value)) {
      dnsByIp.set(r.value, r.name);
    }
  }

  const nodes: DiagnosticNode[] = [];

  for (const ep of state.endpoints) {
    const site = siteMap.get(ep.siteId);
    nodes.push({
      id: ep.id,
      label: ep.hostname,
      kind: 'Endpoint',
      ipAddress: ep.ipAddress,
      siteId: ep.siteId,
      siteName: site?.shortName ?? ep.siteId,
      switchId: ep.connectedSwitchId,
      zone: mapDeviceZoneToSecurityZone('', ep.vlanId),
      operational: ep.connectionStatus === 'online' || ep.connectionStatus === 'degraded',
      vlanId: ep.vlanId,
    });
  }

  for (const srv of state.servers) {
    const site = siteMap.get(srv.siteId);
    nodes.push({
      id: srv.id,
      label: srv.hostname,
      kind: 'Server',
      ipAddress: srv.ipAddress,
      fqdn: dnsByIp.get(srv.ipAddress),
      siteId: srv.siteId,
      siteName: site?.shortName ?? srv.siteId,
      switchId: srv.connectedSwitchId,
      zone: mapDeviceZoneToSecurityZone(srv.vlanId === 50 ? 'DMZ' : 'Data Center', srv.vlanId),
      operational: srv.serviceStatus === 'online' || srv.serviceStatus === 'degraded',
      vlanId: srv.vlanId,
    });
  }

  for (const ot of state.otEquipment) {
    const site = siteMap.get(ot.siteId);
    nodes.push({
      id: ot.id,
      label: ot.name,
      kind: 'OT Equipment',
      ipAddress: ot.ipAddress,
      fqdn: dnsByIp.get(ot.ipAddress),
      siteId: ot.siteId,
      siteName: site?.shortName ?? ot.siteId,
      switchId: ot.connectedSwitchId,
      zone: 'Industrial OT Network',
      operational: ot.status === 'online' || ot.status === 'degraded',
    });
  }

  for (const dev of state.networkDevices) {
    if (dev.type !== 'Router' && dev.type !== 'Core Switch' && dev.type !== 'Firewall') continue;
    const site = siteMap.get(dev.siteId);
    nodes.push({
      id: dev.id,
      label: dev.name,
      kind: 'Network Device',
      ipAddress: dev.managementIp,
      siteId: dev.siteId,
      siteName: site?.shortName ?? dev.siteId,
      switchId: dev.id,
      zone: mapDeviceZoneToSecurityZone(dev.zone),
      operational: dev.status === 'online' || dev.status === 'degraded',
    });
  }

  return nodes;
}

function findShortestDevicePath(
  devices: NetworkDevice[],
  links: NetworkLink[],
  startDevId: string,
  endDevId: string,
  ignoreDownLinks: boolean
): { pathIds: string[]; linkSequence: NetworkLink[]; totalLatency: number } | null {
  if (startDevId === endDevId) {
    return { pathIds: [startDevId], linkSequence: [], totalLatency: 0.4 };
  }

  const devSet = new Set(devices.map((d) => d.id));
  if (!devSet.has(startDevId) || !devSet.has(endDevId)) return null;

  const dist = new Map<string, number>();
  const prevNode = new Map<string, string>();
  const prevLink = new Map<string, NetworkLink>();
  const unvisited = new Set<string>(devSet);

  for (const id of devSet) dist.set(id, Infinity);
  dist.set(startDevId, 0);

  while (unvisited.size > 0) {
    let u: string | null = null;
    let best = Infinity;
    for (const id of unvisited) {
      const d = dist.get(id) ?? Infinity;
      if (d < best) {
        best = d;
        u = id;
      }
    }
    if (!u || best === Infinity) break;
    unvisited.delete(u);
    if (u === endDevId) break;

    const uDev = devices.find((d) => d.id === u);
    if (!ignoreDownLinks && !uDev?.powerOn) continue;

    for (const lnk of links) {
      if (!ignoreDownLinks && lnk.status === 'down') continue;
      let v: string | null = null;
      if (lnk.sourceId === u) v = lnk.targetId;
      else if (lnk.targetId === u) v = lnk.sourceId;
      if (!v || !unvisited.has(v)) continue;

      const vDev = devices.find((d) => d.id === v);
      if (!ignoreDownLinks && !vDev?.powerOn) continue;

      const weight = Math.max(0.2, lnk.latencyMs) + (lnk.status === 'degraded' ? 12 : 0);
      const alt = best + weight;
      if (alt < (dist.get(v) ?? Infinity)) {
        dist.set(v, alt);
        prevNode.set(v, u);
        prevLink.set(v, lnk);
      }
    }
  }

  if ((dist.get(endDevId) ?? Infinity) === Infinity) return null;

  const pathIds: string[] = [];
  const linkSequence: NetworkLink[] = [];
  let cur: string | undefined = endDevId;
  while (cur) {
    pathIds.unshift(cur);
    const lnk = prevLink.get(cur);
    if (lnk) linkSequence.unshift(lnk);
    cur = prevNode.get(cur);
  }

  return {
    pathIds,
    linkSequence,
    totalLatency: Number((dist.get(endDevId) ?? 0).toFixed(1)),
  };
}

export function traceWanBetweenSites(
  state: InfrastructureState,
  sourceSiteId: SiteId,
  targetSiteId: SiteId
): SitePathTraceResult {
  if (sourceSiteId === targetSiteId) {
    return {
      reachable: true,
      sourceSiteId,
      targetSiteId,
      linkIds: [],
      siteSequence: [sourceSiteId],
      totalLatencyMs: 0.4,
      maxUtilizationPct: 12,
      status: 'optimal',
    };
  }

  const wanLinks = state.links.filter((l) => l.isWan);
  const siteIds = state.sites.map((s) => s.id);
  const dist = new Map<SiteId, number>();
  const prevSite = new Map<SiteId, SiteId>();
  const prevLink = new Map<SiteId, NetworkLink>();
  const unvisited = new Set<SiteId>(siteIds);

  for (const id of siteIds) dist.set(id, Infinity);
  dist.set(sourceSiteId, 0);

  while (unvisited.size > 0) {
    let u: SiteId | null = null;
    let best = Infinity;
    for (const id of unvisited) {
      const d = dist.get(id) ?? Infinity;
      if (d < best) {
        best = d;
        u = id;
      }
    }
    if (!u || best === Infinity) break;
    unvisited.delete(u);
    if (u === targetSiteId) break;

    for (const lnk of wanLinks) {
      if (lnk.status === 'down') continue;
      let v: SiteId | null = null;
      if (lnk.sourceSiteId === u) v = lnk.targetSiteId;
      else if (lnk.targetSiteId === u) v = lnk.sourceSiteId;
      if (!v || !unvisited.has(v)) continue;

      const alt = best + lnk.latencyMs + (lnk.status === 'degraded' ? 20 : 0);
      if (alt < (dist.get(v) ?? Infinity)) {
        dist.set(v, alt);
        prevSite.set(v, u);
        prevLink.set(v, lnk);
      }
    }
  }

  if ((dist.get(targetSiteId) ?? Infinity) === Infinity) {
    // Fallback topology trace ignoring down status to identify broken hop
    return {
      reachable: false,
      sourceSiteId,
      targetSiteId,
      linkIds: [],
      siteSequence: [sourceSiteId, targetSiteId],
      totalLatencyMs: 0,
      maxUtilizationPct: 0,
      status: 'broken',
      reason: 'No active WAN/VPN circuit path available between selected entities.',
    };
  }

  const siteSequence: SiteId[] = [];
  const linkIds: string[] = [];
  let maxUtil = 0;
  let hasDegraded = false;
  let totalLatency = 0;
  let cur: SiteId | undefined = targetSiteId;
  while (cur) {
    siteSequence.unshift(cur);
    const lnk = prevLink.get(cur);
    if (lnk) {
      linkIds.unshift(lnk.id);
      totalLatency += lnk.latencyMs;
      maxUtil = Math.max(maxUtil, lnk.utilizationPct);
      if (lnk.status === 'degraded') hasDegraded = true;
    }
    cur = prevSite.get(cur);
  }

  return {
    reachable: true,
    sourceSiteId,
    targetSiteId,
    linkIds,
    siteSequence,
    totalLatencyMs: Number(totalLatency.toFixed(1)),
    maxUtilizationPct: maxUtil,
    status: hasDegraded ? 'degraded' : 'optimal',
  };
}

export function runDnsQuery(
  state: InfrastructureState,
  query: string,
  recordType: string = 'A'
): DnsQueryResult {
  const cleanQuery = query.trim().toLowerCase();
  const primaryDc = state.servers.find((s) => s.id === 'srv-ad-01');
  const dcAlive = primaryDc?.serviceStatus === 'online' || primaryDc?.serviceStatus === 'degraded';
  const dnsUp = state.services.dnsOperational && dcAlive;

  if (!dnsUp) {
    return {
      serverUsed: '10.10.10.10 (dc01.company.local)',
      dnsOperational: false,
      query: cleanQuery,
      recordType,
      answers: [],
      latencyMs: 0,
      error: 'DNS request timed out: primary DNS service (dc01.company.local) is unavailable.',
    };
  }

  const direct = state.dnsRecords.filter(
    (r) =>
      r.name.toLowerCase() === cleanQuery &&
      (recordType === 'ANY' || r.type === recordType)
  );

  // Follow CNAME if querying A record
  let answers = [...direct];
  if (answers.length === 0 && recordType === 'A') {
    const cname = state.dnsRecords.find(
      (r) => r.name.toLowerCase() === cleanQuery && r.type === 'CNAME'
    );
    if (cname) {
      const target = state.dnsRecords.filter(
        (r) => r.name.toLowerCase() === cname.value.toLowerCase() && r.type === 'A'
      );
      answers = [cname, ...target];
    }
  }

  return {
    serverUsed: '10.10.10.10 (dc01.company.local)',
    dnsOperational: true,
    query: cleanQuery,
    recordType,
    answers,
    latencyMs: primaryDc?.overloaded ? 148 : 3.2,
    error: answers.length === 0 ? `NXDOMAIN: Non-existent domain ${cleanQuery}` : undefined,
  };
}

export function runFirewallRuleEval(
  state: InfrastructureState,
  sourceZone: SecurityZone,
  destZone: SecurityZone,
  protocol: 'TCP' | 'UDP' | 'ICMP',
  port: string
): FirewallProbeResult {
  const hqFw = state.networkDevices.find((d) => d.id === 'dev-hq-fw01');
  if (!hqFw?.powerOn) {
    return {
      firewallUp: false,
      matchedRule: null,
      action: 'DENY',
      reason: 'Perimeter Firewall JNB-FW-PERIMETER-01 is offline. Cross-zone forwarding halted.',
    };
  }

  if (sourceZone === destZone) {
    return {
      firewallUp: true,
      matchedRule: null,
      action: 'ALLOW',
      reason: `Intra-zone traffic within ${sourceZone} is implicitly permitted.`,
    };
  }

  const sortedRules = [...state.firewallRules]
    .filter((r) => r.enabled)
    .sort((a, b) => a.priority - b.priority);

  const matched = sortedRules.find((r) => {
    const zoneMatch = r.sourceZone === sourceZone && r.destinationZone === destZone;
    const protoMatch = r.protocol === 'ANY' || r.protocol === protocol;
    const portList = r.port.split(',').map((p) => p.trim());
    const portMatch = r.port === 'ANY' || portList.includes(port.trim());
    return zoneMatch && protoMatch && portMatch;
  });

  if (matched) {
    return {
      firewallUp: true,
      matchedRule: matched,
      action: matched.action,
      reason: `Matched rule #${matched.priority} (${matched.name}): ${matched.action}`,
    };
  }

  // Default policy between Corporate LAN and Server Network on standard ICMP/management
  if (
    (sourceZone === 'Corporate LAN' && destZone === 'Server Network') ||
    (sourceZone === 'Server Network' && destZone === 'Corporate LAN')
  ) {
    return {
      firewallUp: true,
      matchedRule: null,
      action: 'ALLOW',
      reason: 'Permitted by Corporate-to-Server baseline OSPF/ICMP routing policy.',
    };
  }

  return {
    firewallUp: true,
    matchedRule: null,
    action: 'DENY',
    reason: `Implicit Deny: No explicit firewall rule permits ${sourceZone} -> ${destZone} (${protocol}/${port}).`,
  };
}

export function runNetworkDiagnostic(
  state: InfrastructureState,
  sourceNodeId: string,
  targetQuery: string,
  mode: 'ping' | 'traceroute'
): DiagnosticTraceResult {
  const nodes = listDiagnosticNodes(state);
  const siteMap = new Map(state.sites.map((s) => [s.id, s]));
  const devMap = new Map(state.networkDevices.map((d) => [d.id, d]));

  const source = nodes.find((n) => n.id === sourceNodeId) ?? nodes[0];
  const cleanTarget = targetQuery.trim();

  // Resolve target
  let targetNode = nodes.find(
    (n) =>
      n.id === cleanTarget ||
      n.ipAddress === cleanTarget ||
      n.label.toLowerCase() === cleanTarget.toLowerCase() ||
      n.fqdn?.toLowerCase() === cleanTarget.toLowerCase()
  );
  let resolvedIp = targetNode?.ipAddress ?? cleanTarget;
  let dnsResolvedBy: string | undefined;

  const isIp = /^\d{1,3}(\.\d{1,3}){3}$/.test(cleanTarget);
  if (!targetNode && !isIp) {
    const dnsRes = runDnsQuery(state, cleanTarget, 'A');
    if (!dnsRes.dnsOperational) {
      const cli = [
        `# ${mode} ${cleanTarget} (from ${source.label} [${source.ipAddress}])`,
        `dns-client: querying 10.10.10.10 for ${cleanTarget}...`,
        `ERROR: ${dnsRes.error}`,
      ];
      return {
        mode,
        reachable: false,
        source,
        targetLabel: cleanTarget,
        resolvedIp: 'Unresolved',
        firewallVerdict: 'Not Evaluated (DNS Failed)',
        failureReason: dnsRes.error,
        rttMinMs: 0,
        rttAvgMs: 0,
        rttMaxMs: 0,
        packetLossPct: 100,
        hops: [],
        cliTranscript: cli,
      };
    }
    const aRec = dnsRes.answers.find((a) => a.type === 'A');
    if (!aRec) {
      const cli = [
        `# ${mode} ${cleanTarget} (from ${source.label} [${source.ipAddress}])`,
        `Server: 10.10.10.10`,
        `** server can't find ${cleanTarget}: NXDOMAIN`,
      ];
      return {
        mode,
        reachable: false,
        source,
        targetLabel: cleanTarget,
        resolvedIp: 'NXDOMAIN',
        firewallVerdict: 'Not Evaluated',
        failureReason: `DNS returned NXDOMAIN for ${cleanTarget}.`,
        rttMinMs: 0,
        rttAvgMs: 0,
        rttMaxMs: 0,
        packetLossPct: 100,
        hops: [],
        cliTranscript: cli,
      };
    }
    resolvedIp = aRec.value;
    dnsResolvedBy = `10.10.10.10 (${dnsRes.latencyMs}ms)`;
    targetNode = nodes.find((n) => n.ipAddress === resolvedIp);
  }

  // Check source operational state
  if (!source.operational) {
    const cli = [
      `# ${mode} ${cleanTarget} (${resolvedIp}) from ${source.label} [${source.ipAddress}]`,
      `NIC/Port Error: Local interface on ${source.label} is offline or disconnected.`,
      `Transmit failed. General failure (100% packet loss).`,
    ];
    return {
      mode,
      reachable: false,
      source,
      targetLabel: targetNode ? `${targetNode.label} (${resolvedIp})` : resolvedIp,
      resolvedIp,
      dnsResolvedBy,
      firewallVerdict: 'N/A (Source Down)',
      failureReason: `Source host ${source.label} interface or access switch port is down.`,
      rttMinMs: 0,
      rttAvgMs: 0,
      rttMaxMs: 0,
      packetLossPct: 100,
      hops: [],
      cliTranscript: cli,
    };
  }

  if (!targetNode) {
    return {
      mode,
      reachable: false,
      source,
      targetLabel: cleanTarget,
      resolvedIp,
      dnsResolvedBy,
      firewallVerdict: 'No Route to Host',
      failureReason: `No simulated asset matches IP ${resolvedIp}. Select an enterprise asset or valid FQDN.`,
      rttMinMs: 0,
      rttAvgMs: 0,
      rttMaxMs: 0,
      packetLossPct: 100,
      hops: [],
      cliTranscript: [
        `# ${mode} ${resolvedIp} from ${source.label}`,
        `From ${source.ipAddress}: Destination Host Unreachable`,
      ],
    };
  }

  // Firewall check across zones
  const fwProbe = runFirewallRuleEval(state, source.zone, targetNode.zone, 'ICMP', '443');
  const activePath = findShortestDevicePath(
    state.networkDevices,
    state.links,
    source.switchId,
    targetNode.switchId,
    false
  );

  const physicalPath =
    activePath ??
    findShortestDevicePath(
      state.networkDevices,
      state.links,
      source.switchId,
      targetNode.switchId,
      true
    );

  const hops: DiagnosticHop[] = [];
  let cumulativeRtt = 0.6;
  let brokenReason: string | undefined;

  if (physicalPath) {
    for (let i = 0; i < physicalPath.pathIds.length; i++) {
      const devId = physicalPath.pathIds[i];
      const dev = devMap.get(devId);
      const lnk = i > 0 ? physicalPath.linkSequence[i - 1] : undefined;
      const siteName = dev ? siteMap.get(dev.siteId)?.shortName ?? dev.siteId : 'Unknown';

      if (lnk && lnk.status === 'down') {
        brokenReason = `Link down between ${devMap.get(lnk.sourceId)?.name ?? lnk.sourceId} and ${
          devMap.get(lnk.targetId)?.name ?? lnk.targetId
        } (${lnk.mediaType}).`;
        hops.push({
          hop: i + 1,
          deviceId: devId,
          name: dev?.name ?? devId,
          ipAddress: dev?.managementIp ?? '*',
          siteName,
          mediaType: lnk.mediaType,
          rttMs: 0,
          status: 'unreachable',
          note: brokenReason,
        });
        break;
      }

      if (!dev?.powerOn) {
        brokenReason = `Device ${dev?.name ?? devId} is powered off / offline.`;
        hops.push({
          hop: i + 1,
          deviceId: devId,
          name: dev?.name ?? devId,
          ipAddress: '*',
          siteName,
          mediaType: lnk?.mediaType ?? 'Access Port',
          rttMs: 0,
          status: 'unreachable',
          note: brokenReason,
        });
        break;
      }

      const hopLatency = lnk ? lnk.latencyMs : 0.6;
      cumulativeRtt += hopLatency + (dev.congested ? 12 : 0);

      // Check OT firewall block or perimeter block
      if (!fwProbe.action || fwProbe.action === 'DENY') {
        if (dev.type === 'Firewall' || i === physicalPath.pathIds.length - 1) {
          brokenReason = fwProbe.reason;
          hops.push({
            hop: i + 1,
            deviceId: devId,
            name: dev.name,
            ipAddress: dev.managementIp,
            siteName,
            mediaType: lnk?.mediaType ?? 'Firewall Inspection',
            rttMs: Number(cumulativeRtt.toFixed(1)),
            status: 'blocked',
            note: fwProbe.reason,
          });
          break;
        }
      }

      hops.push({
        hop: i + 1,
        deviceId: devId,
        name: dev.name,
        ipAddress: dev.managementIp,
        siteName,
        mediaType: lnk?.mediaType ?? 'Local Switch',
        rttMs: Number(cumulativeRtt.toFixed(1)),
        status: dev.congested || lnk?.status === 'degraded' ? 'degraded' : 'ok',
        note: dev.congested ? 'Device congested' : lnk?.status === 'degraded' ? 'Link degraded' : undefined,
      });
    }
  }

  // Final host hop check
  if (!brokenReason && !targetNode.operational) {
    brokenReason = `Target ${targetNode.label} (${targetNode.ipAddress}) is offline or in maintenance mode.`;
    hops.push({
      hop: hops.length + 1,
      deviceId: targetNode.id,
      name: targetNode.label,
      ipAddress: targetNode.ipAddress,
      siteName: targetNode.siteName,
      mediaType: 'Host NIC',
      rttMs: 0,
      status: 'unreachable',
      note: brokenReason,
    });
  } else if (!brokenReason) {
    cumulativeRtt += 0.8;
    hops.push({
      hop: hops.length + 1,
      deviceId: targetNode.id,
      name: targetNode.label,
      ipAddress: targetNode.ipAddress,
      siteName: targetNode.siteName,
      mediaType: 'Host NIC',
      rttMs: Number(cumulativeRtt.toFixed(1)),
      status: 'ok',
    });
  }

  const reachable = !brokenReason && Boolean(activePath) && fwProbe.action === 'ALLOW' && targetNode.operational;
  const rttAvg = reachable ? Number(cumulativeRtt.toFixed(1)) : 0;
  const rttMin = reachable ? Number(Math.max(0.4, rttAvg * 0.91).toFixed(1)) : 0;
  const rttMax = reachable ? Number((rttAvg * 1.14).toFixed(1)) : 0;
  const packetLossPct = reachable
    ? hops.some((h) => h.status === 'degraded')
      ? 25
      : 0
    : 100;

  const cliTranscript: string[] = [];
  if (mode === 'ping') {
    cliTranscript.push(
      `root@${source.label.toLowerCase()}:~# ping -c 4 ${cleanTarget}`
    );
    if (dnsResolvedBy) {
      cliTranscript.push(`;; DNS resolved ${cleanTarget} -> ${resolvedIp} via ${dnsResolvedBy}`);
    }
    cliTranscript.push(`PING ${cleanTarget} (${resolvedIp}) 56(84) bytes of data.`);
    if (reachable) {
      for (let seq = 1; seq <= 4; seq++) {
        const sample = (rttAvg + (seq - 2.5) * 0.7).toFixed(1);
        cliTranscript.push(
          `64 bytes from ${resolvedIp}: icmp_seq=${seq} ttl=${Math.max(48, 64 - hops.length)} time=${sample} ms`
        );
      }
      cliTranscript.push(`--- ${cleanTarget} ping statistics ---`);
      cliTranscript.push(
        `4 packets transmitted, ${packetLossPct === 0 ? 4 : 3} received, ${packetLossPct}% packet loss`
      );
      cliTranscript.push(`rtt min/avg/max = ${rttMin}/${rttAvg}/${rttMax} ms`);
    } else {
      cliTranscript.push(`Request timeout for icmp_seq 1`);
      cliTranscript.push(`Request timeout for icmp_seq 2`);
      cliTranscript.push(`From ${hops[hops.length - 1]?.ipAddress ?? source.ipAddress}: ${brokenReason ?? 'Host Unreachable'}`);
      cliTranscript.push(`--- ${cleanTarget} ping statistics ---`);
      cliTranscript.push(`4 packets transmitted, 0 received, 100% packet loss`);
    }
  } else {
    cliTranscript.push(
      `root@${source.label.toLowerCase()}:~# traceroute -n ${cleanTarget} (${resolvedIp})`
    );
    for (const h of hops) {
      if (h.status === 'unreachable') {
        cliTranscript.push(` ${String(h.hop).padStart(2, ' ')}  * * *   [${h.name}] ${h.note ?? 'Timeout'}`);
      } else if (h.status === 'blocked') {
        cliTranscript.push(` ${String(h.hop).padStart(2, ' ')}  ${h.ipAddress} (${h.name})  !X  ${h.note ?? 'Admin Prohibited'}`);
      } else {
        cliTranscript.push(
          ` ${String(h.hop).padStart(2, ' ')}  ${h.ipAddress.padEnd(15, ' ')}  ${h.name} (${h.siteName})  ${h.rttMs} ms  [${h.mediaType}]`
        );
      }
    }
  }

  return {
    mode,
    reachable,
    source,
    targetLabel: `${targetNode.label} (${resolvedIp})`,
    resolvedIp,
    dnsResolvedBy,
    firewallVerdict: fwProbe.reason,
    failureReason: brokenReason,
    rttMinMs: rttMin,
    rttAvgMs: rttAvg,
    rttMaxMs: rttMax,
    packetLossPct,
    hops,
    cliTranscript,
  };
}
