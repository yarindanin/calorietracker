create extension if not exists "pgcrypto";

create table if not exists public.meals (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  meal_time timestamptz not null,
  image_path text not null,
  image_url text not null,
  food_name text not null,
  calories integer not null check (calories >= 0),
  protein numeric(8,2) not null check (protein >= 0),
  carbs numeric(8,2) not null check (carbs >= 0),
  fat numeric(8,2) not null check (fat >= 0)
);

alter table public.meals enable row level security;

drop policy if exists "Public can read meals" on public.meals;
create policy "Public can read meals"
on public.meals
for select
to anon, authenticated
using (true);

drop policy if exists "Public can insert meals" on public.meals;
create policy "Public can insert meals"
on public.meals
for insert
to anon, authenticated
with check (true);

insert into storage.buckets (id, name, public)
values ('meal-images', 'meal-images', true)
on conflict (id) do nothing;

drop policy if exists "Public can upload meal images" on storage.objects;
create policy "Public can upload meal images"
on storage.objects
for insert
to anon, authenticated
with check (bucket_id = 'meal-images');

drop policy if exists "Public can view meal images" on storage.objects;
create policy "Public can view meal images"
on storage.objects
for select
to anon, authenticated
using (bucket_id = 'meal-images');
