-- Run once in your existing CreditWise Supabase project, before deploying V3.
-- Safe to rerun; preserves existing expenses and account data.
begin;
alter table public.expenses drop constraint if exists expenses_category_check;
alter table public.expenses add constraint expenses_category_check check (category in ('Food','Travel','Shopping','Recharge','Bills','Health','Tea & Snacks','Fuel','Other'));
alter table public.expenses add column if not exists import_key text;
create unique index if not exists expenses_user_import_key_idx on public.expenses(user_id,import_key);
create table if not exists public.merchant_memory (
 user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 merchant_key text not null check (char_length(merchant_key) between 1 and 180),
 category text not null check (category in ('Food','Travel','Shopping','Recharge','Bills','Health','Tea & Snacks','Fuel','Other')),
 primary key(user_id,merchant_key)
);
alter table public.merchant_memory enable row level security;
revoke all on public.merchant_memory from anon, public;
grant select,insert,update,delete on public.merchant_memory to authenticated;
drop policy if exists "Own merchant memory" on public.merchant_memory;
create policy "Own merchant memory" on public.merchant_memory for all to authenticated using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
commit;
