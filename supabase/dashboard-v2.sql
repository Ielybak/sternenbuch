-- Tableau de bord v2 (2026-12-03) : connexions automatiques des outils.
-- À coller une fois dans Supabase > SQL Editor > Run, après dashboard.sql. Idempotent.

-- 1. Relevés quotidiens des soldes d'outils (crédits KIE, caractères ElevenLabs…), écrits par /api/cron/daily.
create table if not exists public.tool_balances (
  id bigserial primary key,
  captured_at timestamptz not null default now(),
  tool text not null,            -- kie | elevenlabs
  balance numeric,               -- ce qui reste (crédits KIE, caractères ElevenLabs)
  used numeric,                  -- ce qui est consommé sur la période d'abonnement
  quota numeric,                 -- plafond de la période d'abonnement
  unit text,                     -- credits | characters
  resets_at timestamptz,
  raw jsonb
);
create index if not exists tool_balances_tool_idx on public.tool_balances (tool, captured_at desc);

-- 2. Abonnements fixes : saisis une fois, la dépense du mois s'ajoute toute seule au jour de facturation.
create table if not exists public.subscriptions (
  id bigserial primary key,
  created_at timestamptz not null default now(),
  name text not null,
  category text not null,        -- elevenlabs, sunra, gpt, gemini, vercel, domaine, autre
  amount numeric(10,2) not null default 0,
  currency text not null default 'eur',   -- eur | usd
  period text not null default 'month',   -- month | year
  billing_day int not null default 1,
  billing_month int,             -- pour period = year
  active boolean not null default true
);

alter table public.tool_balances enable row level security;
alter table public.subscriptions enable row level security;

-- Point de départ KIE : solde relevé le 2/12/2026 vers minuit (4 632 crédits), pour compter la consommation depuis le début du suivi.
insert into public.tool_balances (captured_at, tool, balance, unit, raw)
select '2026-12-02T00:00:00+01:00', 'kie', 4632, 'credits', '{"source":"relevé manuel"}'::jsonb
where not exists (select 1 from public.tool_balances where tool = 'kie');

-- Abonnements connus, montants à confirmer dans /admin/depenses (0 = pas encore renseigné, rien n'est compté).
insert into public.subscriptions (name, category, amount, currency, billing_day)
select v.name, v.category, 0, v.currency, 1
from (values ('ElevenLabs', 'elevenlabs', 'usd'), ('Sunra', 'sunra', 'usd'), ('ChatGPT', 'gpt', 'eur'), ('Gemini', 'gemini', 'eur'), ('Vercel', 'vercel', 'usd'), ('Domaine lenas-sternenbuch.de', 'domaine', 'eur'))
  as v(name, category, currency)
where not exists (select 1 from public.subscriptions);
