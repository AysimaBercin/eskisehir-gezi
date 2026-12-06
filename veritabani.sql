-- FARK EDER! ESKİŞEHİR: VERİTABANI KURULUMU
-- Supabase panelinde: SQL Editor > New query > bu dosyanın tamamını yapıştır > Run

-- 1) MEKÂNLAR TABLOSU: gençlerin önerileri
create table if not exists public.mekanlar (
  id          bigint generated always as identity primary key,
  created_at  timestamptz not null default now(),
  ad          text not null check (char_length(ad) between 1 and 60),
  tur         text not null check (tur in ('kafe', 'restoran', 'gezi')),
  puan        smallint not null check (puan between 1 and 5),
  yorum       text not null check (char_length(yorum) between 1 and 300),
  isim        text not null default 'anonim' check (char_length(isim) between 1 and 30),
  etiketler   text[] not null default '{}'
              check (etiketler <@ array['priz','wifi','sessiz','ucuz','sohbet','manzara']),
  -- Konum Eskişehir sınırları içinde olmalı
  enlem       double precision not null check (enlem between 39.3 and 40.2),
  boylam      double precision not null check (boylam between 29.8 and 32.0),
  oy          integer not null default 0
);

-- 2) OYLAR TABLOSU: her tarayıcı bir yere bir kez oy verebilsin
create table if not exists public.oylar (
  mekan_id    bigint not null references public.mekanlar(id) on delete cascade,
  oylayan     uuid not null,
  created_at  timestamptz not null default now(),
  primary key (mekan_id, oylayan)
);

-- 3) Oy verilince mekânın oy sayısını otomatik 1 artır
create or replace function public.oy_sayisini_artir()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.mekanlar set oy = oy + 1 where id = new.mekan_id;
  return new;
end;
$$;

drop trigger if exists oy_eklenince on public.oylar;
create trigger oy_eklenince
  after insert on public.oylar
  for each row execute function public.oy_sayisini_artir();

-- 4) GÜVENLİK KURALLARI (Row Level Security)
-- Ziyaretçiler: önerileri okuyabilir, yeni öneri ekleyebilir, oy verebilir.
-- Kimse başkasının önerisini değiştiremez ya da silemez. Oy sayısını elle değiştiremez.
alter table public.mekanlar enable row level security;
alter table public.oylar   enable row level security;

drop policy if exists "herkes okuyabilir" on public.mekanlar;
create policy "herkes okuyabilir" on public.mekanlar
  for select to anon, authenticated using (true);

drop policy if exists "herkes oneri ekleyebilir" on public.mekanlar;
create policy "herkes oneri ekleyebilir" on public.mekanlar
  for insert to anon, authenticated with check (oy = 0);

drop policy if exists "herkes oy verebilir" on public.oylar;
create policy "herkes oy verebilir" on public.oylar
  for insert to anon, authenticated with check (true);

-- Tablolara erişim izinleri
grant select, insert on public.mekanlar to anon, authenticated;
grant insert on public.oylar to anon, authenticated;

-- 5) BAŞLANGIÇ ÖNERİLERİ (sitede boş görünmesin diye; istersen sonra silebilirsin)
insert into public.mekanlar (ad, tur, puan, yorum, isim, etiketler, enlem, boylam)
select * from (values
  ('Odunpazarı Evleri', 'gezi', 5, 'Renkli tarihi evler, yürüyüş için çok güzel.', 'fark_eder', array['manzara','sohbet'], 39.7637, 30.5256),
  ('Sazova Parkı',      'gezi', 4, 'Masal şatosu ve geniş yeşil alan, piknik için ideal.', 'fark_eder', array['manzara','ucuz'], 39.7630, 30.4580)
) as v(ad, tur, puan, yorum, isim, etiketler, enlem, boylam)
where not exists (select 1 from public.mekanlar);
