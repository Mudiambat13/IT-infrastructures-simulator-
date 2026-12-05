import {
  InfrastructureState,
  MaintenanceWindow,
  NocAlert,
  OperationalState,
  SiteId,
  TelemetryPoint,
} from '../types/infra';

const WAN_LINK_TO_VPN_MAP: Record<string, string> = {
  'wan-hq-plant': 'vpn-s2s-plant',
  'wan-hq-minea': 'vpn-s2s-minea',
  'wan-hq-mineb': 'vpn-s2s-mineb',
  'wan-hq-admin': 'vpn-corp-admin',
  'wan-hq-remote': 'vpn-ssl-remote',
  'wan-hq-dakar': 'vpn-s2s-dakar',
  'wan-hq-abidjan': 'vpn-s2s-abidjan',
  'wan-hq-lagos': 'vpn-s2s-lagos',
  'wan-hq-accra': 'vpn-s2s-accra',
};

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function formatClockTime(iso: string): string {
  return iso.slice(11, 19);
}

function parseHhMmToMinutes(hhmm: string): number {
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return 0;
  return ((h % 24) * 60 + (m % 60));
}

function evaluateMaintenanceWindowStatus(
  win: MaintenanceWindow,
  simClockIso: string
): { isActive: boolean; status: MaintenanceWindow['status'] } {
  if (!win.enabled) {
    return { isActive: false, status: 'Disabled' };
  }
  if (win.forceActive) {
    return { isActive: true, status: 'Active' };
  }
  const nowMins = parseHhMmToMinutes(simClockIso.slice(11, 16));
  const startMins = parseHhMmToMinutes(win.startTimeUtc);
  const endMins = startMins + Math.max(5, win.durationMin);

  const inInterval =
    endMins < 1440
      ? nowMins >= startMins && nowMins < endMins
      : nowMins >= startMins || nowMins < endMins % 1440;

  if (inInterval) {
    return { isActive: true, status: 'Active' };
  }
  if (win.recurrence === 'One-Time' && nowMins >= endMins % 1440 && win.lastTriggeredClock) {
    return { isActive: false, status: 'Completed' };
  }
  return { isActive: false, status: 'Scheduled' };
}

function makeAlert(
  timestamp: string,
  severity: NocAlert['severity'],
  sourceId: string,
  sourceName: string,
  siteId: SiteId,
  category: NocAlert['category'],
  message: string
): NocAlert {
  return {
    id: `al-${sourceId}-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
    timestamp,
    severity,
    sourceId,
    sourceName,
    siteId,
    category,
    message,
    acknowledged: false,
    resolved: false,
  };
}

/**
 * Recomputes all network reachability, fault propagation, link statuses,
 * server/endpoint/app/OT states, and NOC alerts from current physical & admin states.
 */
export function recomputeInfrastructure(
  inputState: InfrastructureState,
  advanceTelemetry = false
): InfrastructureState {
  const state: InfrastructureState = structuredClone(inputState);
  const nowStr = formatClockTime(state.simClockIso);

  // 1. Update VPN tunnel operational states based on endpoint routers/firewalls & admin flags
  const devMap = new Map(state.networkDevices.map((d) => [d.id, d]));
  const siteMap = new Map(state.sites.map((s) => [s.id, s]));

  state.vpns = state.vpns.map((vpn) => {
    const hqGw = vpn.localEndpoint.includes('FW')
      ? devMap.get('dev-hq-fw01')
      : devMap.get('dev-hq-rtr01');
    const hqSite = siteMap.get('site-hq');
    const targetSite =
      vpn.targetSiteId !== 'remote-users' ? siteMap.get(vpn.targetSiteId) : undefined;
    const remoteDev = state.networkDevices.find((d) => d.name === vpn.remoteEndpoint);

    if (!vpn.adminEnabled) {
      return {
        ...vpn,
        status: 'disconnected',
        throughputMbps: 0,
        uptimeSeconds: 0,
      };
    }

    if (
      vpn.simulatedFailure ||
      !hqGw?.powerOn ||
      !hqSite?.internetUp ||
      (targetSite && !targetSite.internetUp) ||
      (remoteDev && !remoteDev.powerOn)
    ) {
      return {
        ...vpn,
        status: 'failed',
        throughputMbps: 0,
        packetLossPct: 100,
      };
    }

    const jitter = advanceTelemetry ? (Math.random() - 0.5) * 1.4 : 0;
    const tpDelta = advanceTelemetry ? (Math.random() - 0.5) * 45 : 0;
    const congested = hqGw.congested || Boolean(remoteDev?.congested);

    return {
      ...vpn,
      status: congested ? 'degraded' : 'established',
      latencyMs: Number(clamp(vpn.latencyMs + jitter + (congested ? 18 : 0), 2, 180).toFixed(1)),
      packetLossPct: congested ? Number((0.8 + Math.random() * 1.4).toFixed(2)) : Number((0.01 + Math.random() * 0.04).toFixed(2)),
      throughputMbps: Math.round(clamp(vpn.throughputMbps + tpDelta, 20, vpn.bandwidthMbps * 0.92)),
      uptimeSeconds: advanceTelemetry ? vpn.uptimeSeconds + Math.round(5 * state.simSpeed) : vpn.uptimeSeconds,
    };
  });

  const vpnMap = new Map(state.vpns.map((v) => [v.id, v]));

  // 2. Recompute link statuses (considering endpoints powered on, adminUp, and mapped VPN for WAN links)
  state.links = state.links.map((link) => {
    const src = devMap.get(link.sourceId);
    const dst = devMap.get(link.targetId);
    const mappedVpnId = WAN_LINK_TO_VPN_MAP[link.id];
    const mappedVpn = mappedVpnId ? vpnMap.get(mappedVpnId) : undefined;

    if (!link.adminUp || !src?.powerOn || !dst?.powerOn) {
      return {
        ...link,
        status: 'down',
        utilizationPct: 0,
        packetLossPct: 100,
      };
    }

    if (mappedVpn && (mappedVpn.status === 'disconnected' || mappedVpn.status === 'failed')) {
      return {
        ...link,
        status: 'down',
        utilizationPct: 0,
        packetLossPct: 100,
      };
    }

    const congested = link.congested || src.congested || dst.congested;
    const baseUtil = advanceTelemetry
      ? clamp(link.utilizationPct + (Math.random() - 0.48) * 6, 8, 72)
      : link.utilizationPct;

    return {
      ...link,
      status: congested ? 'degraded' : 'up',
      utilizationPct: Math.round(congested ? clamp(baseUtil + 42, 84, 99) : baseUtil),
      latencyMs: Number((congested ? link.latencyMs + 14 : Math.max(0.2, link.latencyMs)).toFixed(1)),
      packetLossPct: congested ? Number((1.2 + Math.random() * 2.1).toFixed(2)) : Number((link.isWan ? 0.02 : 0).toFixed(2)),
    };
  });

  // 3. BFS Reachability from HQ Core Switch (dev-hq-core01)
  const reachableDevices = new Set<string>();
  const coreSwitch = devMap.get('dev-hq-core01');
  if (coreSwitch && coreSwitch.powerOn) {
    const queue: string[] = [coreSwitch.id];
    reachableDevices.add(coreSwitch.id);

    while (queue.length > 0) {
      const currentId = queue.shift()!;
      for (const link of state.links) {
        if (link.status === 'down') continue;
        let neighborId: string | null = null;
        if (link.sourceId === currentId) neighborId = link.targetId;
        else if (link.targetId === currentId) neighborId = link.sourceId;

        if (neighborId && !reachableDevices.has(neighborId)) {
          const neighbor = devMap.get(neighborId);
          if (neighbor && neighbor.powerOn) {
            reachableDevices.add(neighborId);
            queue.push(neighborId);
          }
        }
      }
    }
  }

  // 4. Update Network Devices & Switch Ports
  state.networkDevices = state.networkDevices.map((dev) => {
    const isReachable = reachableDevices.has(dev.id);
    let status: OperationalState = 'online';
    if (!dev.powerOn) status = 'offline';
    else if (!isReachable && dev.id !== 'dev-hq-core01') status = 'unreachable';
    else if (dev.congested) status = 'degraded';

    const cpuDelta = advanceTelemetry ? (Math.random() - 0.5) * 4 : 0;
    const memDelta = advanceTelemetry ? (Math.random() - 0.5) * 1.5 : 0;

    const updatedPorts = dev.ports.map((p) => {
      if (!dev.powerOn || !p.adminUp) {
        return {
          ...p,
          linkUp: false,
          stpState: 'Disabled' as const,
          rxMbps: 0,
          txMbps: 0,
        };
      }
      const connectedDev = p.connectedDeviceId ? devMap.get(p.connectedDeviceId) : undefined;
      const connectedSrv = p.connectedDeviceId
        ? state.servers.find((s) => s.id === p.connectedDeviceId)
        : undefined;
      const connectedEp = p.connectedDeviceId
        ? state.endpoints.find((e) => e.id === p.connectedDeviceId)
        : undefined;

      let targetPowered = Boolean(p.connectedDeviceName);
      if (connectedDev) targetPowered = connectedDev.powerOn;
      if (connectedSrv) targetPowered = connectedSrv.powerState === 'running' && !connectedSrv.hardwareFault;
      if (connectedEp) targetPowered = connectedEp.adminConnected && !connectedEp.nicFailure && !connectedEp.restarting;

      const linkUp = targetPowered && (isReachable || dev.siteId === 'site-hq');
      return {
        ...p,
        linkUp,
        stpState: linkUp ? ('Forwarding' as const) : ('Disabled' as const),
        rxMbps: linkUp ? Math.round(clamp(p.rxMbps + (advanceTelemetry ? (Math.random() - 0.5) * 16 : 0), 4, p.speedGbps * 850)) : 0,
        txMbps: linkUp ? Math.round(clamp(p.txMbps + (advanceTelemetry ? (Math.random() - 0.5) * 16 : 0), 4, p.speedGbps * 850)) : 0,
        errors: dev.congested && linkUp ? p.errors + (advanceTelemetry ? 2 : 0) : p.errors,
      };
    });

    return {
      ...dev,
      reachableFromHq: isReachable,
      status,
      cpuUsage: dev.powerOn ? Math.round(clamp(dev.cpuUsage + cpuDelta + (dev.congested ? 15 : 0), 8, 98)) : 0,
      memoryUsage: dev.powerOn ? Math.round(clamp(dev.memoryUsage + memDelta, 15, 95)) : 0,
      uptimeSeconds: dev.powerOn ? (advanceTelemetry ? dev.uptimeSeconds + Math.round(5 * state.simSpeed) : dev.uptimeSeconds) : 0,
      ports: updatedPorts,
    };
  });

  const updatedDevMap = new Map(state.networkDevices.map((d) => [d.id, d]));

  // 5. Update Sites WAN status
  state.sites = state.sites.map((site) => {
    const siteRouter = state.networkDevices.find(
      (d) => d.siteId === site.id && (d.type === 'Router' || d.type === 'Core Switch')
    );
    const siteReachable = site.id === 'site-hq'
      ? Boolean(updatedDevMap.get('dev-hq-core01')?.powerOn)
      : Boolean(siteRouter && reachableDevices.has(siteRouter.id));

    let wanStatus: OperationalState = 'online';
    if (!site.internetUp || !siteRouter?.powerOn) wanStatus = 'offline';
    else if (!siteReachable) wanStatus = 'unreachable';
    else if (
      state.links.some(
        (l) => l.isWan && (l.sourceSiteId === site.id || l.targetSiteId === site.id) && l.status === 'degraded'
      )
    ) {
      wanStatus = 'degraded';
    }

    return {
      ...site,
      wanStatus,
    };
  });

  // 5b. Evaluate Maintenance Scheduler windows against simClockIso
  const scheduledMaintServerIds = new Set<string>();
  const suppressedServerIds = new Set<string>();
  const triggeredBackupJobIds = new Set<string>();

  state.maintenanceWindows = (state.maintenanceWindows ?? []).map((win) => {
    const evalRes = evaluateMaintenanceWindowStatus(win, state.simClockIso);
    if (evalRes.isActive) {
      for (const sId of win.targetServerIds) {
        scheduledMaintServerIds.add(sId);
        if (win.suppressMonitoring) suppressedServerIds.add(sId);
      }
      if (win.taskType === 'Backup Job') {
        for (const bId of win.targetBackupJobIds) {
          triggeredBackupJobIds.add(bId);
        }
      }
    }
    return {
      ...win,
      status: evalRes.status,
      lastTriggeredClock: evalRes.isActive ? nowStr.slice(0, 5) : win.lastTriggeredClock,
    };
  });

  // 6. Update Servers (checking hypervisor dependency, switch & port reachability, and scheduled maintenance)
  // First pass: determine physical/hypervisor power states
  const serverPowerMap = new Map(state.servers.map((s) => [s.id, s]));

  state.servers = state.servers.map((srv) => {
    const sw = updatedDevMap.get(srv.connectedSwitchId);
    const port = sw?.ports.find((p) => p.portNumber === srv.connectedPort);
    const portActive = Boolean(sw?.powerOn && port?.adminUp);
    const hv = srv.hypervisorId ? serverPowerMap.get(srv.hypervisorId) : undefined;
    const hvUp = !hv || (hv.powerState === 'running' && !hv.hardwareFault);
    const scheduledMaint = scheduledMaintServerIds.has(srv.id);
    const monitoringSuppressed = suppressedServerIds.has(srv.id);

    const netReachable = Boolean(sw?.reachableFromHq && portActive);
    let serviceStatus: OperationalState = 'online';

    if (srv.powerState === 'stopped' || srv.hardwareFault || !hvUp) {
      serviceStatus = 'offline';
    } else if (srv.maintenanceMode || scheduledMaint) {
      serviceStatus = 'maintenance';
    } else if (!netReachable) {
      serviceStatus = 'unreachable';
    } else if (srv.overloaded || srv.powerState === 'restarting') {
      serviceStatus = 'degraded';
    }

    const isRunning = srv.powerState === 'running' && !srv.hardwareFault && hvUp;
    const cpuBase = srv.overloaded ? 94 : srv.cpuUtilization;
    const nextCpu = isRunning
      ? Math.round(clamp(cpuBase + (advanceTelemetry ? (Math.random() - 0.48) * 5 : 0), srv.overloaded ? 88 : 10, 99))
      : 0;
    const nextRam = isRunning
      ? Math.round(clamp(srv.ramUtilization + (advanceTelemetry ? (Math.random() - 0.5) * 2 : 0) + (srv.overloaded ? 12 : 0), 18, 98))
      : 0;
    const nextTemp = isRunning
      ? Math.round(clamp(32 + nextCpu * 0.34 + (srv.overloaded ? 12 : 0), 30, 86))
      : 22;

    return {
      ...srv,
      scheduledMaintenance: scheduledMaint,
      monitoringSuppressed,
      reachableFromHq: netReachable,
      serviceStatus,
      cpuUtilization: nextCpu,
      ramUtilization: nextRam,
      temperatureC: nextTemp,
      networkThroughputMbps: isRunning && netReachable
        ? Math.round(clamp(srv.networkThroughputMbps + (advanceTelemetry ? (Math.random() - 0.5) * 60 : 0), 40, 8500))
        : 0,
      uptimeSeconds: isRunning ? (advanceTelemetry ? srv.uptimeSeconds + Math.round(5 * state.simSpeed) : srv.uptimeSeconds) : 0,
    };
  });

  const updatedSrvMap = new Map(state.servers.map((s) => [s.id, s]));

  // 7. Sync Core Global Services (AD, DNS, DHCP) with DC-AD-PRIMARY-01
  const primaryDc = updatedSrvMap.get('srv-ad-01');
  const dcAlive = primaryDc?.serviceStatus === 'online';
  const effectiveDnsUp = state.services.dnsOperational && dcAlive;
  const effectiveAdUp = state.services.adDomainOperational && dcAlive;
  const effectiveDhcpUp = state.services.dhcpOperational && dcAlive;

  // 8. Update Endpoints (switch, port, site reachability, NIC failure)
  state.endpoints = state.endpoints.map((ep) => {
    const sw = updatedDevMap.get(ep.connectedSwitchId);
    const port = sw?.ports.find((p) => p.portNumber === ep.portNumber);
    const switchReachable = Boolean(sw?.powerOn && sw?.reachableFromHq && port?.adminUp);

    let connectionStatus: OperationalState = 'online';
    if (!ep.adminConnected || ep.nicFailure) {
      connectionStatus = 'offline';
    } else if (ep.restarting) {
      connectionStatus = 'degraded';
    } else if (!sw?.powerOn || !port?.adminUp || !switchReachable) {
      connectionStatus = 'unreachable';
    } else if (sw.congested) {
      connectionStatus = 'degraded';
    }

    return {
      ...ep,
      connectionStatus,
      networkActivityKbps:
        connectionStatus === 'online' || connectionStatus === 'degraded'
          ? Math.round(clamp(ep.networkActivityKbps + (advanceTelemetry ? (Math.random() - 0.5) * 180 : 0), 32, 12000))
          : 0,
    };
  });

  // 9. Update Web Applications (Server + DB + Firewall + DNS dependency)
  const hqFw = updatedDevMap.get('dev-hq-fw01');
  const hqInternet = siteMap.get('site-hq')?.internetUp ?? true;

  state.webApps = state.webApps.map((app) => {
    const webSrv = updatedSrvMap.get(app.serverId);
    const dbSrv = app.dbServerId ? updatedSrvMap.get(app.dbServerId) : undefined;

    const webHostUp = webSrv && (webSrv.serviceStatus === 'online' || webSrv.serviceStatus === 'degraded');
    const dbHostUp = !dbSrv || (dbSrv.serviceStatus === 'online' || dbSrv.serviceStatus === 'degraded');
    const isExternal = app.id === 'web-corp';
    const perimeterBlocked = isExternal && (!hqFw?.powerOn || !hqInternet);

    let status: OperationalState = 'online';
    if (app.adminStopped || !webHostUp || perimeterBlocked) {
      status = 'offline';
    } else if (
      app.dbConnectionFailed ||
      !dbHostUp ||
      !effectiveDnsUp ||
      app.sslStatus === 'Expired' ||
      app.highTrafficSpike ||
      webSrv?.serviceStatus === 'degraded'
    ) {
      status = 'degraded';
    } else if (app.sslStatus === 'Expiring Soon') {
      status = 'degraded';
    }

    const rps =
      status === 'offline'
        ? 0
        : Math.round(
            clamp(
              (app.highTrafficSpike ? 1450 : app.requestRateRps) +
                (advanceTelemetry ? (Math.random() - 0.5) * 28 : 0),
              12,
              4200
            )
          );
    const latency =
      status === 'offline'
        ? 0
        : Math.round(
            clamp(
              45 +
                (app.highTrafficSpike ? 380 : 0) +
                (app.dbConnectionFailed || !dbHostUp ? 520 : 0) +
                (!effectiveDnsUp ? 250 : 0) +
                (advanceTelemetry ? (Math.random() - 0.5) * 16 : 0),
              18,
              2400
            )
          );
    const errRate =
      status === 'offline'
        ? 100
        : Number(
            clamp(
              (app.dbConnectionFailed || !dbHostUp ? 28.5 : 0) +
                (!effectiveDnsUp ? 18.2 : 0) +
                (app.highTrafficSpike ? 4.4 : 0) +
                0.08,
              0.01,
              100
            ).toFixed(2)
          );

    return {
      ...app,
      status,
      requestRateRps: rps,
      responseTimeMs: latency,
      httpErrorRatePct: errRate,
      availabilityPct: status === 'offline' ? Number(Math.max(92, app.availabilityPct - 0.08).toFixed(2)) : app.availabilityPct,
    };
  });

  // 10. Update Industrial OT Equipment (depends on Plant Core, OT Firewall, OT Switch, and Historian/ERP path)
  const otFw = updatedDevMap.get('dev-plant-otfw01');
  const otSw = updatedDevMap.get('dev-plant-otsw01');
  const otInternetRule = state.firewallRules.find((r) => r.id === 'fw-4');
  const otExposed = Boolean(otInternetRule && otInternetRule.action === 'ALLOW' && otInternetRule.enabled);

  state.otEquipment = state.otEquipment.map((eq) => {
    const sw = updatedDevMap.get(eq.connectedSwitchId);
    let status: OperationalState = 'online';
    if (!sw?.powerOn || !otSw?.powerOn) {
      status = 'offline';
    } else if (!otFw?.powerOn && (eq.zone === 'Industrial DMZ' || eq.zone === 'SCADA Network')) {
      status = 'degraded';
    } else if (!sw.reachableFromHq) {
      status = 'degraded'; // Islanded local OT operation still runs locally, corporate historian sync degraded
    }

    let telemetryValue = eq.telemetryValue;
    if (advanceTelemetry && status === 'online') {
      if (eq.id === 'ot-plc-01') {
        telemetryValue = `${Math.round(1380 + Math.random() * 90)} t/hr`;
      } else if (eq.id === 'ot-plc-02') {
        telemetryValue = `${Math.round(1178 + Math.random() * 14)} °C`;
      } else if (eq.id === 'ot-hist-01') {
        telemetryValue = `${(14100 + Math.round(Math.random() * 450)).toLocaleString()} tags/s`;
      }
    }

    return {
      ...eq,
      internetExposed: otExposed,
      status,
      telemetryValue,
    };
  });

  // 10b. Update Backup Replication Jobs & DR Failover Plans
  state.backupJobs = (state.backupJobs ?? []).map((job) => {
    const srcSrv = updatedSrvMap.get(job.sourceServerId);
    const dstSrv = updatedSrvMap.get(job.targetServerId);
    const isMaintAllowed = (s?: typeof srcSrv) =>
      Boolean(
        s &&
          (s.serviceStatus === 'online' ||
            s.serviceStatus === 'degraded' ||
            s.scheduledMaintenance)
      );
    const srcOk = isMaintAllowed(srcSrv);
    const dstOk = isMaintAllowed(dstSrv);
    const crossSite = job.sourceSiteId !== job.targetSiteId;
    const wanOk = !crossSite || Boolean(srcSrv?.reachableFromHq && dstSrv?.reachableFromHq);
    const triggeredByWindow = triggeredBackupJobIds.has(job.id);

    if (job.compromised) {
      return {
        ...job,
        status: 'Compromised',
        currentRpoLagMin: advanceTelemetry ? job.currentRpoLagMin + Math.round(state.simSpeed) : job.currentRpoLagMin,
      };
    }

    if (!srcOk || !dstOk || !wanOk) {
      return {
        ...job,
        status: 'Failed',
        currentRpoLagMin: advanceTelemetry ? job.currentRpoLagMin + Math.round(2 * state.simSpeed) : job.currentRpoLagMin,
      };
    }

    if (triggeredByWindow) {
      return {
        ...job,
        status: 'Healthy',
        currentRpoLagMin: 1,
        lastBackupTime: nowStr.slice(0, 5),
      };
    }

    const degraded =
      srcSrv?.serviceStatus === 'degraded' ||
      dstSrv?.serviceStatus === 'degraded' ||
      state.links.some(
        (l) =>
          l.isWan &&
          l.status === 'degraded' &&
          (l.sourceSiteId === job.sourceSiteId ||
            l.targetSiteId === job.sourceSiteId ||
            l.sourceSiteId === job.targetSiteId ||
            l.targetSiteId === job.targetSiteId)
      );

    const nextLag = degraded
      ? Math.min(job.rpoTargetMin + 18, job.currentRpoLagMin + (advanceTelemetry ? 2 : 0))
      : Math.max(2, Math.min(job.rpoTargetMin - 1, advanceTelemetry ? Math.max(2, job.currentRpoLagMin - 1) : job.currentRpoLagMin));

    return {
      ...job,
      status: degraded || nextLag > job.rpoTargetMin ? 'Lagging' : 'Healthy',
      currentRpoLagMin: nextLag,
      lastBackupTime: !degraded && advanceTelemetry ? nowStr.slice(0, 5) : job.lastBackupTime,
    };
  });

  state.drPlans = (state.drPlans ?? []).map((plan) => {
    const primarySrv = updatedSrvMap.get(plan.primaryServerId);
    const drSrv = updatedSrvMap.get(plan.drServerId);
    const drOk = Boolean(drSrv && (drSrv.serviceStatus === 'online' || drSrv.serviceStatus === 'degraded'));
    const primaryOk = Boolean(primarySrv && (primarySrv.serviceStatus === 'online' || primarySrv.serviceStatus === 'degraded'));

    let status: 'Standby Ready' | 'Failed Over' | 'Degraded' = 'Standby Ready';
    if (plan.activeSite === 'dr') {
      status = drOk ? 'Failed Over' : 'Degraded';
    } else if (!drOk || !primaryOk) {
      status = 'Degraded';
    }

    return {
      ...plan,
      status,
    };
  });

  // If a DR plan is currently failed over to secondary site, reflect DR server host on mapped webApp
  state.webApps = state.webApps.map((app) => {
    const drPlan = state.drPlans.find((p) => p.webAppId === app.id && p.activeSite === 'dr');
    if (!drPlan) return app;
    const drSrv = updatedSrvMap.get(drPlan.drServerId);
    const drHostUp = Boolean(drSrv && (drSrv.serviceStatus === 'online' || drSrv.serviceStatus === 'degraded'));
    return {
      ...app,
      ipAddress: drSrv?.ipAddress ?? app.ipAddress,
      status: app.adminStopped || !drHostUp ? 'offline' : app.sslStatus === 'Expired' || drSrv?.serviceStatus === 'degraded' ? 'degraded' : 'online',
      responseTimeMs: drHostUp ? Math.max(42, app.responseTimeMs) : 0,
      httpErrorRatePct: drHostUp ? 0.12 : 100,
    };
  });

  // 11. Reconcile & Emit NOC Alerts automatically on fault conditions
  const activeIssues: Array<{
    key: string;
    severity: NocAlert['severity'];
    sourceId: string;
    sourceName: string;
    siteId: SiteId;
    category: NocAlert['category'];
    message: string;
  }> = [];

  for (const dev of state.networkDevices) {
    if (dev.status === 'offline') {
      activeIssues.push({
        key: `${dev.id}:Network`,
        severity: 'critical',
        sourceId: dev.id,
        sourceName: dev.name,
        siteId: dev.siteId,
        category: 'Network',
        message: `${dev.type} ${dev.name} (${dev.managementIp}) is powered off / offline. Downstream paths impacted.`,
      });
    } else if (dev.status === 'unreachable') {
      activeIssues.push({
        key: `${dev.id}:Network`,
        severity: 'critical',
        sourceId: dev.id,
        sourceName: dev.name,
        siteId: dev.siteId,
        category: 'Network',
        message: `${dev.name} is unreachable from HQ Core Switch via WAN/L2/L3 path.`,
      });
    } else if (dev.status === 'degraded') {
      activeIssues.push({
        key: `${dev.id}:Network`,
        severity: 'warning',
        sourceId: dev.id,
        sourceName: dev.name,
        siteId: dev.siteId,
        category: 'Network',
        message: `High congestion and packet drops detected on ${dev.name}.`,
      });
    }
  }

  for (const srv of state.servers) {
    if (srv.monitoringSuppressed) continue;
    if (srv.serviceStatus === 'offline' || srv.serviceStatus === 'unreachable') {
      activeIssues.push({
        key: `${srv.id}:Hardware`,
        severity: 'critical',
        sourceId: srv.id,
        sourceName: srv.hostname,
        siteId: srv.siteId,
        category: 'Hardware',
        message:
          srv.serviceStatus === 'unreachable'
            ? `Server ${srv.hostname} (${srv.ipAddress}) is unreachable due to upstream switch/WAN failure.`
            : `Server ${srv.hostname} (${srv.role}) is offline (${srv.hardwareFault ? 'Hardware Fault' : 'Powered Off'}).`,
      });
    } else if (srv.overloaded) {
      activeIssues.push({
        key: `${srv.id}:Hardware`,
        severity: 'warning',
        sourceId: srv.id,
        sourceName: srv.hostname,
        siteId: srv.siteId,
        category: 'Hardware',
        message: `CPU/Memory saturation on ${srv.hostname}: CPU ${srv.cpuUtilization}%, Temp ${srv.temperatureC}°C.`,
      });
    }
  }

  for (const vpn of state.vpns) {
    if (vpn.status === 'failed' || vpn.status === 'disconnected') {
      activeIssues.push({
        key: `${vpn.id}:WAN/VPN`,
        severity: 'critical',
        sourceId: vpn.id,
        sourceName: vpn.name,
        siteId: vpn.sourceSiteId,
        category: 'WAN/VPN',
        message: `${vpn.type} ${vpn.name} (${vpn.remoteEndpoint}) is ${vpn.status.toUpperCase()}. Remote path disrupted.`,
      });
    }
  }

  if (!effectiveDnsUp) {
    activeIssues.push({
      key: `svc-dns:Service`,
      severity: 'critical',
      sourceId: 'svc-dns',
      sourceName: 'Enterprise DNS (company.local)',
      siteId: 'site-hq',
      category: 'Service',
      message: 'Primary DNS resolution service is offline. Hostname lookups for company.local are failing.',
    });
  }

  if (!effectiveDhcpUp) {
    activeIssues.push({
      key: `svc-dhcp:Service`,
      severity: 'critical',
      sourceId: 'svc-dhcp',
      sourceName: 'Enterprise DHCP Pool Manager',
      siteId: 'site-hq',
      category: 'Service',
      message: 'DHCP lease server is unreachable/failed. Workstation IP renewals will fail.',
    });
  }

  if (!effectiveAdUp) {
    activeIssues.push({
      key: `svc-ad:Service`,
      severity: 'critical',
      sourceId: 'svc-ad',
      sourceName: 'Active Directory DC01',
      siteId: 'site-hq',
      category: 'Service',
      message: 'Domain Controller DC-AD-PRIMARY-01 is unavailable. Kerberos/LDAP authentication degraded.',
    });
  }

  for (const app of state.webApps) {
    const hostSuppressed = suppressedServerIds.has(app.serverId) || (app.dbServerId ? suppressedServerIds.has(app.dbServerId) : false);
    if (hostSuppressed) continue;
    if (app.status === 'offline') {
      activeIssues.push({
        key: `${app.id}:Service`,
        severity: 'critical',
        sourceId: app.id,
        sourceName: app.domain,
        siteId: 'site-hq',
        category: 'Service',
        message: `${app.name} (${app.domain}) is DOWN (HTTP 503 / host unreachable).`,
      });
    } else if (app.dbConnectionFailed || app.sslStatus === 'Expired') {
      activeIssues.push({
        key: `${app.id}:Service`,
        severity: 'warning',
        sourceId: app.id,
        sourceName: app.domain,
        siteId: 'site-hq',
        category: 'Service',
        message: app.sslStatus === 'Expired'
          ? `TLS certificate expired for ${app.domain}. Browsers blocking HTTPS.`
          : `Database connection failure on ${app.name} (${app.domain}).`,
      });
    }
  }

  if (otExposed) {
    activeIssues.push({
      key: `ot-exposure:OT Integration`,
      severity: 'critical',
      sourceId: 'fw-4',
      sourceName: 'PLANT-OT-FW-01',
      siteId: 'site-plant',
      category: 'OT Integration',
      message: 'CRITICAL POLICY VIOLATION: Firewall rule fw-4 allows direct Internet -> Industrial OT Network traffic!',
    });
  }

  for (const job of state.backupJobs) {
    const jobSuppressed = suppressedServerIds.has(job.sourceServerId) || suppressedServerIds.has(job.targetServerId);
    if (job.status === 'Compromised') {
      activeIssues.push({
        key: `${job.id}:Security`,
        severity: 'critical',
        sourceId: job.id,
        sourceName: job.name,
        siteId: job.sourceSiteId,
        category: 'Security',
        message: `Ransomware / integrity anomaly detected on ${job.workload}. Restore from immutable snapshot required.`,
      });
    } else if (job.status === 'Failed' && !jobSuppressed) {
      activeIssues.push({
        key: `${job.id}:Service`,
        severity: 'warning',
        sourceId: job.id,
        sourceName: job.name,
        siteId: job.targetSiteId,
        category: 'Service',
        message: `Backup replication ${job.name} failed (RPO lag ${job.currentRpoLagMin}m / target ${job.rpoTargetMin}m).`,
      });
    }
  }

  const activeIssueKeys = new Set(activeIssues.map((i) => i.key));
  const updatedAlerts = state.alerts.map((al) => {
    const k = `${al.sourceId}:${al.category}`;
    if (!al.resolved && !activeIssueKeys.has(k) && al.sourceId !== 'web-cmms') {
      return { ...al, resolved: true };
    }
    return al;
  });

  const existingOpenKeys = new Set(
    updatedAlerts.filter((a) => !a.resolved).map((a) => `${a.sourceId}:${a.category}`)
  );

  for (const issue of activeIssues) {
    if (!existingOpenKeys.has(issue.key)) {
      updatedAlerts.unshift(
        makeAlert(
          nowStr,
          issue.severity,
          issue.sourceId,
          issue.sourceName,
          issue.siteId,
          issue.category,
          issue.message
        )
      );
    }
  }

  state.alerts = updatedAlerts.slice(0, 80);

  // 12. Append Telemetry History Point when advancing simulation tick
  if (advanceTelemetry) {
    const onlineDevs = state.networkDevices.filter((d) => d.status === 'online' || d.status === 'degraded').length;
    const onlineSrvs = state.servers.filter((s) => s.serviceStatus === 'online' || s.serviceStatus === 'degraded').length;
    const totalThroughputMbps = state.servers.reduce((acc, s) => acc + s.networkThroughputMbps, 0);
    const activeWan = state.links.filter((l) => l.isWan && l.status !== 'down');
    const avgLatency =
      activeWan.length > 0
        ? activeWan.reduce((acc, l) => acc + l.latencyMs, 0) / activeWan.length
        : 0;
    const avgLoss =
      state.links.length > 0
        ? state.links.reduce((acc, l) => acc + (l.status === 'down' ? 10 : l.packetLossPct), 0) / state.links.length
        : 0;
    const runningServers = state.servers.filter((s) => s.powerState === 'running');
    const avgCpu =
      runningServers.length > 0
        ? runningServers.reduce((acc, s) => acc + s.cpuUtilization, 0) / runningServers.length
        : 0;
    const avgRam =
      runningServers.length > 0
        ? runningServers.reduce((acc, s) => acc + s.ramUtilization, 0) / runningServers.length
        : 0;

    const nextPoint: TelemetryPoint = {
      time: state.simClockIso.slice(11, 16),
      bandwidthGbps: Number((totalThroughputMbps / 1000).toFixed(2)),
      latencyMs: Number(avgLatency.toFixed(1)),
      packetLossPct: Number(avgLoss.toFixed(2)),
      avgCpuPct: Number(avgCpu.toFixed(1)),
      avgRamPct: Number(avgRam.toFixed(1)),
      networkAvailabilityPct: Number(((onlineDevs / Math.max(1, state.networkDevices.length)) * 100).toFixed(1)),
      serverAvailabilityPct: Number(((onlineSrvs / Math.max(1, state.servers.length)) * 100).toFixed(1)),
    };

    state.telemetryHistory = [...state.telemetryHistory.slice(-29), nextPoint];

    if (state.siteSla) {
      const nextSla = { ...state.siteSla };
      for (const site of state.sites) {
        const cur = nextSla[site.id] ?? {
          siteId: site.id,
          uptimeTicks: 100,
          totalTicks: 100,
          availabilityPct: 100,
        };
        const isUp = site.wanStatus === 'online' || site.wanStatus === 'degraded';
        const totalTicks = cur.totalTicks + 1;
        const uptimeTicks = cur.uptimeTicks + (isUp ? 1 : 0);
        nextSla[site.id] = {
          siteId: site.id,
          uptimeTicks,
          totalTicks,
          availabilityPct: Number(((uptimeTicks / totalTicks) * 100).toFixed(2)),
          lastOutageTime: isUp ? cur.lastOutageTime : nowStr.slice(0, 5),
        };
      }
      state.siteSla = nextSla;
    }
  }

  return state;
}

export function stepSimulationTick(state: InfrastructureState): InfrastructureState {
  const nextMs = new Date(state.simClockIso).getTime() + Math.round(60_000 * state.simSpeed);
  const nextState: InfrastructureState = {
    ...state,
    tickCount: state.tickCount + 1,
    simClockIso: new Date(nextMs).toISOString(),
  };
  return recomputeInfrastructure(nextState, true);
}

export function recoverAllInfrastructure(state: InfrastructureState): InfrastructureState {
  const next: InfrastructureState = structuredClone(state);
  next.sites = next.sites.map((s) => ({ ...s, internetUp: true }));
  next.networkDevices = next.networkDevices.map((d) => ({
    ...d,
    powerOn: true,
    congested: false,
    ports: d.ports.map((p) => ({ ...p, adminUp: true })),
  }));
  next.links = next.links.map((l) => ({ ...l, adminUp: true, congested: false }));
  next.servers = next.servers.map((s) => ({
    ...s,
    powerState: 'running',
    maintenanceMode: false,
    scheduledMaintenance: false,
    monitoringSuppressed: false,
    overloaded: false,
    hardwareFault: false,
  }));
  next.maintenanceWindows = (next.maintenanceWindows ?? []).map((mw) => ({
    ...mw,
    forceActive: false,
  }));
  next.vpns = next.vpns.map((v) => ({
    ...v,
    adminEnabled: true,
    simulatedFailure: false,
  }));
  next.webApps = next.webApps.map((w) => ({
    ...w,
    adminStopped: false,
    highTrafficSpike: false,
    dbConnectionFailed: false,
    sslStatus: w.sslDaysRemaining <= 0 ? 'Valid' : w.sslDaysRemaining < 20 ? 'Expiring Soon' : 'Valid',
    sslDaysRemaining: w.sslDaysRemaining <= 0 ? 180 : w.sslDaysRemaining,
  }));
  next.endpoints = next.endpoints.map((e) => ({
    ...e,
    adminConnected: true,
    nicFailure: false,
    restarting: false,
  }));
  next.firewallRules = next.firewallRules.map((r) =>
    r.id === 'fw-4' ? { ...r, action: 'DENY', enabled: true } : r
  );
  next.services = {
    dnsOperational: true,
    dhcpOperational: true,
    adDomainOperational: true,
    ntpSynced: true,
    snmpPollingActive: true,
  };
  next.backupJobs = (next.backupJobs ?? []).map((b) => ({
    ...b,
    compromised: false,
    currentRpoLagMin: Math.min(b.currentRpoLagMin, 5),
    status: 'Healthy',
  }));
  next.drPlans = (next.drPlans ?? []).map((p) => ({
    ...p,
    activeSite: 'primary',
    status: 'Standby Ready',
  }));
  return recomputeInfrastructure(next, true);
}
