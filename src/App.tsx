import { useEffect, useState } from 'react';
import { createInitialInfrastructure } from './data/initialInfrastructure';
import {
  recomputeInfrastructure,
  recoverAllInfrastructure,
  stepSimulationTick,
} from './engine/simulationEngine';
import {
  DhcpScope,
  DnsRecord,
  FirewallRule,
  InfrastructureState,
  MaintenanceWindow,
  PasswordPolicy,
  RouteEntry,
  SecurityEvent,
  ServerControlAction,
  ServerNode,
  SiteId,
  VpnTunnel,
} from './types/infra';
import { NavSectionId, Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { NocDashboard } from './components/NocDashboard';
import { GeographicDeploymentView } from './components/GeographicDeploymentView';
import { InspectTarget, TopologyView } from './components/TopologyView';
import { InspectorDrawer } from './components/InspectorDrawer';
import { DataCenterView } from './components/DataCenterView';
import { NetworkEquipmentView } from './components/NetworkEquipmentView';
import { VpnWanView } from './components/VpnWanView';
import { DirectoryServicesView } from './components/DirectoryServicesView';
import { DnsDhcpView } from './components/DnsDhcpView';
import { WebHostingView } from './components/WebHostingView';
import { EndpointsView } from './components/EndpointsView';
import { FirewallSecurityView } from './components/FirewallSecurityView';
import { ItOtIntegrationView } from './components/ItOtIntegrationView';
import { DiagnosticsView } from './components/DiagnosticsView';
import { BackupDrView } from './components/BackupDrView';
import { CrisisDrillsView } from './components/CrisisDrillsView';
import { MaintenanceSchedulerView } from './components/MaintenanceSchedulerView';
import { SiteDetailsView } from './components/SiteDetailsView';

export default function App() {
  const [state, setState] = useState<InfrastructureState>(() =>
    recomputeInfrastructure(createInitialInfrastructure(), false)
  );
  const [activeSection, setActiveSection] = useState<NavSectionId>('noc');
  const [selectedSiteId, setSelectedSiteId] = useState<SiteId>('site-hq');
  const [inspectTarget, setInspectTarget] = useState<InspectTarget>(null);

  useEffect(() => {
    if (!state.simRunning) return;
    const intervalMs = Math.max(450, Math.round(2500 / state.simSpeed));
    const timer = window.setInterval(() => {
      setState((prev) => stepSimulationTick(prev));
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [state.simRunning, state.simSpeed]);

  const mutateState = (updater: (draft: InfrastructureState) => InfrastructureState) => {
    setState((prev) => recomputeInfrastructure(updater(structuredClone(prev)), false));
  };

  const handleToggleDevicePower = (deviceId: string) => {
    mutateState((draft) => {
      draft.networkDevices = draft.networkDevices.map((d) =>
        d.id === deviceId ? { ...d, powerOn: !d.powerOn } : d
      );
      return draft;
    });
  };

  const handleToggleDeviceCongestion = (deviceId: string) => {
    mutateState((draft) => {
      draft.networkDevices = draft.networkDevices.map((d) =>
        d.id === deviceId ? { ...d, congested: !d.congested } : d
      );
      return draft;
    });
  };

  const handleToggleSwitchPort = (deviceId: string, portNumber: number) => {
    mutateState((draft) => {
      draft.networkDevices = draft.networkDevices.map((d) =>
        d.id === deviceId
          ? {
              ...d,
              ports: d.ports.map((p) =>
                p.portNumber === portNumber ? { ...p, adminUp: !p.adminUp } : p
              ),
            }
          : d
      );
      return draft;
    });
  };

  const handleUpdatePortVlan = (deviceId: string, portNumber: number, vlanId: number) => {
    mutateState((draft) => {
      draft.networkDevices = draft.networkDevices.map((d) =>
        d.id === deviceId
          ? {
              ...d,
              ports: d.ports.map((p) =>
                p.portNumber === portNumber ? { ...p, vlanId } : p
              ),
            }
          : d
      );
      return draft;
    });
  };

  const handleAddRoute = (deviceId: string, route: Omit<RouteEntry, 'id'>) => {
    mutateState((draft) => {
      draft.networkDevices = draft.networkDevices.map((d) =>
        d.id === deviceId
          ? {
              ...d,
              routingTable: [
                ...(d.routingTable ?? []),
                { ...route, id: `rt-${Date.now()}` },
              ],
            }
          : d
      );
      return draft;
    });
  };

  const handleServerAction = (serverId: string, action: ServerControlAction) => {
    mutateState((draft) => {
      draft.servers = draft.servers.map((s) => {
        if (s.id !== serverId) return s;
        switch (action) {
          case 'start':
            return { ...s, powerState: 'running', hardwareFault: false, maintenanceMode: false };
          case 'stop':
          case 'shutdown':
            return { ...s, powerState: 'stopped' };
          case 'restart':
            return { ...s, powerState: 'running', uptimeSeconds: 5, overloaded: false };
          case 'maintenance':
            return { ...s, maintenanceMode: !s.maintenanceMode };
          case 'overload':
            return { ...s, powerState: 'running', overloaded: true };
          case 'recover':
            return { ...s, powerState: 'running', overloaded: false, hardwareFault: false, maintenanceMode: false };
          default:
            return s;
        }
      });
      return draft;
    });
  };

  const handleUpdateServerConfig = (
    serverId: string,
    patch: Partial<Pick<ServerNode, 'hostname' | 'ipAddress' | 'os' | 'vlanId'>>
  ) => {
    mutateState((draft) => {
      draft.servers = draft.servers.map((s) => (s.id === serverId ? { ...s, ...patch } : s));
      return draft;
    });
  };

  const handleToggleLinkAdmin = (linkId: string) => {
    mutateState((draft) => {
      draft.links = draft.links.map((l) =>
        l.id === linkId ? { ...l, adminUp: !l.adminUp } : l
      );
      return draft;
    });
  };

  const handleToggleLinkCongestion = (linkId: string) => {
    mutateState((draft) => {
      draft.links = draft.links.map((l) =>
        l.id === linkId ? { ...l, congested: !l.congested } : l
      );
      return draft;
    });
  };

  const handleToggleSiteInternet = (siteId: SiteId) => {
    mutateState((draft) => {
      draft.sites = draft.sites.map((s) =>
        s.id === siteId ? { ...s, internetUp: !s.internetUp } : s
      );
      return draft;
    });
  };

  const handleVpnAction = (
    vpnId: string,
    action: 'establish' | 'disconnect' | 'restart' | 'fail'
  ) => {
    mutateState((draft) => {
      draft.vpns = draft.vpns.map((v) => {
        if (v.id !== vpnId) return v;
        if (action === 'establish') return { ...v, adminEnabled: true, simulatedFailure: false };
        if (action === 'disconnect') return { ...v, adminEnabled: false };
        if (action === 'restart') return { ...v, adminEnabled: true, simulatedFailure: false, uptimeSeconds: 5 };
        return { ...v, adminEnabled: true, simulatedFailure: true };
      });
      return draft;
    });
  };

  const handleUpdateVpnParams = (
    vpnId: string,
    patch: Partial<Pick<VpnTunnel, 'encryption' | 'mtu' | 'bandwidthMbps'>>
  ) => {
    mutateState((draft) => {
      draft.vpns = draft.vpns.map((v) => (v.id === vpnId ? { ...v, ...patch } : v));
      return draft;
    });
  };

  const handleWebAction = (
    appId: string,
    action:
      | 'deploy'
      | 'restart_server'
      | 'toggle_downtime'
      | 'expire_ssl'
      | 'renew_ssl'
      | 'toggle_traffic'
      | 'toggle_db_fail'
  ) => {
    mutateState((draft) => {
      const targetApp = draft.webApps.find((w) => w.id === appId);
      if (!targetApp) return draft;

      if (action === 'restart_server') {
        draft.servers = draft.servers.map((s) =>
          s.id === targetApp.serverId ? { ...s, powerState: 'running', uptimeSeconds: 3 } : s
        );
      }

      draft.webApps = draft.webApps.map((w) => {
        if (w.id !== appId) return w;
        switch (action) {
          case 'deploy': {
            const parts = w.deployVersion.split('.').map(Number);
            parts[2] = (parts[2] ?? 0) + 1;
            return { ...w, deployVersion: parts.join('.'), adminStopped: false };
          }
          case 'toggle_downtime':
            return { ...w, adminStopped: !w.adminStopped };
          case 'expire_ssl':
            return { ...w, sslStatus: 'Expired', sslDaysRemaining: 0 };
          case 'renew_ssl':
            return { ...w, sslStatus: 'Valid', sslDaysRemaining: 365 };
          case 'toggle_traffic':
            return { ...w, highTrafficSpike: !w.highTrafficSpike };
          case 'toggle_db_fail':
            return { ...w, dbConnectionFailed: !w.dbConnectionFailed };
          default:
            return w;
        }
      });
      return draft;
    });
  };

  const handleEndpointAction = (
    epId: string,
    action: 'toggle_connect' | 'renew_dhcp' | 'restart' | 'toggle_failure'
  ) => {
    mutateState((draft) => {
      const dhcpOk =
        draft.services.dhcpOperational &&
        draft.servers.find((s) => s.id === 'srv-ad-01')?.serviceStatus === 'online';

      draft.endpoints = draft.endpoints.map((ep) => {
        if (ep.id !== epId) return ep;
        if (action === 'toggle_connect') return { ...ep, adminConnected: !ep.adminConnected };
        if (action === 'restart') return { ...ep, restarting: false, adminConnected: true, nicFailure: false };
        if (action === 'toggle_failure') return { ...ep, nicFailure: !ep.nicFailure };
        if (action === 'renew_dhcp') {
          if (!dhcpOk) return ep;
          return { ...ep, lastDhcpRenewal: draft.simClockIso.slice(11, 16) };
        }
        return ep;
      });
      return draft;
    });
  };

  const handleChangeEndpointVlan = (epId: string, vlanId: number) => {
    mutateState((draft) => {
      draft.endpoints = draft.endpoints.map((ep) =>
        ep.id === epId ? { ...ep, vlanId } : ep
      );
      return draft;
    });
  };

  const handleInjectFaultScenario = (faultId: string) => {
    mutateState((draft) => {
      switch (faultId) {
        case 'fail-core':
          draft.networkDevices = draft.networkDevices.map((d) =>
            d.id === 'dev-hq-core01' ? { ...d, powerOn: false } : d
          );
          break;
        case 'fail-vpn-dakar':
          draft.vpns = draft.vpns.map((v) =>
            v.id === 'vpn-s2s-dakar' ? { ...v, simulatedFailure: true } : v
          );
          break;
        case 'fail-vpn-minea':
          draft.vpns = draft.vpns.map((v) =>
            v.id === 'vpn-s2s-minea' ? { ...v, simulatedFailure: true } : v
          );
          break;
        case 'fail-dns':
          draft.services.dnsOperational = false;
          break;
        case 'fail-dhcp':
          draft.services.dhcpOperational = false;
          break;
        case 'fail-fw':
          draft.networkDevices = draft.networkDevices.map((d) =>
            d.id === 'dev-hq-fw01' ? { ...d, powerOn: false } : d
          );
          break;
        case 'overload-db':
          draft.servers = draft.servers.map((s) =>
            s.id === 'srv-db-01' ? { ...s, overloaded: true } : s
          );
          break;
        case 'congest-wan':
          draft.links = draft.links.map((l) =>
            l.id === 'wan-hq-plant' ? { ...l, congested: true } : l
          );
          break;
      }
      return draft;
    });
  };

  const handleTriggerSecurityEvent = (category: SecurityEvent['category']) => {
    mutateState((draft) => {
      const ts = draft.simClockIso.slice(11, 19);
      const eventMap: Record<SecurityEvent['category'], Omit<SecurityEvent, 'id' | 'timestamp'>> = {
        'Unauthorized Connection': {
          severity: 'high',
          category,
          sourceIp: '185.220.101.44',
          destinationIp: '172.16.20.11',
          zonePath: 'Internet -> Industrial OT Network',
          actionTaken: 'BLOCKED',
          message: 'Blocked unauthorized external scan targeting Crusher PLC Modbus TCP port 502.',
        },
        'Blocked Traffic': {
          severity: 'medium',
          category,
          sourceIp: '10.10.40.91',
          destinationIp: '10.10.10.21',
          zonePath: 'Guest Network -> Server Network',
          actionTaken: 'BLOCKED',
          message: 'Guest wireless client attempted lateral connection to DC-DB-ORACLE-01.',
        },
        'Failed Authentication': {
          severity: 'medium',
          category,
          sourceIp: '10.60.20.22',
          destinationIp: '10.10.10.10',
          zonePath: 'Corporate LAN -> Server Network',
          actionTaken: 'LOGED' === 'LOGED' ? 'LOGGED' : 'LOGGED',
          message: 'Simulated Kerberos brute-force threshold reached for remote account.',
        },
        'Expired Certificate': {
          severity: 'high',
          category,
          sourceIp: '10.10.10.25',
          destinationIp: '10.10.20.51',
          zonePath: 'Server Network -> Corporate LAN',
          actionTaken: 'ALERTED',
          message: 'Simulated TLS certificate expiration warning triggered for enterprise portal.',
        },
        'Abnormal Traffic': {
          severity: 'high',
          category,
          sourceIp: '192.168.100.10',
          destinationIp: '203.0.113.99',
          zonePath: 'DMZ -> Internet',
          actionTaken: 'ALERTED',
          message: 'Anomalous outbound HTTPS burst (2.4 Gbps) flagged by perimeter IPS.',
        },
        'Firewall Outage': {
          severity: 'critical',
          category,
          sourceIp: '10.10.1.1',
          destinationIp: '0.0.0.0',
          zonePath: 'DMZ -> Internet',
          actionTaken: 'ALERTED',
          message: 'Perimeter firewall heartbeat lost.',
        },
        'OT Policy Enforcement': {
          severity: 'low',
          category,
          sourceIp: '10.20.20.41',
          destinationIp: '172.16.20.12',
          zonePath: 'Corporate LAN -> Industrial OT Network',
          actionTaken: 'BLOCKED',
          message: 'Blocked direct non-jumpbox PLC programming session.',
        },
      };

      const item = eventMap[category];
      draft.securityEvents.unshift({
        id: `sec-${Date.now()}`,
        timestamp: ts,
        ...item,
      });
      return draft;
    });
  };

  const handleBackupAction = (
    jobId: string,
    action: 'sync' | 'ransomware' | 'restore' | 'toggle_immutable'
  ) => {
    mutateState((draft) => {
      draft.backupJobs = draft.backupJobs.map((job) => {
        if (job.id !== jobId) return job;
        if (action === 'sync') {
          return {
            ...job,
            currentRpoLagMin: 1,
            lastBackupTime: draft.simClockIso.slice(11, 16),
          };
        }
        if (action === 'ransomware') {
          return {
            ...job,
            compromised: true,
          };
        }
        if (action === 'restore') {
          return {
            ...job,
            compromised: false,
            currentRpoLagMin: 2,
            lastBackupTime: draft.simClockIso.slice(11, 16),
          };
        }
        return {
          ...job,
          immutableLock: !job.immutableLock,
        };
      });
      return draft;
    });
  };

  const handleDrFailover = (planId: string) => {
    mutateState((draft) => {
      draft.drPlans = draft.drPlans.map((plan) => {
        if (plan.id !== planId) return plan;
        const nextActive = plan.activeSite === 'primary' ? 'dr' : 'primary';
        return {
          ...plan,
          activeSite: nextActive,
          lastFailoverTime: draft.simClockIso.slice(11, 19),
        };
      });
      return draft;
    });
  };

  const handleStartDrill = (drillId: string) => {
    setState((prev) => {
      const clean = recoverAllInfrastructure(prev);
      const draft: InfrastructureState = structuredClone(clean);
      draft.activeDrillId = drillId;
      switch (drillId) {
        case 'drill-west-africa':
          draft.vpns = draft.vpns.map((v) =>
            v.id === 'vpn-s2s-dakar' ? { ...v, simulatedFailure: true } : v
          );
          draft.links = draft.links.map((l) =>
            l.id === 'wan-hq-abidjan' ? { ...l, congested: true } : l
          );
          break;
        case 'drill-ot-breach':
          draft.firewallRules = draft.firewallRules.map((r) =>
            r.id === 'fw-4' ? { ...r, action: 'ALLOW', enabled: true } : r
          );
          draft.servers = draft.servers.map((s) =>
            s.id === 'srv-db-01' ? { ...s, overloaded: true } : s
          );
          break;
        case 'drill-hq-dns':
          draft.services.dnsOperational = false;
          draft.networkDevices = draft.networkDevices.map((d) =>
            d.id === 'dev-hq-fw01' ? { ...d, powerOn: false } : d
          );
          draft.webApps = draft.webApps.map((w) =>
            w.id === 'web-cmms' ? { ...w, sslStatus: 'Expired', sslDaysRemaining: 0 } : w
          );
          break;
        case 'drill-ransomware-pra':
          draft.backupJobs = draft.backupJobs.map((b) =>
            b.id === 'bkp-erp-lagos' ? { ...b, compromised: true } : b
          );
          draft.servers = draft.servers.map((s) =>
            s.id === 'srv-app-01' ? { ...s, powerState: 'stopped' } : s
          );
          break;
      }
      return recomputeInfrastructure(draft, false);
    });
  };

  const handleCompleteDrill = (drillId: string) => {
    setState((prev) => ({
      ...prev,
      activeDrillId: null,
      completedDrillIds: prev.completedDrillIds.includes(drillId)
        ? prev.completedDrillIds
        : [...prev.completedDrillIds, drillId],
    }));
  };

  const handleAddMaintenanceWindow = (
    win: Omit<MaintenanceWindow, 'id' | 'status' | 'forceActive' | 'lastTriggeredClock'>
  ) => {
    mutateState((draft) => {
      draft.maintenanceWindows.unshift({
        ...win,
        id: `mw-${Date.now()}`,
        forceActive: false,
        status: 'Scheduled',
      });
      return draft;
    });
  };

  const handleToggleMaintenanceEnabled = (windowId: string) => {
    mutateState((draft) => {
      draft.maintenanceWindows = draft.maintenanceWindows.map((w) => {
        if (w.id !== windowId) return w;
        const nextEnabled = !w.enabled;
        return {
          ...w,
          enabled: nextEnabled,
          forceActive: nextEnabled ? w.forceActive : false,
        };
      });
      return draft;
    });
  };

  const handleToggleMaintenanceForceActive = (windowId: string) => {
    mutateState((draft) => {
      draft.maintenanceWindows = draft.maintenanceWindows.map((w) => {
        if (w.id !== windowId) return w;
        const nextForce = !w.forceActive;
        return {
          ...w,
          enabled: nextForce ? true : w.enabled,
          forceActive: nextForce,
        };
      });
      return draft;
    });
  };

  const handleDeleteMaintenanceWindow = (windowId: string) => {
    mutateState((draft) => {
      draft.maintenanceWindows = draft.maintenanceWindows.filter((w) => w.id !== windowId);
      return draft;
    });
  };

  const handleImportScenario = (imported: InfrastructureState) => {
    setState((prev) =>
      recomputeInfrastructure(
        {
          ...prev,
          ...imported,
          backupJobs: imported.backupJobs ?? prev.backupJobs,
          drPlans: imported.drPlans ?? prev.drPlans,
          siteSla: imported.siteSla ?? prev.siteSla,
          maintenanceWindows: imported.maintenanceWindows ?? prev.maintenanceWindows,
          activeDrillId: imported.activeDrillId ?? null,
          completedDrillIds: imported.completedDrillIds ?? [],
        },
        false
      )
    );
  };

  const openAlerts = state.alerts.filter((a) => !a.resolved);
  const criticalCount = openAlerts.filter((a) => a.severity === 'critical').length;
  const otExposed = state.otEquipment.some((o) => o.internetExposed);
  const activeMaintCount = state.maintenanceWindows.filter((w) => w.status === 'Active').length;

  return (
    <div className="h-screen w-screen overflow-hidden flex bg-[#0B1120] text-slate-100">
      <Sidebar
        activeSection={activeSection}
        onSelect={setActiveSection}
        openAlertCount={openAlerts.length}
        criticalCount={criticalCount}
        otExposed={otExposed}
        activeMaintCount={activeMaintCount}
      />

      <div className="flex-1 min-w-0 flex flex-col h-full overflow-hidden">
        <TopBar
          activeSection={activeSection}
          simRunning={state.simRunning}
          simSpeed={state.simSpeed}
          simClockIso={state.simClockIso}
          onToggleRun={() =>
            setState((prev) => ({ ...prev, simRunning: !prev.simRunning }))
          }
          onStepTick={() => setState((prev) => stepSimulationTick(prev))}
          onChangeSpeed={(speed) => setState((prev) => ({ ...prev, simSpeed: speed }))}
          onInjectFault={handleInjectFaultScenario}
          onRecoverAll={() => setState((prev) => recoverAllInfrastructure(prev))}
        />

        <main className="flex-1 overflow-y-auto">
          {activeSection === 'noc' && (
            <NocDashboard
              state={state}
              onAcknowledgeAlert={(id) =>
                setState((prev) => ({
                  ...prev,
                  alerts: prev.alerts.map((a) =>
                    a.id === id ? { ...a, acknowledged: true } : a
                  ),
                }))
              }
              onResolveAlert={(id) =>
                setState((prev) => ({
                  ...prev,
                  alerts: prev.alerts.map((a) =>
                    a.id === id ? { ...a, resolved: true } : a
                  ),
                }))
              }
              onSelectSite={(siteId) => {
                setSelectedSiteId(siteId);
                setActiveSection('topology');
              }}
              onNavigate={(tab) => setActiveSection(tab)}
            />
          )}

          {activeSection === 'geographic' && (
            <GeographicDeploymentView
              state={state}
              onToggleLinkAdmin={handleToggleLinkAdmin}
              onToggleLinkCongestion={handleToggleLinkCongestion}
              onToggleSiteInternet={handleToggleSiteInternet}
              onOpenSiteTopology={(siteId) => {
                setSelectedSiteId(siteId);
                setActiveSection('topology');
              }}
              onOpenSiteDetails={(siteId) => {
                setSelectedSiteId(siteId);
                setActiveSection('site-details');
              }}
            />
          )}

          {activeSection === 'site-details' && (
            <SiteDetailsView
              state={state}
              selectedSiteId={selectedSiteId}
              onSelectSiteId={setSelectedSiteId}
              onServerAction={handleServerAction}
              onToggleDevicePower={handleToggleDevicePower}
              onToggleDeviceCongestion={handleToggleDeviceCongestion}
              onToggleSwitchPort={handleToggleSwitchPort}
              onToggleLinkAdmin={handleToggleLinkAdmin}
              onToggleLinkCongestion={handleToggleLinkCongestion}
              onToggleSiteInternet={handleToggleSiteInternet}
              onVpnAction={handleVpnAction}
              onEndpointAction={handleEndpointAction}
              onAcknowledgeAlert={(id) =>
                setState((prev) => ({
                  ...prev,
                  alerts: prev.alerts.map((a) =>
                    a.id === id ? { ...a, acknowledged: true } : a
                  ),
                }))
              }
              onResolveAlert={(id) =>
                setState((prev) => ({
                  ...prev,
                  alerts: prev.alerts.map((a) =>
                    a.id === id ? { ...a, resolved: true } : a
                  ),
                }))
              }
              onOpenSiteTopology={(siteId) => {
                setSelectedSiteId(siteId);
                setActiveSection('topology');
              }}
            />
          )}

          {activeSection === 'topology' && (
            <TopologyView
              state={state}
              selectedSiteId={selectedSiteId}
              onSelectSiteId={setSelectedSiteId}
              onInspect={(target) => setInspectTarget(target)}
            />
          )}

          {activeSection === 'diagnostics' && <DiagnosticsView state={state} />}

          {activeSection === 'drills' && (
            <CrisisDrillsView
              state={state}
              onStartDrill={handleStartDrill}
              onCompleteDrill={handleCompleteDrill}
              onImportScenario={handleImportScenario}
              onNavigate={(tab) => setActiveSection(tab)}
            />
          )}

          {activeSection === 'backup-dr' && (
            <BackupDrView
              state={state}
              onBackupAction={handleBackupAction}
              onDrFailover={handleDrFailover}
            />
          )}

          {activeSection === 'maintenance' && (
            <MaintenanceSchedulerView
              state={state}
              onAddWindow={handleAddMaintenanceWindow}
              onToggleWindowEnabled={handleToggleMaintenanceEnabled}
              onToggleWindowForceActive={handleToggleMaintenanceForceActive}
              onDeleteWindow={handleDeleteMaintenanceWindow}
            />
          )}

          {activeSection === 'datacenter' && (
            <DataCenterView
              state={state}
              onServerAction={handleServerAction}
              onUpdateServerConfig={handleUpdateServerConfig}
            />
          )}

          {activeSection === 'network' && (
            <NetworkEquipmentView
              state={state}
              onToggleDevicePower={handleToggleDevicePower}
              onToggleDeviceCongestion={handleToggleDeviceCongestion}
              onToggleSwitchPort={handleToggleSwitchPort}
              onUpdatePortVlan={handleUpdatePortVlan}
              onAddRoute={handleAddRoute}
            />
          )}

          {activeSection === 'vpn' && (
            <VpnWanView
              state={state}
              onVpnAction={handleVpnAction}
              onUpdateVpnParams={handleUpdateVpnParams}
              onToggleSiteInternet={handleToggleSiteInternet}
            />
          )}

          {activeSection === 'directory' && (
            <DirectoryServicesView
              state={state}
              onToggleAdService={() =>
                mutateState((draft) => {
                  draft.services.adDomainOperational = !draft.services.adDomainOperational;
                  return draft;
                })
              }
              onToggleUserLock={(userId) =>
                mutateState((draft) => {
                  draft.adUsers = draft.adUsers.map((u) =>
                    u.id === userId ? { ...u, lockedOut: !u.lockedOut } : u
                  );
                  return draft;
                })
              }
              onToggleUserEnabled={(userId) =>
                mutateState((draft) => {
                  draft.adUsers = draft.adUsers.map((u) =>
                    u.id === userId ? { ...u, enabled: !u.enabled } : u
                  );
                  return draft;
                })
              }
              onUpdatePasswordPolicy={(policy: PasswordPolicy) =>
                mutateState((draft) => {
                  draft.passwordPolicy = policy;
                  return draft;
                })
              }
              onLogAuthFailureEvent={(username, reason) =>
                mutateState((draft) => {
                  draft.securityEvents.unshift({
                    id: `sec-auth-${Date.now()}`,
                    timestamp: draft.simClockIso.slice(11, 19),
                    severity: 'medium',
                    category: 'Failed Authentication',
                    sourceIp: '10.10.20.51',
                    destinationIp: '10.10.10.10',
                    zonePath: 'Corporate LAN -> Server Network',
                    actionTaken: 'BLOCKED',
                    message: `User ${username}: ${reason}`,
                  });
                  return draft;
                })
              }
            />
          )}

          {activeSection === 'dns-dhcp' && (
            <DnsDhcpView
              state={state}
              onToggleDnsService={() =>
                mutateState((draft) => {
                  draft.services.dnsOperational = !draft.services.dnsOperational;
                  return draft;
                })
              }
              onToggleDhcpService={() =>
                mutateState((draft) => {
                  draft.services.dhcpOperational = !draft.services.dhcpOperational;
                  return draft;
                })
              }
              onAddDnsRecord={(rec: Omit<DnsRecord, 'id'>) =>
                mutateState((draft) => {
                  draft.dnsRecords.push({ ...rec, id: `dns-${Date.now()}` });
                  return draft;
                })
              }
              onDeleteDnsRecord={(id) =>
                mutateState((draft) => {
                  draft.dnsRecords = draft.dnsRecords.filter((r) => r.id !== id);
                  return draft;
                })
              }
              onUpdateDhcpScope={(id, patch: Partial<DhcpScope>) =>
                mutateState((draft) => {
                  draft.dhcpScopes = draft.dhcpScopes.map((s) =>
                    s.id === id ? { ...s, ...patch } : s
                  );
                  return draft;
                })
              }
              onReleaseLease={(leaseId) =>
                mutateState((draft) => {
                  draft.dhcpLeases = draft.dhcpLeases.filter((l) => l.id !== leaseId);
                  return draft;
                })
              }
            />
          )}

          {activeSection === 'web' && (
            <WebHostingView state={state} onWebAction={handleWebAction} />
          )}

          {activeSection === 'endpoints' && (
            <EndpointsView
              state={state}
              onEndpointAction={handleEndpointAction}
              onChangeEndpointVlan={handleChangeEndpointVlan}
            />
          )}

          {activeSection === 'firewall' && (
            <FirewallSecurityView
              state={state}
              onToggleFirewallRule={(ruleId) =>
                mutateState((draft) => {
                  draft.firewallRules = draft.firewallRules.map((r) =>
                    r.id === ruleId ? { ...r, enabled: !r.enabled } : r
                  );
                  return draft;
                })
              }
              onFlipFirewallRuleAction={(ruleId) =>
                mutateState((draft) => {
                  draft.firewallRules = draft.firewallRules.map((r) =>
                    r.id === ruleId
                      ? { ...r, action: r.action === 'ALLOW' ? 'DENY' : 'ALLOW' }
                      : r
                  );
                  return draft;
                })
              }
              onAddFirewallRule={(rule: Omit<FirewallRule, 'id' | 'hitCount'>) =>
                mutateState((draft) => {
                  draft.firewallRules.push({
                    ...rule,
                    id: `fw-${Date.now()}`,
                    hitCount: 0,
                  });
                  return draft;
                })
              }
              onToggleNatRule={(natId) =>
                mutateState((draft) => {
                  draft.natRules = draft.natRules.map((n) =>
                    n.id === natId ? { ...n, enabled: !n.enabled } : n
                  );
                  return draft;
                })
              }
              onTriggerSecurityEvent={handleTriggerSecurityEvent}
              onToggleFirewallOutage={(fwId) => handleToggleDevicePower(fwId)}
            />
          )}

          {activeSection === 'it-ot' && (
            <ItOtIntegrationView
              state={state}
              onEnforceOtIsolation={() =>
                mutateState((draft) => {
                  draft.firewallRules = draft.firewallRules.map((r) =>
                    r.id === 'fw-4' ? { ...r, action: 'DENY', enabled: true } : r
                  );
                  return draft;
                })
              }
              onInspectDevice={(deviceId) =>
                setInspectTarget({ kind: 'device', id: deviceId })
              }
            />
          )}
        </main>
      </div>

      <InspectorDrawer
        target={inspectTarget}
        state={state}
        onClose={() => setInspectTarget(null)}
        onToggleDevicePower={handleToggleDevicePower}
        onToggleDeviceCongestion={handleToggleDeviceCongestion}
        onToggleSwitchPort={handleToggleSwitchPort}
        onServerAction={handleServerAction}
        onToggleLinkAdmin={handleToggleLinkAdmin}
        onToggleLinkCongestion={handleToggleLinkCongestion}
        onToggleSiteInternet={handleToggleSiteInternet}
        onToggleEndpointConnect={(epId) => handleEndpointAction(epId, 'toggle_connect')}
        onDrillIntoSite={(siteId) => {
          setSelectedSiteId(siteId);
          setActiveSection('topology');
        }}
      />
    </div>
  );
}
