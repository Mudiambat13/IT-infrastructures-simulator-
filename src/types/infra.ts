export type SiteId =
  | 'site-hq'
  | 'site-plant'
  | 'site-mine-a'
  | 'site-mine-b'
  | 'site-admin'
  | 'site-remote'
  | 'site-dakar'
  | 'site-abidjan'
  | 'site-lagos'
  | 'site-accra';

export type OperationalState =
  | 'online'
  | 'degraded'
  | 'maintenance'
  | 'offline'
  | 'unreachable';

export type ServerRole =
  | 'Physical Server'
  | 'Virtual Machine'
  | 'Hypervisor'
  | 'Storage Server'
  | 'NAS System'
  | 'SAN System'
  | 'Backup Server'
  | 'Database Server'
  | 'Application Server'
  | 'Web Server'
  | 'Mail Server'
  | 'Monitoring Server';

export type ServerOS =
  | 'Windows Server 2022'
  | 'Ubuntu Server 24.04 LTS'
  | 'Debian 12'
  | 'Red Hat Enterprise Linux 9';

export type ServerControlAction =
  | 'start'
  | 'stop'
  | 'restart'
  | 'shutdown'
  | 'maintenance'
  | 'overload'
  | 'recover';

export interface ServerNode {
  id: string;
  hostname: string;
  siteId: SiteId;
  rackId: string;
  rackUnit: string;
  role: ServerRole;
  os: ServerOS;
  ipAddress: string;
  subnetMask: string;
  gateway: string;
  vlanId: number;
  connectedSwitchId: string;
  connectedPort: number;
  hypervisorId?: string;
  cpuUtilization: number;
  ramUtilization: number;
  ramTotalGb: number;
  storageUtilization: number;
  storageTotalTb: number;
  networkThroughputMbps: number;
  temperatureC: number;
  uptimeSeconds: number;
  powerState: 'running' | 'stopped' | 'restarting';
  maintenanceMode: boolean;
  scheduledMaintenance?: boolean;
  monitoringSuppressed?: boolean;
  overloaded: boolean;
  hardwareFault: boolean;
  serviceStatus: OperationalState;
  services: string[];
  reachableFromHq: boolean;
}

export type NetworkDeviceType =
  | 'Core Switch'
  | 'Distribution Switch'
  | 'Access Switch'
  | 'Layer 2 Switch'
  | 'Layer 3 Switch'
  | 'Router'
  | 'Firewall'
  | 'Wireless Access Point';

export interface SwitchPort {
  portNumber: number;
  label: string;
  adminUp: boolean;
  linkUp: boolean;
  speedGbps: number;
  duplex: 'Full' | 'Half';
  mode: 'access' | 'trunk';
  vlanId: number;
  allowedVlans?: number[];
  connectedDeviceName?: string;
  connectedDeviceId?: string;
  macLearned?: string;
  stpState: 'Forwarding' | 'Blocking' | 'Disabled';
  lacpGroup?: string;
  rxMbps: number;
  txMbps: number;
  errors: number;
  poeWatts?: number;
}

export interface RouteEntry {
  id: string;
  destination: string;
  nextHop: string;
  interfaceName: string;
  protocol: 'OSPF' | 'Static' | 'Connected' | 'BGP';
  metric: number;
  active: boolean;
}

export interface NetworkDevice {
  id: string;
  name: string;
  type: NetworkDeviceType;
  siteId: SiteId;
  rackId: string;
  zone: SecurityZone | ItOtZone;
  managementIp: string;
  macAddress: string;
  model: string;
  firmware: string;
  cpuUsage: number;
  memoryUsage: number;
  uptimeSeconds: number;
  powerOn: boolean;
  congested: boolean;
  status: OperationalState;
  reachableFromHq: boolean;
  protocols: ('VLAN' | 'OSPF' | 'STP' | 'LACP' | 'SNMP' | 'NTP' | 'NAT' | 'DHCP-Relay')[];
  ports: SwitchPort[];
  routingTable?: RouteEntry[];
  connectedClients?: number;
  ssid?: string;
  mapX: number;
  mapY: number;
}

export interface NetworkRack {
  id: string;
  name: string;
  siteId: SiteId;
  room: string;
  totalUnits: number;
  powerDrawKw: number;
  ambientTempC: number;
}

export interface VlanDefinition {
  id: number;
  name: string;
  subnet: string;
  gateway: string;
  siteId: SiteId;
  zone: string;
  description: string;
}

export type LinkMediaType = 'Fiber Optic' | 'Ethernet' | 'WAN MPLS' | 'Satellite Backup' | 'IPsec Overlay';

export interface NetworkLink {
  id: string;
  name: string;
  sourceId: string;
  targetId: string;
  sourceSiteId: SiteId;
  targetSiteId: SiteId;
  mediaType: LinkMediaType;
  bandwidthMbps: number;
  utilizationPct: number;
  latencyMs: number;
  packetLossPct: number;
  lacpBundled?: boolean;
  adminUp: boolean;
  congested: boolean;
  status: 'up' | 'degraded' | 'down';
  isWan?: boolean;
}

export interface EnterpriseSite {
  id: SiteId;
  name: string;
  shortName: string;
  region: string;
  subnetCidr: string;
  publicWanIp: string;
  ispProvider: string;
  internetUp: boolean;
  wanStatus: OperationalState;
  latitudeLabel: string;
  mapX: number;
  mapY: number;
  description: string;
}

export type VpnType = 'Site-to-Site IPsec VPN' | 'Remote Access VPN' | 'SSL VPN' | 'Corporate VPN';

export interface VpnTunnel {
  id: string;
  name: string;
  type: VpnType;
  sourceSiteId: SiteId;
  targetSiteId: SiteId | 'remote-users';
  localEndpoint: string;
  remoteEndpoint: string;
  localPublicIp: string;
  remotePublicIp: string;
  encryption: 'AES-256-GCM / SHA-384' | 'ChaCha20-Poly1305' | 'AES-128-CBC / SHA-256';
  ikeVersion: 'IKEv2' | 'TLS 1.3';
  mtu: number;
  bandwidthMbps: number;
  throughputMbps: number;
  latencyMs: number;
  packetLossPct: number;
  uptimeSeconds: number;
  adminEnabled: boolean;
  simulatedFailure: boolean;
  status: 'established' | 'disconnected' | 'degraded' | 'failed';
}

export type OuName =
  | 'Administration'
  | 'Finance'
  | 'Human Resources'
  | 'IT Department'
  | 'Production'
  | 'Maintenance'
  | 'Control Room';

export interface AdUser {
  id: string;
  username: string;
  displayName: string;
  title: string;
  ou: OuName;
  groups: string[];
  siteId: SiteId;
  enabled: boolean;
  lockedOut: boolean;
  mfaEnabled: boolean;
  lastLogon: string;
  accessLevel: 'Domain Admin' | 'Network Ops' | 'OT Engineer' | 'Standard User' | 'Read-Only';
}

export interface AdGroup {
  id: string;
  name: string;
  ou: OuName;
  scope: 'Global' | 'Domain Local' | 'Universal';
  permissions: string[];
  memberCount: number;
}

export interface AdComputer {
  id: string;
  name: string;
  ou: OuName;
  os: string;
  siteId: SiteId;
  lastCheckIn: string;
  trusted: boolean;
}

export interface PasswordPolicy {
  minLength: number;
  maxAgeDays: number;
  complexityRequired: boolean;
  lockoutThreshold: number;
  lockoutDurationMin: number;
  historyCount: number;
}

export type DnsRecordType = 'A' | 'AAAA' | 'CNAME' | 'MX';

export interface DnsRecord {
  id: string;
  zone: string;
  name: string;
  type: DnsRecordType;
  value: string;
  ttl: number;
  priority?: number;
}

export interface DhcpScope {
  id: string;
  name: string;
  siteId: SiteId;
  subnet: string;
  mask: string;
  rangeStart: string;
  rangeEnd: string;
  gateway: string;
  dnsServer: string;
  leaseDurationHours: number;
  activeLeases: number;
  totalAddresses: number;
  enabled: boolean;
}

export interface DhcpLease {
  id: string;
  ipAddress: string;
  macAddress: string;
  hostname: string;
  scopeId: string;
  siteId: SiteId;
  expiresInMin: number;
  state: 'Active' | 'Reserved' | 'Expired';
}

export type WebServerEngine = 'Nginx' | 'Apache' | 'IIS';

export interface WebApplication {
  id: string;
  name: string;
  domain: string;
  engine: WebServerEngine;
  serverId: string;
  dbServerId?: string;
  ipAddress: string;
  httpsEnabled: boolean;
  sslStatus: 'Valid' | 'Expiring Soon' | 'Expired';
  sslDaysRemaining: number;
  responseTimeMs: number;
  requestRateRps: number;
  availabilityPct: number;
  httpErrorRatePct: number;
  adminStopped: boolean;
  highTrafficSpike: boolean;
  dbConnectionFailed: boolean;
  deployVersion: string;
  status: OperationalState;
}

export type EndpointType =
  | 'Desktop Computer'
  | 'Laptop Computer'
  | 'Engineering Workstation'
  | 'SCADA Operator Station'
  | 'Administrative Computer'
  | 'Industrial HMI'
  | 'Network Printer'
  | 'IP Phone';

export interface EndpointDevice {
  id: string;
  hostname: string;
  type: EndpointType;
  os: string;
  siteId: SiteId;
  ipAddress: string;
  macAddress: string;
  vlanId: number;
  connectedSwitchId: string;
  portNumber: number;
  dhcpEnabled: boolean;
  adminConnected: boolean;
  nicFailure: boolean;
  restarting: boolean;
  networkActivityKbps: number;
  connectionStatus: OperationalState;
  lastDhcpRenewal: string;
}

export type SecurityZone =
  | 'Internet'
  | 'DMZ'
  | 'Corporate LAN'
  | 'Server Network'
  | 'Industrial OT Network'
  | 'Guest Network';

export type ItOtZone =
  | 'Corporate IT'
  | 'Data Center'
  | 'Industrial DMZ'
  | 'SCADA Network'
  | 'PLC Network'
  | 'HMI Network'
  | 'Engineering Workstation Network';

export interface FirewallRule {
  id: string;
  priority: number;
  name: string;
  sourceZone: SecurityZone;
  destinationZone: SecurityZone;
  protocol: 'TCP' | 'UDP' | 'ICMP' | 'ANY';
  port: string;
  action: 'ALLOW' | 'DENY';
  enabled: boolean;
  hitCount: number;
  otRestricted?: boolean;
}

export interface NatRule {
  id: string;
  name: string;
  type: 'SNAT' | 'DNAT' | 'PAT';
  originalIp: string;
  translatedIp: string;
  interfaceName: string;
  port?: string;
  enabled: boolean;
}

export interface SecurityEvent {
  id: string;
  timestamp: string;
  severity: 'critical' | 'high' | 'medium' | 'low';
  category:
    | 'Unauthorized Connection'
    | 'Blocked Traffic'
    | 'Failed Authentication'
    | 'Expired Certificate'
    | 'Abnormal Traffic'
    | 'Firewall Outage'
    | 'OT Policy Enforcement';
  sourceIp: string;
  destinationIp: string;
  zonePath: string;
  actionTaken: 'BLOCKED' | 'LOGGED' | 'ALERTED';
  message: string;
}

export interface OtEquipment {
  id: string;
  name: string;
  role: 'SCADA Server' | 'PLC Controller' | 'Industrial HMI' | 'Historian Server' | 'Engineering Workstation';
  zone: ItOtZone;
  siteId: SiteId;
  ipAddress: string;
  protocol: 'Modbus TCP' | 'OPC UA' | 'PROFINET' | 'EtherNet/IP';
  processArea: string;
  telemetryLabel: string;
  telemetryValue: string;
  internetExposed: boolean;
  connectedSwitchId: string;
  status: OperationalState;
  dataFlowTarget: string;
}

export interface NocAlert {
  id: string;
  timestamp: string;
  severity: 'critical' | 'warning' | 'info';
  sourceId: string;
  sourceName: string;
  siteId: SiteId;
  category: 'Hardware' | 'Network' | 'WAN/VPN' | 'Service' | 'Security' | 'OT Integration';
  message: string;
  acknowledged: boolean;
  resolved: boolean;
}

export interface TelemetryPoint {
  time: string;
  bandwidthGbps: number;
  latencyMs: number;
  packetLossPct: number;
  avgCpuPct: number;
  avgRamPct: number;
  networkAvailabilityPct: number;
  serverAvailabilityPct: number;
}

export interface GlobalServicesState {
  dnsOperational: boolean;
  dhcpOperational: boolean;
  adDomainOperational: boolean;
  ntpSynced: boolean;
  snmpPollingActive: boolean;
}

export interface BackupJob {
  id: string;
  name: string;
  workload: string;
  sourceServerId: string;
  targetServerId: string;
  sourceSiteId: SiteId;
  targetSiteId: SiteId;
  rpoTargetMin: number;
  currentRpoLagMin: number;
  rtoTargetMin: number;
  snapshotSizeTb: number;
  lastBackupTime: string;
  encryption: 'AES-256-XTS' | 'AES-256-GCM';
  immutableLock: boolean;
  compromised: boolean;
  status: 'Healthy' | 'Lagging' | 'Failed' | 'Compromised';
}

export interface DrFailoverPlan {
  id: string;
  workloadName: string;
  webAppId: string;
  primarySiteId: SiteId;
  drSiteId: SiteId;
  primaryServerId: string;
  drServerId: string;
  activeSite: 'primary' | 'dr';
  rtoMin: number;
  lastFailoverTime?: string;
  status: 'Standby Ready' | 'Failed Over' | 'Degraded';
}

export interface SiteSlaMetric {
  siteId: SiteId;
  uptimeTicks: number;
  totalTicks: number;
  availabilityPct: number;
  lastOutageTime?: string;
}

export interface MaintenanceWindow {
  id: string;
  name: string;
  taskType: 'Server Patching' | 'Backup Job';
  startTimeUtc: string;
  durationMin: number;
  recurrence: 'Daily' | 'Weekly' | 'One-Time';
  targetServerIds: string[];
  targetBackupJobIds: string[];
  suppressMonitoring: boolean;
  enabled: boolean;
  forceActive: boolean;
  status: 'Scheduled' | 'Active' | 'Completed' | 'Disabled';
  lastTriggeredClock?: string;
}

export interface InfrastructureState {
  simRunning: boolean;
  simSpeed: 0.5 | 1 | 2 | 5;
  tickCount: number;
  simClockIso: string;
  sites: EnterpriseSite[];
  racks: NetworkRack[];
  vlans: VlanDefinition[];
  networkDevices: NetworkDevice[];
  links: NetworkLink[];
  servers: ServerNode[];
  vpns: VpnTunnel[];
  adUsers: AdUser[];
  adGroups: AdGroup[];
  adComputers: AdComputer[];
  passwordPolicy: PasswordPolicy;
  dnsRecords: DnsRecord[];
  dhcpScopes: DhcpScope[];
  dhcpLeases: DhcpLease[];
  webApps: WebApplication[];
  endpoints: EndpointDevice[];
  firewallRules: FirewallRule[];
  natRules: NatRule[];
  securityEvents: SecurityEvent[];
  otEquipment: OtEquipment[];
  alerts: NocAlert[];
  telemetryHistory: TelemetryPoint[];
  services: GlobalServicesState;
  backupJobs: BackupJob[];
  drPlans: DrFailoverPlan[];
  maintenanceWindows: MaintenanceWindow[];
  siteSla: Record<SiteId, SiteSlaMetric>;
  activeDrillId: string | null;
  completedDrillIds: string[];
}
