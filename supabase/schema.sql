-- CreditWise AI: run once in the SQL Editor of a dedicated Supabase project.
-- Safe to rerun for this schema; does not delete records.
create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  date date not null,
  amount numeric(12,2) not null check (amount > 0),
  category text not null check (category in ('Food','Travel','Shopping','Recharge','Bills','Health','Other')),
  description text not null default '' check (char_length(description) <= 300),
  method text not null default 'Other' check (char_length(method) <= 60),
  created_at timestamptz not null default now()
);
create index if not exists expenses_user_date_idx on public.expenses(user_id,date desc,id);
alter table public.expenses enable row level security;
revoke all on public.expenses from anon, public;
grant select,insert,update,delete on public.expenses to authenticated;
drop policy if exists "Own expenses select" on public.expenses;
drop policy if exists "Own expenses insert" on public.expenses;
drop policy if exists "Own expenses update" on public.expenses;
drop policy if exists "Own expenses delete" on public.expenses;
create policy "Own expenses select" on public.expenses for select to authenticated using ((select auth.uid()) = user_id);
create policy "Own expenses insert" on public.expenses for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Own expenses update" on public.expenses for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Own expenses delete" on public.expenses for delete to authenticated using ((select auth.uid()) = user_id);
