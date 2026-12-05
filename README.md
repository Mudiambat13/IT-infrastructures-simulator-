# Mon IT Infrastructures — Simulateur d'Infrastructure IT & OT Multi-Sites

**Mon IT Infrastructures** est une plateforme interactive de simulation d'infrastructure IT d'entreprise et de réseaux industriels OT (Modèle Purdue) déployée sur **10 entités géographiques en Afrique** autour du domaine `company.local`.

Contrairement à un simple tableau de bord statique, la plateforme exécute un **moteur temps réel de propagation d'incidents (BFS)** et un **moteur de diagnostic de chemin (Dijkstra)** : chaque coupure de lien WAN, panne de switch, saturation serveur, erreur DNS/DHCP ou règle pare-feu impacte réellement les couches supérieures.

---

## Architecture Globale en 6 Couches

![Architecture globale de Mon IT Infrastructures](./docs/diagrams/01-architecture-globale.svg)

| Couche | Périmètre fonctionnel | Modules principaux |
| :--- | :--- | :--- |
| **Couche 1** | Backbone WAN Pan-Africain & Tunnels VPN (10 Entités) | `GeographicDeploymentView.tsx`, `VpnWanView.tsx` |
| **Couche 2** | Commutation L2/L3, Routage OSPF, Wi-Fi & Endpoints | `TopologyView.tsx`, `NetworkEquipmentView.tsx`, `EndpointsView.tsx` |
| **Couche 3** | Data Center, Stockage SAN/NAS & Reprise d'Activité (PRA) | `DataCenterView.tsx`, `BackupDrView.tsx` |
| **Couche 4** | Services d'Entreprise (AD, DNS, DHCP) & Applications Web | `DirectoryServicesView.tsx`, `DnsDhcpView.tsx`, `WebHostingView.tsx` |
| **Couche 5** | Sécurité Pare-Feu (6 Zones) & Segmentation IT/OT Purdue | `FirewallSecurityView.tsx`, `ItOtIntegrationView.tsx` |
| **Couche 6** | Supervision NOC, Diagnostics CLI, Crisis Drills & Export SLA | `NocDashboard.tsx`, `DiagnosticsView.tsx`, `CrisisDrillsView.tsx` |

---

## Couche 1 · Réseau WAN Pan-Africain & Tunnels VPN (10 Entités)

![Couche 1 : Réseau WAN Pan-Africain et VPN](./docs/diagrams/02-couche-geographique-wan.svg)

La plateforme interconnecte **10 entités africaines** via une dorsale WAN hybride (MPLS, Fibre Optique, IPsec IKEv2, SSL VPN et secours Satellite VSAT) avec inspection de carte interactive et **traçage de chemin inter-sites** :

1. **Johannesburg (`JNB` — `10.10.0.0/16`)** : Siège Régional & Data Center Tier-3.
2. **Lubumbashi (`LBB` — `10.20.0.0/16` + OT `172.16.0.0/16`)** : Complexe Industriel & Fonderie.
3. **Kolwezi (`KWZ` — `10.30.0.0/16`)** : Site Minier Nord.
4. **Zouérat (`OUZ` — `10.40.0.0/16`)** : Site Minier Ouest (Fibre + VSAT).
5. **Casablanca (`CMN` — `10.50.0.0/16`)** : Bureau Administratif & Finances.
6. **Nairobi (`NBO` — `10.60.0.0/16`)** : Centre d'Opérations Afrique de l'Est.
7. **Dakar (`DKR` — `10.70.0.0/16`)** : Pôle Logistique Port Atlantique.
8. **Abidjan (`ABJ` — `10.80.0.0/16`)** : Direction Afrique de l'Ouest (UEMOA).
9. **Lagos (`LOS` — `10.90.0.0/16`)** : Hub Cloud, Réplication & PRA.
10. **Accra (`ACC` — `10.100.0.0/16`)** : Site Raffinerie & Maintenance CMMS.

- Cliquer sur un site dans **Geographic Deployment** affiche son résumé agrégé (**Total Servers**, **Active Alerts**, **VLAN Count**, équipements réseau et endpoints).
- Le bouton **Trace WAN Path** met en surbrillance le chemin actif entre deux entités et calcule la latence RTT cumulée.

---

## Couche 2 · Infrastructure Réseau L2/L3, Routage & Endpoints

![Couche 2 : Commutation L2/L3 et Routage](./docs/diagrams/03-couche-reseau-l2-l3.svg)

- **Équipements simulés** : Pare-feu périmètre, Routeurs WAN, Core Switches, L3 Aggregation Switches, Distribution Switches, Access Switches, Layer 2 Switches industriels et Points d'Accès Wi-Fi (WAP).
- **Protocoles et mécanismes** : VLANs (`10`, `20`, `30`, `40`, `50`, `100`, `200`, `210`, `220`), OSPF, Static Routing, STP, LACP (`Po1`–`Po3`), SNMP, NTP, NAT et DHCP-Relay.
- **Inspection par port** : activation/désactivation administrative (`adminUp`/`shut`), réaffectation VLAN, statistiques Rx/Tx, PoE et apprentissage MAC.
- **17 Endpoints** : PC fixes, laptops, stations d'ingénierie, postes opérateurs SCADA, IHM industrielles, imprimantes réseau et téléphones IP.

---

## Couche 3 · Data Center, Stockage SAN/NAS & Plan de Reprise d'Activité (PRA)

![Couche 3 : Data Center, Stockage SAN/NAS et PRA](./docs/diagrams/04-couche-datacenter-pra.svg)

- **19 Serveurs** : Serveurs physiques, Hyperviseur ESXi (`DC-HV-ESXI-01`) hébergeant des machines virtuelles dépendantes, Stockage SAN Pure / Ceph / NAS, Base Oracle, Serveurs Web (Nginx, Apache, IIS), Messagerie, Monitoring et Serveurs de Sauvegarde Veeam.
- **Contrôles de cycle de vie** : `Start`, `Stop`, `Restart`, `Shutdown`, `Maintenance Mode`, `Overload` (avec hausse CPU/RAM/Température °C).
- **Module Backup & DR (PRA)** :
  - 5 jobs de réplication inter-sites avec calcul dynamique du **RPO Lag** par rapport à la cible et verrouillage immuable **WORM** (`AES-256-XTS` / `GCM`).
  - Simulation d'attaque **Ransomware** et restauration depuis snapshot sain.
  - Orchestration **DR Failover / Failback** des charges critiques (ERP, CMMS, Portail) entre Johannesburg et les sites de secours **Lagos**, **Accra** et **Dakar**.

---

## Couche 4 · Services d'Entreprise & Hébergement Web

![Couche 4 : Services d'Entreprise et Hébergement Web](./docs/diagrams/05-couche-services-applicatifs.svg)

- **Active Directory (`company.local`)** : Contrôleur de domaine `DC-AD-PRIMARY-01`, 7 Unités Organisationnelles (`Administration`, `Finance`, `Human Resources`, `IT Department`, `Production`, `Maintenance`, `Control Room`), utilisateurs, groupes, ordinateurs joints, politique de mot de passe et test d'authentification Kerberos.
- **DNS & DHCP** : Zones DNS (`company.local`, `ot.company.local`, `aurelia-industrial.com`) avec enregistrements `A`, `AAAA`, `CNAME`, `MX`, et 9 étendues DHCP multi-sites avec gestion de baux et injection de pannes.
- **Hébergement Web (7 Applications)** : Site Corporate, Portail Interne, SIRH, ERP Pan-Africain, Maintenance CMMS, GED et Portail SCADA Industriel avec déploiement versionné, expiration/renouvellement SSL, pics de trafic et panne de base de données.

---

## Couche 5 · Sécurité Pare-Feu & Intégration Industrielle IT/OT (Purdue)

![Couche 5 : Sécurité Pare-Feu et Modèle Purdue IT/OT](./docs/diagrams/06-couche-securite-it-ot.svg)

- **6 Zones de Sécurité** : `Internet`, `DMZ`, `Corporate LAN`, `Server Network`, `Industrial OT Network`, `Guest Network`.
- **Règles ACL & NAT** : Priorité ordonnée, compteurs de hits, règles `SNAT`/`DNAT`/`PAT` et simulateur d'événements SIEM.
- **Segmentation Purdue IT/OT** :
  - **Niveau 4 (IT)** : BI & ERP à Johannesburg.
  - **Niveau 3.5 (IDMZ)** : Pare-feu industriel `LBB-OT-FW-01` et serveur `IDMZ-HISTORIAN-01` (`OPC UA`).
  - **Niveaux 1–3 (OT)** : `SCADA-MASTER-01`, IHM salle de contrôle et automates `PLC-CRUSHER-01` (`Modbus TCP`) / `PLC-SMELTER-01` (`PROFINET`).
  - Tout relâchement de la règle `fw-4` (Internet → OT) déclenche immédiatement une alerte critique de conformité OT.

---

## Couche 6 · Supervision NOC, Diagnostics CLI & Crisis Drills

![Couche 6 : Diagnostics, Supervision NOC et Drills de Crise](./docs/diagrams/07-couche-diagnostics-supervision.svg)

- **NOC Monitoring** : KPIs globaux, courbes Recharts historiques (bande passante Gbps, latence RTT, CPU/RAM, disponibilité), matrice des 10 entités et file d'alertes corrélées (`Acknowledge` / `Resolve`).
- **Network Diagnostics (`src/engine/diagnosticsEngine.ts`)** :
  - **Ping & Traceroute** sur le graphe réel (résolution DNS → pare-feu → switch → routeur → WAN/VPN → hôte cible) avec sortie terminal monospace et tableau saut par saut.
  - **DNS Lookup** (`A`, `AAAA`, `CNAME`, `MX`) et **Firewall Probe** sur les zones actives.
- **Crisis Drills & SLA** :
  - **4 scénarios d'incidents guidés** avec liste de vérification automatique en temps réel (coupure Dakar/Abidjan, exposition OT + saturation BDD, panne Firewall HQ + DNS + TLS, Ransomware ERP + bascule PRA Lagos).
  - Suivi **SLA par entité (%)**, export rapport **CSV**, et **Export / Import JSON** complet de scénario.

---

## Structure du Projet

```text
src/
├── components/
│   ├── BackupDrView.tsx           # Réplication SAN/NAS, Ransomware & PRA
│   ├── CrisisDrillsView.tsx       # Drills guidés, SLA 10 entités & Export/Import
│   ├── DataCenterView.tsx         # 19 serveurs, cycle de vie & métriques
│   ├── DiagnosticsView.tsx        # Ping, Traceroute, DNS & Firewall Probe
│   ├── DirectoryServicesView.tsx  # Active Directory (company.local)
│   ├── DnsDhcpView.tsx            # Zones DNS & étendues DHCP
│   ├── EndpointsView.tsx          # 17 postes, IHM, SCADA & imprimantes
│   ├── FirewallSecurityView.tsx   # ACL, NAT & événements SIEM
│   ├── GeographicDeploymentView.tsx # Carte SVG Afrique + Traçage WAN + Résumé site
│   ├── InspectorDrawer.tsx        # Tiroir d'inspection rapide
│   ├── ItOtIntegrationView.tsx    # Architecture Purdue IT/OT
│   ├── NetworkEquipmentView.tsx   # Switches, ports individuels & routage
│   ├── NocDashboard.tsx           # Centre d'opérations & alertes
│   ├── Sidebar.tsx                # Navigation multi-couches
│   ├── TopBar.tsx                 # Contrôles simulation & injection de pannes
│   ├── TopologyView.tsx           # Topologie interactive WAN & LAN par site
│   └── WebHostingView.tsx         # 7 applications Web (Nginx / Apache / IIS)
├── data/
│   └── initialInfrastructure.ts   # Modèle complet des 10 entités africaines
├── engine/
│   ├── diagnosticsEngine.ts       # Dijkstra pathfinder, Ping/Trace/DNS/FW
│   └── simulationEngine.ts        # Solveur BFS, propagation pannes, SLA & PRA
└── types/
    └── infra.ts                   # Contrats TypeScript de l'infrastructure
docs/
└── diagrams/                      # Schémas SVG explicatifs des 6 couches
```

## Installation & Exécution Locale

```bash
# 1. Installer les dépendances
npm install

# 2. Lancer le serveur de développement (port 3000)
npm run dev

# 3. Vérifier le typage TypeScript et compiler pour la production
npm run lint
npm run build
```
