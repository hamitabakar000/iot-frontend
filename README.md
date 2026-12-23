# Sentinelle — contrôle d’accès par reconnaissance faciale

Projet IoT Technology and Security · Interface d’administration

## Présenter la maquette

Ouvrir [demo.html](./public/demo.html) dans un navigateur. Aucune installation, connexion Internet ou base de données nécessaire. Pour partager la maquette, conserver ensemble les trois fichiers du dossier [public](./public/).

1. **Tableau de bord** : consulter les passages des sept derniers jours et l’état de la porte simulée.
2. **Utilisateurs** : ajouter une personne fictive. Son compte est en attente. Cliquer sur **Autoriser** et confirmer.
3. **Tableau de bord → Simuler un passage** : sélectionner cette personne. La porte s’ouvre quatre secondes, puis se verrouille.
4. Révoquer son accès et répéter le passage. La porte reste verrouillée. Tester aussi « Visage inconnu ».
5. **Historique des accès** : rechercher le nom et comparer les deux décisions horodatées. La révocation ne modifie pas les passages antérieurs.

Les données de la maquette restent en mémoire et sont réinitialisées au rechargement. Aucune image n’est collectée. Le choix du visage remplace la reconnaissance pour cette démonstration.

## Application Next.js existante

La maquette est indépendante des API. Avec Node.js et npm, installer les dépendances avec `npm install`, puis lancer `npm run dev`. Sans `DATABASE_URL`, l’accueil est redirigé en interne vers la maquette. Les autres pages serveur exigent PostgreSQL.

Pour retrouver l’accueil connecté, définir `DATABASE_URL` dans `.env.local` vers une base préparée selon le [schéma Drizzle](./src/db/schema.ts), puis redémarrer Next.js. La maquette reste accessible sur `/demo.html`. Ne pas versionner les identifiants.

## Démonstration matérielle à intégrer

Le Raspberry Pi devra identifier la personne via la caméra et vérifier ses droits côté serveur. L’Arduino commandera le verrou. L’interface devra afficher la décision enregistrée et distinguer la commande d’ouverture de l’état physique confirmé. Le navigateur ne doit pas décider seul d’un accès réel.
