-- Hanya untuk database yang dibuat dari schema.sql versi lama (sebelum fitur penguncian login).
-- schema.sql terbaru sudah memuat kolom ini. Aman dijalankan berulang.
alter table users add column if not exists failed_logins int not null default 0;
alter table users add column if not exists locked_until timestamptz;
