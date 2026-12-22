export interface PageSpec {
  id: string;
  name: string;
  route: string;
  role: string;
  elements: string[];
  primaryActions: string;
  requiredAccess: string;
}

export interface ActionSpec {
  id: "ajouter" | "autoriser" | "revoquer";
  title: string;
  badge: string;
  trigger: string;
  fields: {
    label: string;
    type: string;
    required: string;
    rule: string;
  }[];
  confirmation: string[];
  messages: {
    success: string;
    warning: string;
    error: string;
    notification: string;
  };
  systemImpact: string[];
}

export interface TransitionSpec {
  from: string;
  action: string;
  to: string;
  badgeState: string;
  condition: string;
}

export const PAGE_SPECS: PageSpec[] = [
  {
    id: "connexion",
    name: "Connexion & MFA",
    route: "/connexion",
    role: "Authentifier les administrateurs et opérateurs de sûreté avant tout accès à la console, et appliquer la séparation des rôles (RBAC).",
    elements: [
      "Formulaire e-mail professionnel et mot de passe",
      "Champ code de double authentification (MFA / 6 chiffres)",
      "Messages d'erreur d'authentification non explicites (anti-énumération)",
      "Sélecteur de profils de démonstration (Super-admin, Responsable sécurité, Auditeur)",
    ],
    primaryActions: "Se connecter, vérifier le code MFA, réinitialiser la session",
    requiredAccess: "Public (opérateurs enregistrés)",
  },
  {
    id: "dashboard",
    name: "Tableau de bord",
    route: "/",
    role: "Offrir une vue synthétique et temps réel de la posture de sécurité, des accès actifs, des validations urgentes et des incidents récents.",
    elements: [
      "Sélecteur de périmètre (tous les sites / Paris — Opéra / Lyon — Part-Dieu)",
      "4 KPI : utilisateurs autorisés, demandes en attente, accès révoqués, passages sur 7 jours (avec refus)",
      "Graphique d'évolution des passages accordés vs refusés (7 jours)",
      "File de validation rapide des demandes en attente",
      "Derniers événements du journal d'audit et état opérationnel des zones clés",
    ],
    primaryActions: "Ajouter un utilisateur, autoriser ou révoquer une demande en attente, filtrer par site",
    requiredAccess: "Tous les opérateurs (actions masquées/bloquées pour Auditeur)",
  },
  {
    id: "utilisateurs",
    name: "Gestion des utilisateurs",
    route: "/utilisateurs",
    role: "Centraliser l'annuaire des porteurs de badge et piloter l'intégralité du cycle de vie : création, autorisation, suspension et révocation.",
    elements: [
      "Onglets de statut avec compteurs en direct (Tous, Autorisés, En attente, Révoqués, Suspendus)",
      "Barre de recherche (nom, e-mail, UID badge) et filtres (profil, service, site)",
      "Tableau : identité, badge RFID & service, profil & nombre de zones, statut, validité, actions",
      "Tiroir/modales dédiés : Ajouter, Autoriser, Révoquer/Suspendre, Modifier",
      "Bouton d'export CSV de la liste filtrée",
    ],
    primaryActions: "Ajouter, autoriser, révoquer, suspendre, exporter CSV, ouvrir une fiche",
    requiredAccess: "Lecture : tous · Écriture : Super-admin, Responsable sécurité",
  },
  {
    id: "fiche-utilisateur",
    name: "Fiche détaillée utilisateur",
    route: "/utilisateurs/[id]",
    role: "Consulter et ajuster finement le dossier d'un utilisateur : identité, badge physique, zones accordées, validité et traçabilité complète.",
    elements: [
      "En-tête d'identité, type de compte, service, site, statut et bandeau de motif si révoqué/suspendu",
      "Carte visuelle du badge NFC/RFID (UID, état actif/inactif/bloqué, plage horaire, renouvellement)",
      "Liste des zones autorisées avec niveau de sécurité et code de porte",
      "Historique individuel des décisions d'audit et des derniers passages aux lecteurs",
    ],
    primaryActions: "Autoriser / ajuster les accès, révoquer, renouveler le badge, modifier, supprimer",
    requiredAccess: "Lecture : tous · Suppression : Super-admin uniquement",
  },
  {
    id: "zones",
    name: "Zones & points d'accès",
    route: "/zones",
    role: "Administrer les sites, bâtiments, portes/lecteurs, niveaux de criticité, modes d'urgence et tester un passage de badge en direct.",
    elements: [
      "Cartes de synthèse par site (occupation, nombre de zones, alertes)",
      "Liste/grille des zones : code, nom, étage, niveau (Standard / Sensible / Critique), type de lecteur, effectif autorisé",
      "Indicateur de mode de porte (Opérationnel, Verrouillé, Maintenance)",
      "Simulateur de lecteur de badge temps réel (vérifie statut, badge, expiration, zone, mode de porte)",
    ],
    primaryActions: "Créer une zone, verrouiller/déverrouiller une porte, simuler un passage",
    requiredAccess: "Lecture : tous · Écriture : Super-admin, Responsable sécurité",
  },
  {
    id: "roles",
    name: "Rôles & permissions (RBAC)",
    route: "/roles",
    role: "Standardiser les profils d'accès (plages horaires, habilitation maximale et droits associés) pour limiter les privilèges excessifs.",
    elements: [
      "Cartes de profils avec nombre d'utilisateurs rattachés, plage par défaut et niveau maximal",
      "Matrice interactive des permissions (zones standard/sensibles/critiques, hors horaires, visiteurs, parking, VPN, urgence)",
      "Modale de création d'un nouveau profil personnalisé",
    ],
    primaryActions: "Créer un profil, cocher/décocher et enregistrer les permissions",
    requiredAccess: "Lecture : tous · Écriture : Super-admin, Responsable sécurité",
  },
  {
    id: "journal",
    name: "Journal d'audit & passages",
    route: "/journal",
    role: "Assurer la traçabilité immuable et la conformité (RGPD, ISO 27001) des décisions d'administration et des tentatives de passage.",
    elements: [
      "Double onglet : Actions d'administration et Passages aux lecteurs",
      "Filtres par recherche, type d'action, sévérité ou résultat (Accordé / Refusé)",
      "Tableau chronologique : horodatage, acteur, action, cible, motif, adresse IP, sévérité",
      "Panneau dépliable de détail technique (métadonnées avant/après) et export CSV",
    ],
    primaryActions: "Filtrer, inspecter le détail d'un événement, exporter en CSV",
    requiredAccess: "Tous les opérateurs (journal strictement en lecture seule)",
  },
  {
    id: "parametres",
    name: "Paramètres & sécurité",
    route: "/parametres",
    role: "Définir les règles globales de gouvernance des accès, durées d'expiration par défaut, exigences de confirmation et alertes.",
    elements: [
      "Règles de contrôle : double confirmation zones critiques, mot-clé obligatoire à la révocation",
      "Durées par défaut (visiteurs, prestataires), seuil de refus consécutifs, rétention d'audit (mois)",
      "Configuration de l'e-mail d'alerte sûreté et des notifications automatiques",
      "Liste des comptes opérateurs de la console et de leurs rôles",
    ],
    primaryActions: "Modifier et enregistrer les politiques de sécurité",
    requiredAccess: "Lecture : tous · Modification : Super-admin uniquement",
  },
  {
    id: "specifications",
    name: "Spécifications UX (tableaux)",
    route: "/specifications",
    role: "Documenter l'architecture des pages, les flux Ajouter / Autoriser / Révoquer et la matrice des statuts dans un format exportable.",
    elements: [
      "Tableau des pages nécessaires avec liens d'accès direct",
      "Tableau détaillé des 3 actions clés avec boutons « Tester le flux »",
      "Matrice des transitions de statut et export Markdown (.md / presse-papiers)",
    ],
    primaryActions: "Copier en Markdown, télécharger le fichier .md, lancer un flux de test",
    requiredAccess: "Tous les opérateurs",
  },
];

export const ACTION_SPECS: ActionSpec[] = [
  {
    id: "ajouter",
    title: "Ajouter un utilisateur",
    badge: "Création · POST /api/users",
    trigger:
      "Bouton « + Ajouter un utilisateur » (Tableau de bord, Annuaire). Ouvre un tiroir latéral structuré.",
    fields: [
      { label: "Prénom & Nom", type: "Texte", required: "Oui", rule: "2 à 60 caractères chacun" },
      { label: "E-mail professionnel", type: "E-mail", required: "Oui", rule: "Format valide, unique en base (409 si doublon)" },
      { label: "Téléphone", type: "Tél.", required: "Non", rule: "Max. 30 caractères (ex. +33 6 …)" },
      { label: "Type de compte", type: "Liste", required: "Oui", rule: "Salarié, Prestataire, Visiteur, Stagiaire" },
      { label: "Service & Site principal", type: "Listes", required: "Oui", rule: "Ex. Ingénierie & IT · Paris — Opéra" },
      { label: "Profil / Rôle d'accès", type: "Liste", required: "Oui", rule: "Pré-remplit la plage horaire par défaut" },
      { label: "N° de badge RFID/NFC", type: "Texte + Générer", required: "Auto", rule: "Format BDG-AAAA-XXXX, unique" },
      { label: "Zones initiales", type: "Cases à cocher", required: "Conditionnel", rule: "≥ 1 zone si autorisation immédiate" },
      { label: "Date de début / fin", type: "Date", required: "Début : Oui · Fin : Cond.", rule: "Fin obligatoire hors Salarié ; fin ≥ début" },
      { label: "Mode d'activation", type: "Radio", required: "Oui", rule: "En attente (défaut) ou Autoriser immédiatement (+ motif)" },
      { label: "Envoyer l'invitation", type: "Case à cocher", required: "Non", rule: "Cochée par défaut" },
    ],
    confirmation: [
      "En mode « En attente » (recommandé) : validation directe avec contrôle inline des champs et synthèse du badge attribué.",
      "En mode « Autoriser immédiatement » ou si une zone Critique est sélectionnée : étape de confirmation récapitulative (identité, badge, zones, validité) + case d'attestation d'habilitation critique avant envoi.",
    ],
    messages: {
      success:
        "« Utilisateur [Prénom Nom] créé avec le badge [BDG-XXXX] (statut : En attente / Autorisé). » + lien vers sa fiche.",
      warning:
        "« Attention : au moins une zone de niveau Critique est sélectionnée. Une confirmation d'habilitation est requise. »",
      error:
        "Inline sous chaque champ invalide ; « Un utilisateur existe déjà avec cette adresse e-mail ou ce numéro de badge. » (HTTP 409) ; « La date d'expiration est obligatoire pour un compte temporaire. »",
      notification:
        "E-mail d'invitation (si coché) précisant le site de retrait du badge et le statut de la demande.",
    },
    systemImpact: [
      "Création du compte dans access_users (badge Inactif si en attente, Actif si autorisé immédiatement).",
      "Enregistrement des zones présélectionnées dans user_zone_grants.",
      "Écriture de l'événement USER_CREATED dans le journal d'audit (acteur, IP, horodatage).",
    ],
  },
  {
    id: "autoriser",
    title: "Autoriser un utilisateur",
    badge: "Validation · POST /api/users/[id]/authorize",
    trigger:
      "Bouton « Autoriser » sur une demande En attente, un compte Suspendu/Révoqué (réhabilitation) ou « Ajuster les accès » sur la fiche.",
    fields: [
      { label: "Profil / Rôle attribué", type: "Liste", required: "Oui", rule: "Détermine les permissions et la plage suggérée" },
      { label: "Zones & portes autorisées", type: "Cases à cocher", required: "Oui", rule: "Au moins 1 zone ; badge de criticité affiché" },
      { label: "Plage horaire", type: "Liste", required: "Oui", rule: "Ouvrées, Étendue, 24/7, Visiteur ou Nuit" },
      { label: "Date de début", type: "Date", required: "Oui", rule: "Date d'activation effective" },
      { label: "Date d'expiration", type: "Date", required: "Conditionnel", rule: "Obligatoire pour Visiteur/Prestataire/Stagiaire ; ≥ début" },
      { label: "Motif d'approbation", type: "Zone de texte", required: "Oui", rule: "Min. 5 caractères, conservé dans l'audit" },
      { label: "Émettre un nouveau badge", type: "Case à cocher", required: "Conditionnel", rule: "Proposé automatiquement si l'ancien badge est bloqué" },
      { label: "Notifier l'utilisateur", type: "Case à cocher", required: "Non", rule: "Cochée par défaut" },
    ],
    confirmation: [
      "Modale en 2 temps : saisie du périmètre puis encart récapitulatif explicite (utilisateur, badge, nombre de zones, plage horaire, date de fin).",
      "Si une zone Critique est incluse (et politique active) : case obligatoire « Je confirme avoir vérifié l'habilitation de sécurité pour les zones critiques ».",
      "Bouton principal explicite : « Confirmer l'autorisation ».",
    ],
    messages: {
      success:
        "« Accès autorisé pour [Prénom Nom] : [N] zone(s) activée(s) sur le badge [BDG-XXXX]. »",
      warning:
        "« Accès sensible : vous accordez une zone Critique et/ou un accès 24h/24 – 7j/7. Cette décision sera signalée au journal de sûreté. »",
      error:
        "« Sélectionnez au moins une zone d'accès. » · « La date d'expiration ne peut pas précéder la date de début. » · « Veuillez confirmer l'habilitation pour les zones critiques. »",
      notification:
        "E-mail de confirmation à l'utilisateur listant les zones autorisées, la plage horaire et la date de fin.",
    },
    systemImpact: [
      "Passage du statut à Autorisé, activation du badge (ou génération d'un nouvel UID si l'ancien était bloqué).",
      "Remplacement transactionnel des droits dans user_zone_grants et purge d'une éventuelle suspension.",
      "Écriture de USER_AUTHORIZED (sévérité Validé, ou Vigilance si zone critique) dans audit_logs.",
    ],
  },
  {
    id: "revoquer",
    title: "Révoquer un utilisateur",
    badge: "Action critique · POST /api/users/[id]/revoke",
    trigger:
      "Bouton destructif « Révoquer » (Annuaire, Tableau de bord, Fiche utilisateur). Ouvre une modale d'alerte à confirmation renforcée.",
    fields: [
      { label: "Type de mesure", type: "Radio", required: "Oui", rule: "Révocation définitive ou Suspension temporaire" },
      { label: "Date d'effet", type: "Radio + Date", required: "Oui", rule: "Immédiat (défaut) ou Programmé (date requise)" },
      { label: "Reprise estimée", type: "Date", required: "Conditionnel", rule: "Obligatoire si Suspension temporaire" },
      { label: "Motif de révocation", type: "Liste", required: "Oui", rule: "Fin de contrat, badge perdu/volé, incident, etc." },
      { label: "Justification détaillée", type: "Zone de texte", required: "Oui", rule: "Min. 8 caractères (preuve d'audit)" },
      { label: "Bloquer le badge physique", type: "Case à cocher", required: "Non", rule: "Cochée par défaut (passe le badge à Bloqué)" },
      { label: "Couper les sessions / VPN", type: "Case à cocher", required: "Non", rule: "Cochée par défaut" },
      { label: "Notifier responsable & titulaire", type: "Case à cocher", required: "Non", rule: "Cochée par défaut (décochable en cas d'incident)" },
      { label: "Mot-clé de confirmation", type: "Texte", required: "Oui (si actif)", rule: "Saisir REVOQUER (ou SUSPENDRE)" },
    ],
    confirmation: [
      "Bandeau d'avertissement rouge détaillant les effets immédiats (refus aux lecteurs, retrait des zones, blocage du badge, traçabilité irréversible).",
      "Double verrou : case à cocher d'acceptation d'impact + saisie manuelle du mot-clé « REVOQUER » (ou « SUSPENDRE »). Le bouton rouge reste désactivé tant que les deux ne sont pas validés.",
      "Bouton secondaire « Annuler » mis en sécurité (aucune validation accidentelle par Entrée).",
    ],
    messages: {
      success:
        "« Accès révoqué : le badge [BDG-XXXX] de [Prénom Nom] est bloqué et [N] zone(s) ont été retirée(s). » (ou « Révocation programmée pour le [date]. »)",
      warning:
        "« Effet immédiat : tout passage au lecteur sera refusé dès validation. En cas de badge perdu/volé, une alerte sûreté est enregistrée. »",
      error:
        "« Saisissez exactement REVOQUER pour confirmer. » · « Cet utilisateur est déjà révoqué. » · « Précisez la justification (min. 8 caractères). » · « Action refusée : rôle Auditeur en lecture seule (403). »",
      notification:
        "Alerte au service sûreté et, si cochée, notification au manager et à l'utilisateur (désactivable pour enquête interne).",
    },
    systemImpact: [
      "Si immédiat : statut Révoqué (ou Suspendu), badge passé à Bloqué/Inactif, suppression des user_zone_grants en cas de révocation définitive.",
      "Si programmé : enregistrement de scheduled_revocation_at avec badge maintenu jusqu'à l'échéance.",
      "Refus immédiat au simulateur/lecteur de badge + écriture USER_REVOKED (sévérité Critique) ou USER_SUSPENDED dans audit_logs.",
    ],
  },
];

export const TRANSITION_SPECS: TransitionSpec[] = [
  {
    from: "Nouveau (inexistant)",
    action: "Ajouter (mode par défaut)",
    to: "En attente",
    badgeState: "Inactif",
    condition: "Champs valides, e-mail et UID badge uniques",
  },
  {
    from: "Nouveau (inexistant)",
    action: "Ajouter (autorisation immédiate)",
    to: "Autorisé",
    badgeState: "Actif",
    condition: "≥ 1 zone, justification, confirmation si zone critique",
  },
  {
    from: "En attente",
    action: "Autoriser",
    to: "Autorisé",
    badgeState: "Actif",
    condition: "≥ 1 zone, plage horaire, motif, double contrôle si critique",
  },
  {
    from: "En attente",
    action: "Révoquer (refuser la demande)",
    to: "Révoqué",
    badgeState: "Bloqué / Inactif",
    condition: "Motif + justification + confirmation REVOQUER",
  },
  {
    from: "Autorisé",
    action: "Suspendre temporairement",
    to: "Suspendu",
    badgeState: "Inactif",
    condition: "Date de reprise estimée + motif + confirmation",
  },
  {
    from: "Autorisé / Suspendu",
    action: "Révoquer définitivement",
    to: "Révoqué",
    badgeState: "Bloqué",
    condition: "Motif + justification + mot-clé REVOQUER (zones retirées)",
  },
  {
    from: "Suspendu / Révoqué",
    action: "Ré-autoriser",
    to: "Autorisé",
    badgeState: "Actif (nouvel UID si bloqué)",
    condition: "Nouvelle validation explicite et motif d'audit",
  },
];

export function buildSpecificationsMarkdown(): string {
  const lines: string[] = [];
  lines.push("# Spécifications — Interface d'administration Sentinelle (Contrôle d'accès)");
  lines.push("");
  lines.push("## 1. Liste des pages nécessaires");
  lines.push("");
  lines.push("| Page | Route | Rôle | Éléments affichés | Actions principales | Accès requis |");
  lines.push("| :--- | :--- | :--- | :--- | :--- | :--- |");
  for (const p of PAGE_SPECS) {
    lines.push(
      `| **${p.name}** | \`${p.route}\` | ${p.role} | ${p.elements.join(" ; ")} | ${p.primaryActions} | ${p.requiredAccess} |`
    );
  }
  lines.push("");
  lines.push("## 2. Détail des actions : Ajouter, Autoriser et Révoquer un utilisateur");
  lines.push("");
  lines.push(
    "| Action | Champs du formulaire (type, requis, règle) | Confirmation | Messages (succès / avertissement / erreur / notification) | Effet système & audit |"
  );
  lines.push("| :--- | :--- | :--- | :--- | :--- |");
  for (const a of ACTION_SPECS) {
    const fields = a.fields
      .map((f) => `**${f.label}** (${f.type}, ${f.required}) : ${f.rule}`)
      .join("<br>");
    const conf = a.confirmation.join("<br>");
    const msgs = [
      `**Succès :** ${a.messages.success}`,
      `**Avertissement :** ${a.messages.warning}`,
      `**Erreur :** ${a.messages.error}`,
      `**Notification :** ${a.messages.notification}`,
    ].join("<br>");
    const impact = a.systemImpact.join("<br>");
    lines.push(`| **${a.title}**<br>_${a.trigger}_ | ${fields} | ${conf} | ${msgs} | ${impact} |`);
  }
  lines.push("");
  lines.push("## 3. Matrice des statuts et transitions");
  lines.push("");
  lines.push("| Statut initial | Action | Statut final | État du badge | Condition |");
  lines.push("| :--- | :--- | :--- | :--- | :--- |");
  for (const t of TRANSITION_SPECS) {
    lines.push(`| ${t.from} | ${t.action} | **${t.to}** | ${t.badgeState} | ${t.condition} |`);
  }
  return lines.join("\n");
}
