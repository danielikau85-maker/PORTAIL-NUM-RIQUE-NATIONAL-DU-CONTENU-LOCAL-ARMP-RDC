# Documentation Technique & Gouvernance
## Portail Numérique National du Contenu Local – ARMP RDC

### 1. Périmètre & positionnement institutionnel
- Service spécialisé rattaché à l'écosystème numérique de l'ARMP (ne remplace pas la passation des marchés publics et ne duplique pas ARMP INTEGRALE RDC).
- Déclarant principal : **institution publique contractante**, **par contrat** (marché public ou contrat PPP).
- Certification ARMP : **aucune certification automatique** ; instruction, contrôle et décision motivée d'une autorité habilitée requis, **sous réserve de validation juridique**.
- Articulation ARMP / ARSP et quotas sectoriels : paramétrables dans la table `regulatory_rules` avec indicateur `is_legal_validated`.

### 2. Architecture technique
- **Frontend** : React 19, TypeScript, Vite, Tailwind CSS v4, Recharts.
- **Backend** : Express (`server.ts`, Node.js ESM), validation `zod`, vérification cryptographique des jetons Firebase ID (`firebase-admin`).
- **Base de données** : PostgreSQL (Cloud SQL Developer Edition, Drizzle ORM) — 30 tables relationnelles couvrant les 26 provinces de la RDC, secteurs, RBAC/ABAC, entreprises, institutions, contrats, dossiers, déclarations, engagements, fournisseurs, sous-traitants, effectifs, formations, pièces justificatives (empreinte SHA-256), instruction, inspections, décisions, certifications, événements TRACK, notifications, audit, règles réglementaires, opportunités, publications et messages d'assistance.
- **Authentification** : Firebase Authentication (Google Sign-In) + synchronisation atomique `users` par `uid` et contrôle RBAC/ABAC côté serveur.

### 3. Sécurité vérifiée
- Contrôle d'accès et isolation des organisations/dossiers sur chaque route backend (`/api/cases`, `/api/companies`, `/api/documents`, `/api/admin/*`).
- Requêtes SQL paramétrées via Drizzle ORM.
- Projection publique stricte : le Registre public ne publie ni NIF, ni ID Nat, ni RCCM ; TRACK public ne publie ni données nominatives, ni montants confidentiels, ni observations internes.
- Journal d'audit (`audit_logs`) sur les actions sensibles (inscription, vérification, ouverture de dossier, déclaration, contrôle, décision, certification, modification des rôles et règles).
- Pièces justificatives limitées aux formats sûrs (PDF, PNG, JPEG, TXT, CSV ; max 1,5 Mo) avec en-tête `X-Content-Type-Options: nosniff` et téléchargement forcé (`attachment`).

### 4. Interopérabilité future (SIGMAP)
- Champ `sigmap_ref_code` présent sur `institutions`. Aucune connexion réelle ni identifiant non autorisé n'est simulé.
- L'intégration effective nécessitera un protocole d'échange institutionnel validé, un compte de service dédié et une autorisation écrite de l'ARMP.

### 5. Déploiement, sauvegarde et continuité
- Compilation : `npm run build` ; exécution : `npm start` (`tsx server.ts` sur port `3000`).
- Variables d'environnement requises côté serveur : `SQL_HOST`, `SQL_USER`, `SQL_PASSWORD`, `SQL_DB_NAME`, `SQL_ADMIN_USER`, `SQL_ADMIN_PASSWORD` (dev/migrations uniquement), `ARMP_BOOTSTRAP_ADMIN_EMAILS`.
- Réversibilité : schéma PostgreSQL standard portable sur tout hébergement souverain ou cloud compatible PostgreSQL 15+.
