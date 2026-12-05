create table if not exists public.loyalty_cards (
  code text primary key check (code ~ '^FC-[0-9A-F]{24}$'),
  cuts_to_next smallint not null default 0 check (cuts_to_next between 0 and 4),
  free_cuts_available integer not null default 0 check (free_cuts_available >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.loyalty_card_creation_limits (
  ip_hash text primary key,
  window_started_at timestamptz not null default now(),
  cards_created smallint not null default 0 check (cards_created between 0 and 10)
);
