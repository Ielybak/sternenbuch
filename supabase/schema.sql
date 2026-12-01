-- Schéma Supabase pour Lenas Sternenbuch. À coller une fois dans Supabase > SQL Editor > Run.

create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  email text not null,
  first_name text not null,
  birth_date date not null,
  birth_time time,
  place text, country text, lat double precision, lon double precision, tz text,
  concern text, sun text, moon text, ascendant text,
  newsletter boolean not null default false,
  utm jsonb
);
create index if not exists leads_email_idx on public.leads (email);

create table if not exists public.orders (
  id uuid primary key,
  created_at timestamptz not null default now(),
  status text not null default 'pending'
    check (status in ('pending','paid','generating','delivered','failed','payment_failed','refunded')),
  email text not null,
  first_name text not null,
  birth_date date not null,
  birth_time time,
  place text, country text, lat double precision not null, lon double precision not null, tz text,
  concern text,
  partner jsonb,
  gift boolean not null default false,
  gift_code text unique,
  gift_redeemed_at timestamptz,
  gift_from uuid references public.orders(id),
  amount integer not null default 0,
  amount_paid integer,
  waiver_at timestamptz,
  stripe_session_id text,
  paid_at timestamptz,
  delivered_at timestamptz,
  pdf_path text,
  lead_id uuid references public.leads(id),
  utm jsonb
);
-- 2026-12 : comment Lena s'adresse à la personne (w | m | n) et situation amoureuse du quiz.
-- Tant que ces colonnes n'existent pas, le site range ces deux valeurs dans utm (voir insertOrder).
alter table public.orders add column if not exists anrede text check (anrede in ('w','m','n'));
alter table public.orders add column if not exists relation text;

create index if not exists orders_status_idx on public.orders (status);

-- Accès uniquement par la clé service (serveur et worker). Aucun accès public.
alter table public.leads enable row level security;
alter table public.orders enable row level security;

-- Stockage privé des PDF (liens signés de 30 jours).
insert into storage.buckets (id, name, public) values ('books', 'books', false)
on conflict (id) do nothing;
