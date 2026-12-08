-- SCP Masters : les rôles d'activité du Discord de la communauté (Habitué, Pilier, Vétéran, Légende).
--  1. prive.discord_activite : les messages comptés de chaque membre (par identifiant Discord) et le dernier palier posé.
--  2. prive.discord_curseurs : pour chaque salon, le dernier message déjà lu (les messages ne sont jamais comptés deux fois).
--  3. Toutes les 15 minutes, pg_cron réveille la fonction Edge « duel » (action discord_activite), qui lit les nouveaux
--     messages avec le bot et pose les rôles (serveur/activite.ts). Les seuils des paliers sont dans ce fichier-là.
-- À exécuter dans le SQL Editor de Supabase, après 20261126090000_discord_grades.sql.

create table if not exists prive.discord_activite (
  discord_id text primary key,
  messages integer not null default 0 check (messages >= 0),
  palier smallint,
  maj timestamptz not null default now()
);
alter table prive.discord_activite enable row level security;

create table if not exists prive.discord_curseurs (
  salon text primary key,
  dernier_id text not null check (dernier_id ~ '^\d+$')
);
alter table prive.discord_curseurs enable row level security;

-- Le début du dernier passage : deux passages ne se chevauchent pas
create table if not exists prive.discord_activite_tour (
  id boolean primary key default true check (id),
  le timestamptz not null
);
alter table prive.discord_activite_tour enable row level security;

-- ---------------------------------------------------------------------------
-- Réservé à la fonction Edge (clé de service)
-- ---------------------------------------------------------------------------

-- Commence un passage : les curseurs des salons, ou null si un passage a commencé il y a moins de deux minutes
create or replace function public.discord_activite_debut() returns jsonb
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  precedent timestamptz;
begin
  select le into precedent from prive.discord_activite_tour where id for update;
  if precedent is not null and precedent > now() - interval '2 minutes' then
    return null;
  end if;
  insert into prive.discord_activite_tour (id, le) values (true, now())
    on conflict (id) do update set le = excluded.le;
  return jsonb_build_object('curseurs',
    coalesce((select jsonb_object_agg(salon, dernier_id) from prive.discord_curseurs), '{}'::jsonb));
end $$;

-- Ajoute les messages comptés ({ "id discord": nombre }), avance les curseurs ({ "id salon": "id message" }),
-- et rend tous les membres comptés avec leur total et le dernier palier posé
create or replace function public.discord_activite_ajouter(p_comptes jsonb, p_curseurs jsonb) returns jsonb
language plpgsql volatile security definer set search_path = public, pg_temp as $$
begin
  insert into prive.discord_activite as a (discord_id, messages)
    select c.key, c.value::int
      from jsonb_each_text(coalesce(p_comptes, '{}'::jsonb)) c
     where c.key ~ '^\d+$' and c.value ~ '^\d+$' and c.value::int > 0
  on conflict (discord_id) do update set messages = a.messages + excluded.messages, maj = now();

  -- Un curseur n'avance que vers des messages plus récents
  insert into prive.discord_curseurs as k (salon, dernier_id)
    select c.key, c.value
      from jsonb_each_text(coalesce(p_curseurs, '{}'::jsonb)) c
     where c.key ~ '^\d+$' and c.value ~ '^\d+$'
  on conflict (salon) do update set dernier_id = excluded.dernier_id
    where k.dernier_id::numeric < excluded.dernier_id::numeric;

  return coalesce((select jsonb_agg(jsonb_build_object('id', discord_id, 'messages', messages, 'palier', palier))
                     from prive.discord_activite), '[]'::jsonb);
end $$;

-- Le palier qui vient d'être posé sur un membre (0 : aucun rôle d'activité)
create or replace function public.discord_activite_palier(p_id text, p_palier int) returns void
language sql volatile security definer set search_path = public, pg_temp as $$
  update prive.discord_activite set palier = p_palier where discord_id = p_id;
$$;

-- /activite : messages comptés d'un membre et son rang
create or replace function public.discord_activite_lire(p_id text) returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object(
      'messages', a.messages,
      'rang', (select count(*) + 1 from prive.discord_activite b where b.messages > a.messages),
      'total', (select count(*) from prive.discord_activite))
    from prive.discord_activite a
   where a.discord_id = p_id;
$$;

revoke execute on function
  public.discord_activite_debut(), public.discord_activite_ajouter(jsonb, jsonb),
  public.discord_activite_palier(text, int), public.discord_activite_lire(text)
from public, anon, authenticated;
grant execute on function
  public.discord_activite_debut(), public.discord_activite_ajouter(jsonb, jsonb),
  public.discord_activite_palier(text, int), public.discord_activite_lire(text)
to service_role;

-- ---------------------------------------------------------------------------
-- Toutes les 15 minutes, pg_net réveille la fonction Edge
-- ---------------------------------------------------------------------------
create or replace function prive.declencher_activite_discord() returns void
language plpgsql volatile as $$
begin
  perform net.http_post(
    url := 'https://mwsoqzrpgghwtiazuios.supabase.co/functions/v1/duel',
    body := '{"action": "discord_activite"}'::jsonb,
    headers := '{"Content-Type": "application/json"}'::jsonb,
    timeout_milliseconds := 60000);
end $$;

do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_net')
     and exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_net;
    create extension if not exists pg_cron;
    perform cron.schedule('scp-masters-discord-activite', '*/15 * * * *', 'select prive.declencher_activite_discord()');
  end if;
exception when others then
  raise notice 'Rôles d''activité Discord non planifiés : %', sqlerrm;
end $$;
