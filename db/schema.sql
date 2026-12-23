-- MejaQR · Skema PostgreSQL (Supabase atau Postgres biasa)
-- Supabase: SQL Editor > New query > tempel seluruh isi file ini > Run.
-- Aman dijalankan di database kosong. Ke-12 tabel dilindungi RLS (lihat bagian akhir).

-- ============ TABEL ============
create table cafes (
  id            uuid primary key default gen_random_uuid(),
  name          varchar(100) not null,
  slug          varchar(60)  not null unique check (slug ~ '^[a-z0-9-]+$'),
  logo_url      text,
  primary_color varchar(7)   not null default '#B4491F' check (primary_color ~ '^#[0-9A-Fa-f]{6}$'),
  currency      varchar(3)   not null default 'IDR',
  timezone      varchar(50)  not null default 'Asia/Jakarta',
  open_time     time,
  close_time    time,
  is_active     boolean      not null default true,
  created_at    timestamptz  not null default now()
);

-- Profil staf (kata sandi di-hash bcrypt oleh aplikasi; ini BUKAN auth.users milik Supabase)
create table users (
  id            uuid primary key default gen_random_uuid(),
  cafe_id       uuid not null references cafes(id) on delete cascade,
  name          varchar(100) not null,
  email         varchar(150) not null,
  password_hash varchar(255) not null,
  role          text not null default 'staff' check (role in ('owner', 'staff')),
  failed_logins int not null default 0,
  locked_until  timestamptz,
  created_at    timestamptz not null default now()
);
create unique index uq_users_email on users (lower(email));

create table categories (
  id         uuid primary key default gen_random_uuid(),
  cafe_id    uuid not null references cafes(id) on delete cascade,
  name       varchar(60) not null,
  sort_order int not null default 0,
  is_active  boolean not null default true
);
create unique index uq_categories_name on categories (cafe_id, lower(name));

create table menu_items (
  id           uuid primary key default gen_random_uuid(),
  cafe_id      uuid not null references cafes(id) on delete cascade,
  category_id  uuid not null references categories(id) on delete restrict,
  name         varchar(120) not null,
  description  text,
  price        int not null check (price >= 0),
  image_url    text,
  badge        varchar(30),
  is_available boolean not null default true,
  sort_order   int not null default 0,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create table option_groups (
  id           uuid primary key default gen_random_uuid(),
  menu_item_id uuid not null references menu_items(id) on delete cascade,
  name         varchar(60) not null,
  is_required  boolean not null default false,
  max_select   int not null default 1 check (max_select >= 1),
  sort_order   int not null default 0
);

create table options (
  id              uuid primary key default gen_random_uuid(),
  option_group_id uuid not null references option_groups(id) on delete cascade,
  name            varchar(60) not null,
  extra_price     int not null default 0 check (extra_price >= 0),
  is_available    boolean not null default true,
  sort_order      int not null default 0
);

create table tables (
  id           uuid primary key default gen_random_uuid(),
  cafe_id      uuid not null references cafes(id) on delete cascade,
  table_number varchar(10) not null,
  qr_token     varchar(64) not null unique default replace(gen_random_uuid()::text, '-', ''),
  is_active    boolean not null default true
);
create unique index uq_tables_number on tables (cafe_id, lower(table_number));

create table orders (
  id             uuid primary key default gen_random_uuid(),
  cafe_id        uuid not null references cafes(id) on delete cascade,
  table_id       uuid not null references tables(id) on delete restrict,
  order_code     varchar(10) not null,
  customer_name  varchar(60),
  status         text not null default 'received' check (status in ('received', 'preparing', 'ready', 'completed', 'cancelled')),
  payment_status text not null default 'unpaid' check (payment_status in ('unpaid', 'paid')),
  payment_method varchar(20),
  subtotal       int not null default 0 check (subtotal >= 0),
  note           text,
  created_at     timestamptz not null default now(),
  ready_at       timestamptz,
  completed_at   timestamptz
);

create table order_items (
  id           uuid primary key default gen_random_uuid(),
  order_id     uuid not null references orders(id) on delete cascade,
  menu_item_id uuid not null references menu_items(id) on delete restrict,
  item_name    varchar(120) not null,   -- snapshot nama
  unit_price   int not null,            -- snapshot harga (sudah termasuk opsi)
  quantity     int not null check (quantity between 1 and 50),
  item_note    text
);

create table order_item_options (
  id            uuid primary key default gen_random_uuid(),
  order_item_id uuid not null references order_items(id) on delete cascade,
  option_id     uuid references options(id) on delete set null,
  option_name   varchar(60) not null,   -- snapshot
  extra_price   int not null default 0  -- snapshot
);

create table order_status_logs (
  id         uuid primary key default gen_random_uuid(),
  order_id   uuid not null references orders(id) on delete cascade,
  status     text not null check (status in ('received', 'preparing', 'ready', 'completed', 'cancelled')),
  changed_by uuid references users(id) on delete set null,
  created_at timestamptz not null default now()
);

-- Penghitung nomor antrean harian per kafe
create table order_counters (
  cafe_id     uuid not null references cafes(id) on delete cascade,
  day         date not null,
  last_number int  not null default 0,
  primary key (cafe_id, day)
);

-- ============ INDEKS ============
create index idx_users_cafe         on users(cafe_id);
create index idx_categories_cafe    on categories(cafe_id, sort_order);
create index idx_menu_cafe_category on menu_items(cafe_id, category_id);
create index idx_option_groups_item on option_groups(menu_item_id);
create index idx_options_group      on options(option_group_id);
create index idx_orders_board       on orders(cafe_id, status, created_at desc);
create index idx_orders_table       on orders(table_id);
create index idx_orders_table_time  on orders(table_id, created_at desc);
create index idx_order_items_order  on order_items(order_id);
create index idx_order_item_options on order_item_options(order_item_id);
create index idx_status_logs_order  on order_status_logs(order_id);

-- ============ KEAMANAN (PENTING UNTUK SUPABASE) ============
-- Supabase otomatis membuka REST API untuk semua tabel di schema public lewat kunci "anon" yang bersifat publik.
-- Aplikasi ini TIDAK memakai API itu: ia terhubung langsung ke Postgres dari server. Maka:
--   1) RLS diaktifkan tanpa satu pun policy  -> peran anon/authenticated tidak bisa membaca atau menulis apa pun
--   2) hak akses peran anon/authenticated dicabut sepenuhnya (lapis kedua)
-- Peran koneksi aplikasi (postgres) tetap berfungsi normal karena melewati RLS.
alter table cafes              enable row level security;
alter table users              enable row level security;
alter table categories         enable row level security;
alter table menu_items         enable row level security;
alter table option_groups      enable row level security;
alter table options            enable row level security;
alter table tables             enable row level security;
alter table orders             enable row level security;
alter table order_items        enable row level security;
alter table order_item_options enable row level security;
alter table order_status_logs  enable row level security;
alter table order_counters     enable row level security;

do $$
declare r text;
begin
  foreach r in array array['anon', 'authenticated'] loop
    if exists (select 1 from pg_roles where rolname = r) then
      execute format('revoke all on all tables in schema public from %I', r);
      execute format('revoke all on all sequences in schema public from %I', r);
      execute format('revoke all on all functions in schema public from %I', r);
      execute format('alter default privileges in schema public revoke all on tables from %I', r);
    end if;
  end loop;
end $$;
