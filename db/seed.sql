-- MejaQR · data contoh kafe "Kopi Senja" (UNTUK UJI COBA, jangan dipakai di database kafe sungguhan).
-- Jalankan SETELAH schema.sql. Supabase: SQL Editor > tempel > Run.

with cafe as (
  insert into cafes (name, slug, primary_color, open_time, close_time)
  values ('Kopi Senja', 'kopi-senja', '#B4491F', '08:00', '22:00')
  returning id
),
cats as (
  insert into categories (cafe_id, name, sort_order)
  select cafe.id, v.name, v.ord from cafe,
    (values ('Kopi', 1), ('Non-Kopi', 2), ('Makanan Berat', 3), ('Snack', 4)) as v(name, ord)
  returning id, cafe_id, name
),
items as (
  insert into menu_items (cafe_id, category_id, name, description, price, badge, is_available, sort_order)
  select c.cafe_id, c.id, v.name, v.descr, v.price, v.badge, v.avail, v.ord
  from cats c join (values
    ('Kopi',          'Kopi Susu Gula Aren', 'Espresso, susu segar, gula aren cair.',            22000, 'Best Seller', true,  1),
    ('Kopi',          'Es Americano',        'Double shot espresso dengan air dan es batu.',      18000, null,          true,  2),
    ('Kopi',          'V60 Single Origin',   'Seduh manual, biji pilihan barista hari ini.',      28000, null,          true,  3),
    ('Kopi',          'Cappuccino',          'Espresso dengan susu steam dan busa tebal.',        24000, null,          false, 4),
    ('Non-Kopi',      'Matcha Latte',        'Matcha Jepang dengan susu segar.',                  26000, 'Baru',        true,  1),
    ('Non-Kopi',      'Teh Tarik',           'Teh pekat, susu kental manis, ditarik hangat.',     20000, null,          true,  2),
    ('Non-Kopi',      'Cokelat Dingin',      'Cokelat batangan lumer dengan susu dingin.',        24000, null,          true,  3),
    ('Makanan Berat', 'Nasi Goreng Kampung', 'Telur mata sapi, ayam suwir, kerupuk, acar.',       32000, 'Best Seller', true,  1),
    ('Makanan Berat', 'Mie Goreng Telur',    'Mie kuning, sayur, telur, bawang goreng.',          28000, null,          true,  2),
    ('Makanan Berat', 'Ayam Geprek Sambal',  'Ayam krispi, sambal bawang, nasi putih.',           30000, null,          true,  3),
    ('Snack',         'Pisang Goreng Keju',  'Pisang kepok goreng dengan parutan keju dan susu.', 18000, null,          true,  1),
    ('Snack',         'Roti Bakar Cokelat',  'Roti tebal, selai cokelat, taburan kacang.',        16000, null,          true,  2),
    ('Snack',         'Kentang Goreng',      'Kentang goreng renyah dengan saus sambal.',         17000, null,          true,  3)
  ) as v(cat, name, descr, price, badge, avail, ord) on v.cat = c.name
  returning id, name
),
groups as (
  insert into option_groups (menu_item_id, name, is_required, max_select, sort_order)
  select i.id, g.name, g.req, g.mx, g.ord
  from items i
  cross join (values ('Pilihan Gula', true, 1, 1), ('Pilihan Suhu', true, 1, 2), ('Tambahan', false, 3, 3)) as g(name, req, mx, ord)
  where i.name in ('Kopi Susu Gula Aren', 'Es Americano', 'Cappuccino', 'Matcha Latte', 'Teh Tarik', 'Cokelat Dingin')
  returning id, name
),
opts as (
  insert into options (option_group_id, name, extra_price, sort_order)
  select g.id, o.name, o.price, o.ord
  from groups g join (values
    ('Pilihan Gula', 'Normal',     0,    1), ('Pilihan Gula', 'Less Sugar', 0, 2), ('Pilihan Gula', 'Tanpa Gula', 0, 3),
    ('Pilihan Suhu', 'Dingin',     0,    1), ('Pilihan Suhu', 'Panas',      0, 2),
    ('Tambahan',     'Extra Shot', 5000, 1), ('Tambahan',     'Oat Milk',   8000, 2), ('Tambahan', 'Boba', 6000, 3)
  ) as o(grp, name, price, ord) on o.grp = g.name
  returning 1
)
insert into tables (cafe_id, table_number)
select cafe.id, lpad(n::text, 2, '0') from cafe, generate_series(1, 10) n;

-- Akun admin dibuat lewat skrip (kata sandi di-hash bcrypt):
--   npm run create-admin -- email@kamu.com "PasswordKuat123" "Nama Pemilik"
