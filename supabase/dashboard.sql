-- Tableau de bord business (2026-12). À coller une fois dans Supabase > SQL Editor > Run.
-- Idempotent : peut être relancé sans risque. Accès uniquement par la clé service (RLS sans policy).

-- 1. Mesure d'audience maison, sans cookie ni donnée personnelle (pas d'IP, pas d'e-mail).
--    session = identifiant aléatoire gardé en mémoire de l'onglet (rien n'est écrit sur l'appareil).
create table if not exists public.events (
  id bigserial primary key,
  ts timestamptz not null default now(),
  name text not null,            -- page_view, quiz_view, quiz_step, lead, checkout_start, purchase
  session text not null,
  path text,
  step text,                     -- étape du quiz pour quiz_step
  source text,                   -- tiktok | youtube | instagram | google | direct | autre domaine
  medium text, campaign text, content text,
  device text,                   -- mobile | desktop
  country text
);
create index if not exists events_ts_idx on public.events (ts);
create index if not exists events_name_ts_idx on public.events (name, ts);

-- 2. Dépenses : saisies à la main dans /admin, ou écrites par le moteur (coût API Claude par livre).
create table if not exists public.costs (
  id bigserial primary key,
  created_at timestamptz not null default now(),
  spent_on date not null default current_date,
  category text not null,        -- claude_api, kie, elevenlabs, sunra, vercel, domaine, pub, autre
  label text,
  amount_eur numeric(10,2),
  amount_usd numeric(10,4),
  order_id uuid,
  source text not null default 'manual'
);
create index if not exists costs_spent_on_idx on public.costs (spent_on);

-- 3. Contenus publiés (TikTok, YouTube Shorts) et relevés de leurs stats dans le temps.
create table if not exists public.social_posts (
  platform text not null,        -- tiktok | youtube
  post_id text not null,
  published_at timestamptz,
  title text,
  kind text,                     -- video | ad | carousel
  tag text,                      -- ex. AD01, B3_05
  angle text,                    -- angle testé (pubs)
  url text,
  primary key (platform, post_id)
);
create table if not exists public.social_snapshots (
  id bigserial primary key,
  captured_at timestamptz not null default now(),
  platform text not null,
  post_id text not null,
  views integer, likes integer, comments integer, shares integer, saves integer,
  avg_watch_s numeric(6,2),
  full_watch_pct numeric(5,2),
  retention_2s_pct numeric(5,2),
  profile_visits integer,
  new_followers integer,
  reward_eur numeric(10,2)
);
create index if not exists social_snapshots_post_idx on public.social_snapshots (platform, post_id, captured_at desc);

-- 4. Relevés du compte (abonnés, revenus Creator Rewards cumulés…).
create table if not exists public.account_snapshots (
  id bigserial primary key,
  captured_at timestamptz not null default now(),
  platform text not null,
  followers integer,
  views_7d integer,
  profile_views_7d integer,
  reward_total_eur numeric(10,2)  -- revenu Creator Rewards / YouTube cumulé à la date du relevé
);

-- 5. Rapports de la boucle d'analyse (tous les 2 jours) et itérations proposées.
create table if not exists public.reports (
  id bigserial primary key,
  created_at timestamptz not null default now(),
  title text not null,
  summary text,
  body_md text,
  iterations jsonb not null default '[]'::jsonb  -- [{ "text": "...", "status": "todo|done|dropped" }]
);

alter table public.events enable row level security;
alter table public.costs enable row level security;
alter table public.social_posts enable row level security;
alter table public.social_snapshots enable row level security;
alter table public.account_snapshots enable row level security;
alter table public.reports enable row level security;
