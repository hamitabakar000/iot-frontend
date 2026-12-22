import "dotenv/config";
import { db, pool } from "./index";
import {
  accessEvents,
  accessRoles,
  accessUsers,
  accessZones,
  adminAccounts,
  auditLogs,
  securitySettings,
  userZoneGrants,
  type AccountType,
  type BadgeStatus,
  type DoorMode,
  type SecurityLevel,
  type UserStatus,
} from "./schema";
import { hashPassword } from "../lib/password";
import { count, eq } from "drizzle-orm";

function daysAgo(days: number, hour = 9, minute = 15): Date {
  const d = new Date();
  d.setDate(d.getDate() - days);
  d.setHours(hour, minute, 0, 0);
  return d;
}

function daysFromNow(days: number): Date {
  const d = new Date();
  d.setDate(d.getDate() + days);
  d.setHours(23, 59, 0, 0);
  return d;
}

async function seed() {
  console.log("Initialisation des données Sentinelle...");

  const demoPassword = process.env.DEMO_ADMIN_PASSWORD || "Sentinelle2026!";

  // 1. Admin operator accounts (idempotent upsert by email)
  const admins = [
    {
      email: "camille.laurent@sentinelle-acces.fr",
      fullName: "Camille Laurent",
      title: "Directrice Sûreté & Accès",
      role: "super_admin" as const,
      mfaEnabled: true,
      lastLoginAt: daysAgo(0, 8, 22),
    },
    {
      email: "thomas.bernard@sentinelle-acces.fr",
      fullName: "Thomas Bernard",
      title: "Responsable Sécurité Site",
      role: "security_manager" as const,
      mfaEnabled: true,
      lastLoginAt: daysAgo(1, 16, 40),
    },
    {
      email: "nadia.khelifi@sentinelle-acces.fr",
      fullName: "Nadia Khelifi",
      title: "Auditrice Conformité & RGPD",
      role: "auditor" as const,
      mfaEnabled: true,
      lastLoginAt: daysAgo(2, 11, 5),
    },
  ];

  for (const admin of admins) {
    await db
      .insert(adminAccounts)
      .values({
        ...admin,
        passwordHash: hashPassword(demoPassword),
      })
      .onConflictDoNothing({ target: adminAccounts.email });
  }

  // 2. Security settings
  await db
    .insert(securitySettings)
    .values({
      id: 1,
      organizationName: "Sentinelle — Groupe Méridien",
      requireCriticalDoubleCheck: true,
      requireRevokeKeyword: true,
      defaultVisitorDays: 1,
      defaultContractorDays: 90,
      maxFailedAttempts: 3,
      auditRetentionMonths: 12,
      securityAlertEmail: "securite@sentinelle-acces.fr",
      notifyOnCreate: true,
      notifyOnAuthorize: true,
      notifyOnRevoke: true,
      updatedBy: "Camille Laurent",
    })
    .onConflictDoNothing({ target: securitySettings.id });

  // 3. Access roles
  const rolesData: {
    code: string;
    name: string;
    description: string;
    defaultSchedule: string;
    maxClearance: SecurityLevel;
    permissions: string[];
    isSystem: boolean;
  }[] = [
    {
      code: "ADMIN_SITE",
      name: "Administrateur site",
      description: "Accès complet aux espaces techniques, bureaux et locaux de direction sur habilitation.",
      defaultSchedule: "Accès permanent (24h/24 – 7j/7)",
      maxClearance: "critique",
      permissions: [
        "zones.standard",
        "zones.sensible",
        "zones.critique",
        "access.after_hours",
        "access.escort_visitor",
        "access.parking",
        "access.vpn",
        "doors.override",
      ],
      isSystem: true,
    },
    {
      code: "ING_INFRA",
      name: "Ingénieur Infrastructure",
      description: "Équipes systèmes et réseaux habilitées aux salles serveurs et baies de brassage.",
      defaultSchedule: "Plage étendue (06h00–22h00)",
      maxClearance: "critique",
      permissions: [
        "zones.standard",
        "zones.sensible",
        "zones.critique",
        "access.after_hours",
        "access.parking",
        "access.vpn",
      ],
      isSystem: true,
    },
    {
      code: "COLLABORATEUR",
      name: "Collaborateur",
      description: "Profil standard des salariés : halls d'entrée, plateaux de bureaux et salles de réunion.",
      defaultSchedule: "Heures ouvrées (07h30–19h30)",
      maxClearance: "sensible",
      permissions: ["zones.standard", "access.escort_visitor", "access.parking", "access.vpn"],
      isSystem: true,
    },
    {
      code: "AGENT_SURETE",
      name: "Agent de sécurité",
      description: "Rondes, PC sécurité, contrôle des entrées et déverrouillage d'urgence.",
      defaultSchedule: "Accès permanent (24h/24 – 7j/7)",
      maxClearance: "critique",
      permissions: [
        "zones.standard",
        "zones.sensible",
        "zones.critique",
        "access.after_hours",
        "access.escort_visitor",
        "doors.override",
      ],
      isSystem: true,
    },
    {
      code: "PRESTATAIRE",
      name: "Prestataire externe",
      description: "Accès temporaire limité aux zones nécessaires à la mission avec expiration obligatoire.",
      defaultSchedule: "Heures ouvrées (07h30–19h30)",
      maxClearance: "sensible",
      permissions: ["zones.standard", "zones.sensible"],
      isSystem: true,
    },
    {
      code: "VISITEUR",
      name: "Visiteur accompagné",
      description: "Accès journalier restreint au hall d'accueil et aux espaces de réception.",
      defaultSchedule: "Visiteur (09h00–18h00)",
      maxClearance: "standard",
      permissions: ["zones.standard"],
      isSystem: true,
    },
  ];

  for (const r of rolesData) {
    await db.insert(accessRoles).values(r).onConflictDoNothing({ target: accessRoles.code });
  }

  const allRoles = await db.select().from(accessRoles);
  const roleByCode = new Map(allRoles.map((r) => [r.code, r]));

  // 4. Access zones
  const zonesData: {
    code: string;
    name: string;
    site: string;
    floor: string;
    securityLevel: SecurityLevel;
    readerType: string;
    doorMode: DoorMode;
    capacity: number;
    currentOccupancy: number;
    imageUrl: string;
    description: string;
  }[] = [
    {
      code: "PAR-A-01",
      name: "Hall principal & Portiques",
      site: "Paris — Opéra",
      floor: "RDC",
      securityLevel: "standard",
      readerType: "Portique NFC / DESFire",
      doorMode: "normal",
      capacity: 180,
      currentOccupancy: 64,
      imageUrl: "/images/campus-opera.jpg",
      description: "Entrée principale du siège parisien équipée de quatre couloirs rapides optiques.",
    },
    {
      code: "PAR-A-02",
      name: "Plateaux Bureaux & Studio",
      site: "Paris — Opéra",
      floor: "Étage 2–4",
      securityLevel: "standard",
      readerType: "Lecteur NFC mural",
      doorMode: "normal",
      capacity: 140,
      currentOccupancy: 82,
      imageUrl: "/images/campus-opera.jpg",
      description: "Espaces collaboratifs, salles de réunion et bureaux des équipes produit et finance.",
    },
    {
      code: "PAR-B-01",
      name: "Direction & Archives RH",
      site: "Paris — Opéra",
      floor: "Étage 5",
      securityLevel: "sensible",
      readerType: "NFC + Code PIN",
      doorMode: "normal",
      capacity: 30,
      currentOccupancy: 11,
      imageUrl: "/images/campus-opera.jpg",
      description: "Aile exécutive, dossiers confidentiels du personnel et salle du comité.",
    },
    {
      code: "PAR-S-01",
      name: "Salle Serveurs Principale",
      site: "Paris — Opéra",
      floor: "Sous-sol -1",
      securityLevel: "critique",
      readerType: "Biométrie + NFC",
      doorMode: "normal",
      capacity: 10,
      currentOccupancy: 2,
      imageUrl: "/images/zone-datacenter.jpg",
      description: "Cœur de réseau, baies de production et sas anti-retour sous vidéosurveillance.",
    },
    {
      code: "PAR-P-01",
      name: "Parking Souterrain",
      site: "Paris — Opéra",
      floor: "Sous-sol -2",
      securityLevel: "standard",
      readerType: "Badge longue portée UHF",
      doorMode: "normal",
      capacity: 60,
      currentOccupancy: 37,
      imageUrl: "/images/campus-opera.jpg",
      description: "Accès véhicules et local vélos sécurisé réservé aux collaborateurs habilités.",
    },
    {
      code: "LYO-A-01",
      name: "Accueil Campus Part-Dieu",
      site: "Lyon — Part-Dieu",
      floor: "RDC",
      securityLevel: "standard",
      readerType: "Lecteur NFC / Mobile",
      doorMode: "normal",
      capacity: 110,
      currentOccupancy: 41,
      imageUrl: "/images/campus-lyon.jpg",
      description: "Hall d'entrée, espace visiteurs et auditorium du pôle lyonnais.",
    },
    {
      code: "LYO-R-02",
      name: "Laboratoire R&D Prototypes",
      site: "Lyon — Part-Dieu",
      floor: "Étage 3",
      securityLevel: "sensible",
      readerType: "NFC + Code PIN",
      doorMode: "normal",
      capacity: 35,
      currentOccupancy: 14,
      imageUrl: "/images/campus-lyon.jpg",
      description: "Atelier d'ingénierie matérielle et bancs de test confidentiels.",
    },
    {
      code: "LYO-S-01",
      name: "Local Coffre & Sauvegardes",
      site: "Lyon — Part-Dieu",
      floor: "Sous-sol -1",
      securityLevel: "critique",
      readerType: "Biométrie + NFC",
      doorMode: "maintenance",
      capacity: 6,
      currentOccupancy: 0,
      imageUrl: "/images/zone-datacenter.jpg",
      description: "Chambre forte de réplication hors-site et clés cryptographiques matérielles.",
    },
  ];

  for (const z of zonesData) {
    await db.insert(accessZones).values(z).onConflictDoNothing({ target: accessZones.code });
  }

  const allZones = await db.select().from(accessZones);
  const zoneByCode = new Map(allZones.map((z) => [z.code, z]));

  // 5. Access users (14 realistic French profiles across all 4 statuses)
  const usersData: {
    firstName: string;
    lastName: string;
    email: string;
    phone: string;
    accountType: AccountType;
    department: string;
    site: string;
    badgeUid: string;
    badgeStatus: BadgeStatus;
    roleCode: string;
    status: UserStatus;
    schedule: string;
    validFrom: Date;
    validUntil: Date | null;
    lastAccessAt: Date | null;
    approvalNote?: string;
    authorizedAt?: Date;
    authorizedBy?: string;
    revocationReason?: string;
    revocationDetails?: string;
    revokedAt?: Date;
    revokedBy?: string;
    suspendUntil?: Date;
    zones: string[];
  }[] = [
    {
      firstName: "Claire",
      lastName: "Moreau",
      email: "claire.moreau@meridien.fr",
      phone: "+33 6 14 28 53 10",
      accountType: "salarie",
      department: "Ingénierie & IT",
      site: "Paris — Opéra",
      badgeUid: "BDG-2026-0104",
      badgeStatus: "actif",
      roleCode: "ING_INFRA",
      status: "autorise",
      schedule: "Plage étendue (06h00–22h00)",
      validFrom: daysAgo(240),
      validUntil: null,
      lastAccessAt: daysAgo(0, 8, 42),
      approvalNote: "Habilitation salle serveurs validée par la DSI.",
      authorizedAt: daysAgo(240),
      authorizedBy: "Camille Laurent",
      zones: ["PAR-A-01", "PAR-A-02", "PAR-S-01", "PAR-P-01"],
    },
    {
      firstName: "Julien",
      lastName: "Lefèvre",
      email: "julien.lefevre@meridien.fr",
      phone: "+33 6 22 71 09 44",
      accountType: "salarie",
      department: "Direction & RH",
      site: "Paris — Opéra",
      badgeUid: "BDG-2026-0112",
      badgeStatus: "actif",
      roleCode: "ADMIN_SITE",
      status: "autorise",
      schedule: "Accès permanent (24h/24 – 7j/7)",
      validFrom: daysAgo(380),
      validUntil: null,
      lastAccessAt: daysAgo(0, 9, 5),
      approvalNote: "Directeur des opérations du site Paris — Opéra.",
      authorizedAt: daysAgo(380),
      authorizedBy: "Camille Laurent",
      zones: ["PAR-A-01", "PAR-A-02", "PAR-B-01", "PAR-P-01"],
    },
    {
      firstName: "Inès",
      lastName: "Benali",
      email: "ines.benali@meridien.fr",
      phone: "+33 6 48 90 12 37",
      accountType: "salarie",
      department: "Recherche & Développement",
      site: "Lyon — Part-Dieu",
      badgeUid: "BDG-2026-0129",
      badgeStatus: "actif",
      roleCode: "COLLABORATEUR",
      status: "autorise",
      schedule: "Heures ouvrées (07h30–19h30)",
      validFrom: daysAgo(150),
      validUntil: null,
      lastAccessAt: daysAgo(0, 8, 54),
      approvalNote: "Responsable prototypage optique — accès labo R&D.",
      authorizedAt: daysAgo(150),
      authorizedBy: "Thomas Bernard",
      zones: ["LYO-A-01", "LYO-R-02"],
    },
    {
      firstName: "Antoine",
      lastName: "Mercier",
      email: "antoine.mercier@meridien.fr",
      phone: "+33 6 77 32 18 65",
      accountType: "salarie",
      department: "Sécurité & Sûreté",
      site: "Paris — Opéra",
      badgeUid: "BDG-2026-0135",
      badgeStatus: "actif",
      roleCode: "AGENT_SURETE",
      status: "autorise",
      schedule: "Accès permanent (24h/24 – 7j/7)",
      validFrom: daysAgo(310),
      validUntil: null,
      lastAccessAt: daysAgo(0, 7, 12),
      approvalNote: "Chef d'équipe sûreté — rondes et astreintes.",
      authorizedAt: daysAgo(310),
      authorizedBy: "Camille Laurent",
      zones: ["PAR-A-01", "PAR-A-02", "PAR-B-01", "PAR-S-01", "PAR-P-01"],
    },
    {
      firstName: "Sophie",
      lastName: "Garnier",
      email: "sophie.garnier@meridien.fr",
      phone: "+33 6 51 04 88 21",
      accountType: "salarie",
      department: "Finance & Juridique",
      site: "Paris — Opéra",
      badgeUid: "BDG-2026-0148",
      badgeStatus: "actif",
      roleCode: "COLLABORATEUR",
      status: "autorise",
      schedule: "Heures ouvrées (07h30–19h30)",
      validFrom: daysAgo(95),
      validUntil: null,
      lastAccessAt: daysAgo(0, 9, 18),
      approvalNote: "Intégration pôle juridique et conformité.",
      authorizedAt: daysAgo(95),
      authorizedBy: "Thomas Bernard",
      zones: ["PAR-A-01", "PAR-A-02", "PAR-B-01"],
    },
    {
      firstName: "Karim",
      lastName: "Haddad",
      email: "k.haddad@helios-conseil.fr",
      phone: "+33 6 83 19 45 02",
      accountType: "prestataire",
      department: "Partenaires externes",
      site: "Paris — Opéra",
      badgeUid: "BDG-2026-0201",
      badgeStatus: "actif",
      roleCode: "PRESTATAIRE",
      status: "autorise",
      schedule: "Heures ouvrées (07h30–19h30)",
      validFrom: daysAgo(30),
      validUntil: daysFromNow(45),
      lastAccessAt: daysAgo(1, 17, 25),
      approvalNote: "Mission audit réseau T2 — bon de commande #BC-4410.",
      authorizedAt: daysAgo(30),
      authorizedBy: "Thomas Bernard",
      zones: ["PAR-A-01", "PAR-A-02"],
    },
    {
      firstName: "Manon",
      lastName: "Chevalier",
      email: "manon.chevalier@meridien.fr",
      phone: "+33 6 39 62 74 11",
      accountType: "salarie",
      department: "Opérations & Logistique",
      site: "Lyon — Part-Dieu",
      badgeUid: "BDG-2026-0215",
      badgeStatus: "actif",
      roleCode: "COLLABORATEUR",
      status: "autorise",
      schedule: "Plage étendue (06h00–22h00)",
      validFrom: daysAgo(180),
      validUntil: null,
      lastAccessAt: daysAgo(0, 8, 10),
      approvalNote: "Coordination logistique campus Lyon.",
      authorizedAt: daysAgo(180),
      authorizedBy: "Camille Laurent",
      zones: ["LYO-A-01"],
    },
    // En attente (4 users — ready for instant "Autoriser" workflow!)
    {
      firstName: "Lucas",
      lastName: "Rousseau",
      email: "lucas.rousseau@meridien.fr",
      phone: "+33 6 60 15 82 39",
      accountType: "salarie",
      department: "Ingénierie & IT",
      site: "Paris — Opéra",
      badgeUid: "BDG-2026-0308",
      badgeStatus: "inactif",
      roleCode: "ING_INFRA",
      status: "en_attente",
      schedule: "Plage étendue (06h00–22h00)",
      validFrom: daysAgo(0),
      validUntil: null,
      lastAccessAt: null,
      zones: ["PAR-A-01", "PAR-A-02", "PAR-S-01"],
    },
    {
      firstName: "Éléna",
      lastName: "Dubois",
      email: "elena.dubois@nordex-it.fr",
      phone: "+33 6 72 44 19 80",
      accountType: "prestataire",
      department: "Partenaires externes",
      site: "Lyon — Part-Dieu",
      badgeUid: "BDG-2026-0311",
      badgeStatus: "inactif",
      roleCode: "PRESTATAIRE",
      status: "en_attente",
      schedule: "Heures ouvrées (07h30–19h30)",
      validFrom: daysAgo(0),
      validUntil: daysFromNow(60),
      lastAccessAt: null,
      zones: ["LYO-A-01", "LYO-R-02"],
    },
    {
      firstName: "Hugo",
      lastName: "Fontaine",
      email: "hugo.fontaine@meridien.fr",
      phone: "+33 6 19 87 30 52",
      accountType: "stagiaire",
      department: "Recherche & Développement",
      site: "Lyon — Part-Dieu",
      badgeUid: "BDG-2026-0314",
      badgeStatus: "inactif",
      roleCode: "COLLABORATEUR",
      status: "en_attente",
      schedule: "Heures ouvrées (07h30–19h30)",
      validFrom: daysAgo(0),
      validUntil: daysFromNow(120),
      lastAccessAt: null,
      zones: ["LYO-A-01"],
    },
    {
      firstName: "Amélie",
      lastName: "Girard",
      email: "a.girard@cabinet-valois.fr",
      phone: "+33 6 91 03 47 66",
      accountType: "visiteur",
      department: "Finance & Juridique",
      site: "Paris — Opéra",
      badgeUid: "BDG-2026-0319",
      badgeStatus: "inactif",
      roleCode: "VISITEUR",
      status: "en_attente",
      schedule: "Visiteur (09h00–18h00)",
      validFrom: daysAgo(0),
      validUntil: daysFromNow(2),
      lastAccessAt: null,
      zones: ["PAR-A-01"],
    },
    // Suspendu (1)
    {
      firstName: "Romain",
      lastName: "Perrin",
      email: "romain.perrin@meridien.fr",
      phone: "+33 6 44 21 90 15",
      accountType: "salarie",
      department: "Opérations & Logistique",
      site: "Paris — Opéra",
      badgeUid: "BDG-2026-0177",
      badgeStatus: "inactif",
      roleCode: "COLLABORATEUR",
      status: "suspendu",
      schedule: "Heures ouvrées (07h30–19h30)",
      validFrom: daysAgo(210),
      validUntil: null,
      lastAccessAt: daysAgo(5, 18, 12),
      revocationReason: "Badge perdu ou volé",
      revocationDetails: "Déclaration de perte dans les transports ; suspension préventive en attente de réémission.",
      revokedAt: daysAgo(4, 10, 15),
      revokedBy: "Thomas Bernard",
      suspendUntil: daysFromNow(7),
      zones: ["PAR-A-01", "PAR-A-02"],
    },
    // Révoqués (2)
    {
      firstName: "Maxime",
      lastName: "Boyer",
      email: "m.boyer@ancien-presta.fr",
      phone: "+33 6 55 12 08 73",
      accountType: "prestataire",
      department: "Partenaires externes",
      site: "Paris — Opéra",
      badgeUid: "BDG-2025-0892",
      badgeStatus: "bloque",
      roleCode: "PRESTATAIRE",
      status: "revoque",
      schedule: "Heures ouvrées (07h30–19h30)",
      validFrom: daysAgo(140),
      validUntil: daysAgo(3),
      lastAccessAt: daysAgo(3, 17, 48),
      revocationReason: "Fin de mission prestataire",
      revocationDetails: "Clôture du contrat de maintenance CVC le 15 du mois. Badge désactivé et accès retirés.",
      revokedAt: daysAgo(2, 18, 5),
      revokedBy: "Camille Laurent",
      zones: [],
    },
    {
      firstName: "Chloé",
      lastName: "Marchand",
      email: "chloe.marchand@meridien.fr",
      phone: "+33 6 29 77 61 04",
      accountType: "salarie",
      department: "Finance & Juridique",
      site: "Lyon — Part-Dieu",
      badgeUid: "BDG-2025-0741",
      badgeStatus: "bloque",
      roleCode: "COLLABORATEUR",
      status: "revoque",
      schedule: "Heures ouvrées (07h30–19h30)",
      validFrom: daysAgo(420),
      validUntil: daysAgo(6),
      lastAccessAt: daysAgo(6, 16, 30),
      revocationReason: "Fin de contrat / départ",
      revocationDetails: "Départ confirmé par la DRH (ticket RH-2026-118). Badge restitué à l'accueil de Lyon.",
      revokedAt: daysAgo(6, 17, 0),
      revokedBy: "Camille Laurent",
      zones: [],
    },
  ];

  for (const u of usersData) {
    const role = roleByCode.get(u.roleCode);
    if (!role) continue;
    const { roleCode: _rc, zones: zoneCodes, ...rest } = u;
    void _rc;
    await db
      .insert(accessUsers)
      .values({
        ...rest,
        roleId: role.id,
        inviteSent: true,
      })
      .onConflictDoNothing({ target: accessUsers.email });

    const [existing] = await db
      .select()
      .from(accessUsers)
      .where(eq(accessUsers.email, u.email))
      .limit(1);

    if (existing && zoneCodes.length > 0 && existing.status !== "revoque") {
      for (const code of zoneCodes) {
        const zone = zoneByCode.get(code);
        if (!zone) continue;
        await db
          .insert(userZoneGrants)
          .values({
            userId: existing.id,
            zoneId: zone.id,
            grantedBy: u.authorizedBy || "Camille Laurent",
          })
          .onConflictDoNothing();
      }
    }
  }

  const allUsers = await db.select().from(accessUsers);
  const userByEmail = new Map(allUsers.map((u) => [u.email, u]));

  // 6. Seed audit logs only if empty (idempotent)
  const [{ value: auditCount }] = await db.select({ value: count() }).from(auditLogs);
  if (auditCount === 0) {
    const lucas = userByEmail.get("lucas.rousseau@meridien.fr");
    const elena = userByEmail.get("elena.dubois@nordex-it.fr");
    const maxime = userByEmail.get("m.boyer@ancien-presta.fr");
    const romain = userByEmail.get("romain.perrin@meridien.fr");
    const claire = userByEmail.get("claire.moreau@meridien.fr");
    const karim = userByEmail.get("k.haddad@helios-conseil.fr");
    const chloe = userByEmail.get("chloe.marchand@meridien.fr");
    const amelie = userByEmail.get("a.girard@cabinet-valois.fr");
    const lyoVault = zoneByCode.get("LYO-S-01");

    await db.insert(auditLogs).values([
      {
        action: "USER_CREATED",
        severity: "info",
        actorName: "Thomas Bernard",
        actorEmail: "thomas.bernard@sentinelle-acces.fr",
        targetType: "user",
        targetId: amelie?.id,
        targetLabel: "Amélie Girard (BDG-2026-0319)",
        summary: "Création d'un compte visiteur en attente de validation pour Paris — Opéra.",
        reason: "Rendez-vous comité juridique",
        metadata: { statut: "en_attente", type: "visiteur", site: "Paris — Opéra" },
        ipAddress: "10.24.4.18",
        createdAt: daysAgo(0, 9, 10),
      },
      {
        action: "USER_CREATED",
        severity: "warning",
        actorName: "Camille Laurent",
        actorEmail: "camille.laurent@sentinelle-acces.fr",
        targetType: "user",
        targetId: lucas?.id,
        targetLabel: "Lucas Rousseau (BDG-2026-0308)",
        summary: "Demande d'accès créée incluant la zone critique PAR-S-01 (en attente de validation).",
        reason: "Arrivée ingénieur SRE",
        metadata: { statut: "en_attente", zonesDemandees: ["PAR-A-01", "PAR-A-02", "PAR-S-01"] },
        ipAddress: "10.24.0.12",
        createdAt: daysAgo(0, 8, 35),
      },
      {
        action: "ZONE_UPDATED",
        severity: "warning",
        actorName: "Thomas Bernard",
        actorEmail: "thomas.bernard@sentinelle-acces.fr",
        targetType: "zone",
        targetId: lyoVault?.id,
        targetLabel: "LYO-S-01 · Local Coffre & Sauvegardes",
        summary: "Passage du lecteur en mode Maintenance pour mise à jour firmware biométrique.",
        reason: "Intervention programmée constructeur",
        metadata: { avant: "normal", apres: "maintenance" },
        ipAddress: "10.24.4.18",
        createdAt: daysAgo(1, 14, 20),
      },
      {
        action: "USER_CREATED",
        severity: "info",
        actorName: "Thomas Bernard",
        actorEmail: "thomas.bernard@sentinelle-acces.fr",
        targetType: "user",
        targetId: elena?.id,
        targetLabel: "Éléna Dubois (BDG-2026-0311)",
        summary: "Création d'un profil prestataire externe (expiration sous 60 jours).",
        reason: "Mission calibrage R&D",
        metadata: { statut: "en_attente", type: "prestataire", site: "Lyon — Part-Dieu" },
        ipAddress: "10.24.4.18",
        createdAt: daysAgo(1, 11, 5),
      },
      {
        action: "USER_REVOKED",
        severity: "critical",
        actorName: "Camille Laurent",
        actorEmail: "camille.laurent@sentinelle-acces.fr",
        targetType: "user",
        targetId: maxime?.id,
        targetLabel: "Maxime Boyer (BDG-2025-0892)",
        summary: "Révocation immédiate : badge bloqué et 2 zones d'accès retirées.",
        reason: "Fin de mission prestataire",
        metadata: { avant: "autorise", apres: "revoque", badgeBloque: true, zonesRetirees: 2 },
        ipAddress: "10.24.0.12",
        createdAt: daysAgo(2, 18, 5),
      },
      {
        action: "USER_AUTHORIZED",
        severity: "success",
        actorName: "Camille Laurent",
        actorEmail: "camille.laurent@sentinelle-acces.fr",
        targetType: "user",
        targetId: claire?.id,
        targetLabel: "Claire Moreau (BDG-2026-0104)",
        summary: "Renouvellement annuel de l'habilitation salle serveurs (4 zones actives).",
        reason: "Revue annuelle des accès critiques ISO 27001",
        metadata: { zones: ["PAR-A-01", "PAR-A-02", "PAR-S-01", "PAR-P-01"], critiqueConfirme: true },
        ipAddress: "10.24.0.12",
        createdAt: daysAgo(3, 15, 42),
      },
      {
        action: "USER_SUSPENDED",
        severity: "warning",
        actorName: "Thomas Bernard",
        actorEmail: "thomas.bernard@sentinelle-acces.fr",
        targetType: "user",
        targetId: romain?.id,
        targetLabel: "Romain Perrin (BDG-2026-0177)",
        summary: "Suspension temporaire préventive du badge suite à une déclaration de perte.",
        reason: "Badge perdu ou volé",
        metadata: { avant: "autorise", apres: "suspendu", badge: "inactif" },
        ipAddress: "10.24.4.18",
        createdAt: daysAgo(4, 10, 15),
      },
      {
        action: "USER_AUTHORIZED",
        severity: "success",
        actorName: "Thomas Bernard",
        actorEmail: "thomas.bernard@sentinelle-acces.fr",
        targetType: "user",
        targetId: karim?.id,
        targetLabel: "Karim Haddad (BDG-2026-0201)",
        summary: "Autorisation accordée sur 2 zones (Paris — Opéra) avec expiration programmée.",
        reason: "Mission audit réseau T2 — #BC-4410",
        metadata: { zones: ["PAR-A-01", "PAR-A-02"], plage: "Heures ouvrées (07h30–19h30)" },
        ipAddress: "10.24.4.18",
        createdAt: daysAgo(5, 9, 30),
      },
      {
        action: "USER_REVOKED",
        severity: "critical",
        actorName: "Camille Laurent",
        actorEmail: "camille.laurent@sentinelle-acces.fr",
        targetType: "user",
        targetId: chloe?.id,
        targetLabel: "Chloé Marchand (BDG-2025-0741)",
        summary: "Révocation définitive suite au départ de la collaboratrice (badge bloqué).",
        reason: "Fin de contrat / départ",
        metadata: { avant: "autorise", apres: "revoque", ticketRh: "RH-2026-118" },
        ipAddress: "10.24.0.12",
        createdAt: daysAgo(6, 17, 0),
      },
      {
        action: "SETTINGS_UPDATED",
        severity: "info",
        actorName: "Camille Laurent",
        actorEmail: "camille.laurent@sentinelle-acces.fr",
        targetType: "settings",
        targetId: "1",
        targetLabel: "Politique globale de sécurité",
        summary: "Activation du double contrôle obligatoire sur les zones critiques et rétention à 12 mois.",
        reason: "Alignement référentiel ISO 27001",
        metadata: { requireCriticalDoubleCheck: true, auditRetentionMonths: 12 },
        ipAddress: "10.24.0.12",
        createdAt: daysAgo(6, 11, 20),
      },
    ]);
  }

  // 7. Seed 7 days of access events only if empty (idempotent)
  const [{ value: eventCount }] = await db.select({ value: count() }).from(accessEvents);
  if (eventCount === 0) {
    const activeProfiles = [
      { email: "claire.moreau@meridien.fr", zone: "PAR-A-01" },
      { email: "claire.moreau@meridien.fr", zone: "PAR-S-01" },
      { email: "julien.lefevre@meridien.fr", zone: "PAR-A-01" },
      { email: "julien.lefevre@meridien.fr", zone: "PAR-B-01" },
      { email: "ines.benali@meridien.fr", zone: "LYO-A-01" },
      { email: "ines.benali@meridien.fr", zone: "LYO-R-02" },
      { email: "antoine.mercier@meridien.fr", zone: "PAR-A-01" },
      { email: "sophie.garnier@meridien.fr", zone: "PAR-A-02" },
      { email: "k.haddad@helios-conseil.fr", zone: "PAR-A-01" },
      { email: "manon.chevalier@meridien.fr", zone: "LYO-A-01" },
    ];

    const dailyGranted = [11, 14, 9, 16, 18, 15, 12]; // daysAgo 6 -> 0
    const dailyDenied = [1, 2, 0, 3, 1, 2, 2];
    const eventsToInsert: (typeof accessEvents.$inferInsert)[] = [];

    for (let idx = 0; idx < 7; idx += 1) {
      const dAgo = 6 - idx;
      const gCount = dailyGranted[idx];
      for (let i = 0; i < gCount; i += 1) {
        const pick = activeProfiles[(i + idx) % activeProfiles.length];
        const u = userByEmail.get(pick.email);
        const z = zoneByCode.get(pick.zone);
        if (!u || !z) continue;
        eventsToInsert.push({
          userId: u.id,
          userName: `${u.firstName} ${u.lastName}`,
          badgeUid: u.badgeUid,
          zoneId: z.id,
          zoneName: z.name,
          zoneCode: z.code,
          site: z.site,
          direction: i % 3 === 2 ? "sortie" : "entree",
          result: "accorde",
          denialReason: null,
          occurredAt: daysAgo(dAgo, 7 + (i % 10), (i * 11 + idx * 7) % 58),
        });
      }

      const rCount = dailyDenied[idx];
      const deniedSamples = [
        {
          email: "m.boyer@ancien-presta.fr",
          zone: "PAR-A-01",
          reason: "Badge bloqué — accès révoqué",
        },
        {
          email: "k.haddad@helios-conseil.fr",
          zone: "PAR-S-01",
          reason: "Zone non autorisée pour ce profil",
        },
        {
          email: "romain.perrin@meridien.fr",
          zone: "PAR-A-02",
          reason: "Compte temporairement suspendu",
        },
      ];
      for (let j = 0; j < rCount; j += 1) {
        const sample = deniedSamples[(j + idx) % deniedSamples.length];
        const u = userByEmail.get(sample.email);
        const z = zoneByCode.get(sample.zone);
        if (!u || !z) continue;
        eventsToInsert.push({
          userId: u.id,
          userName: `${u.firstName} ${u.lastName}`,
          badgeUid: u.badgeUid,
          zoneId: z.id,
          zoneName: z.name,
          zoneCode: z.code,
          site: z.site,
          direction: "entree",
          result: "refuse",
          denialReason: sample.reason,
          occurredAt: daysAgo(dAgo, 10 + j * 3, 24 + j * 9),
        });
      }
    }

    await db.insert(accessEvents).values(eventsToInsert);
  }

  console.log("Données Sentinelle prêtes.");
}

seed()
  .catch((err) => {
    console.error("Erreur lors du seed :", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
