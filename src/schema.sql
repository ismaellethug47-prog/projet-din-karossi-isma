create table if not exists themes (
  id serial primary key,
  slug text not null unique,
  titre text not null,
  description text not null default '',
  illustration text not null default 'arches',
  position int not null default 0,
  drive_id text unique,
  cree_le timestamptz not null default now()
);

create table if not exists comptes (
  id serial primary key,
  prenom text not null,
  email text not null unique,
  mot_de_passe text not null,
  role text not null default 'visiteur' check (role in ('visiteur', 'admin')),
  cree_le timestamptz not null default now()
);

create table if not exists sessions (
  empreinte text primary key,
  compte_id int not null references comptes on delete cascade,
  expire_le timestamptz not null
);

-- Liens à usage unique : invitation d'un admin ou nouveau mot de passe.
create table if not exists liens (
  empreinte text primary key,
  email text not null,
  usage text not null check (usage in ('admin', 'mot_de_passe')),
  expire_le timestamptz not null
);

create table if not exists ressources (
  id serial primary key,
  titre text not null,
  description text not null default '',
  categorie text not null check (categorie in ('preche', 'recitation', 'tarawih', 'explication', 'lecture')),
  theme_id int references themes on delete set null,
  format text not null check (format in ('audio', 'pdf', 'texte')),
  auteur text not null default '',
  source text not null default '',
  texte text not null default '',
  duree int,
  drive_id text unique,
  fichier_cle text unique,
  fichier_type text,
  fichier_octets bigint not null default 0,
  recherche text not null default '',
  -- Vide : brouillon. Date future : publication programmée.
  publie_le timestamptz,
  cree_le timestamptz not null default now()
);
create index if not exists ressources_publie on ressources (publie_le desc);

create table if not exists quiz (
  id serial primary key,
  titre text not null,
  description text not null default '',
  theme_id int references themes on delete set null,
  recherche text not null default '',
  publie_le timestamptz,
  cree_le timestamptz not null default now()
);

-- choix : [{"texte": "...", "juste": true}, ...]
create table if not exists questions (
  id serial primary key,
  quiz_id int not null references quiz on delete cascade,
  position int not null,
  enonce text not null,
  choix jsonb not null,
  explication text not null default '',
  source text not null default ''
);
create index if not exists questions_quiz on questions (quiz_id, position);

create table if not exists quiz_ressources (
  quiz_id int not null references quiz on delete cascade,
  ressource_id int not null references ressources on delete cascade,
  primary key (quiz_id, ressource_id)
);

create table if not exists scores (
  id serial primary key,
  compte_id int not null references comptes on delete cascade,
  quiz_id int not null references quiz on delete cascade,
  points int not null,
  total int not null,
  fait_le timestamptz not null default now()
);
create index if not exists scores_compte on scores (compte_id, fait_le desc);

create table if not exists messages (
  id serial primary key,
  compte_id int references comptes on delete cascade,
  nom text not null default '',
  contact text not null default '',
  texte text not null,
  reponse text,
  repondu_le timestamptz,
  lu boolean not null default false,
  cree_le timestamptz not null default now()
);

create table if not exists reglages (
  cle text primary key,
  valeur text not null
);

-- Fichiers envoyés vers R2 mais pas encore rattachés à un contenu.
create table if not exists envois (
  cle text primary key,
  octets bigint not null,
  cree_le timestamptz not null default now()
);
