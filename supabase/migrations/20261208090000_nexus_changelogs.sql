-- Changelogs automatiques des jeux de Nexus (hors SCP Master, qui publie déjà ses notes lui-même).
--
-- Toutes les 5 minutes, pg_net relit la page d'accueil de chaque jeu et son /changelog.json.
-- Quand l'une des deux a changé et ne bouge plus depuis 20 minutes (une série de déploiements
-- rapprochés ne donne qu'un message), un message part dans le salon changelog du jeu :
--   * les versions de /changelog.json pas encore publiées, s'il y en a ;
--   * sinon « nouvelle version en ligne », au plus une fois toutes les 12 heures par jeu.
-- Au premier passage, l'état actuel de chaque site sert de point de départ : rien n'est publié.
--
-- /changelog.json, servi à la racine du site, la version la plus récente d'abord :
--   { "versions": [ { "id": "2026-12-08", "titre": "Les forges runiques", "points": ["…", "…"] } ] }
-- (une simple liste de versions est acceptée aussi ; sans "id", c'est la date ou le titre qui en sert).
--
-- Les adresses des webhooks Discord sont des secrets : elles ne sont pas dans ce fichier.
-- Elles se posent à part, dans l'éditeur SQL : update prive.nexus_jeux set webhook = '…' where slug = '…';
-- Un jeu sans webhook est surveillé mais rien n'est publié pour lui.

create schema if not exists prive;

create table if not exists prive.nexus_jeux (
  slug text primary key,
  nom text not null,
  emoji text not null default '🎮',
  url text not null,
  couleur int not null default 5793266,
  webhook text,
  actif boolean not null default true,
  -- état de la surveillance
  empreinte text,
  empreinte_depuis timestamptz,
  empreinte_publiee text,
  notes jsonb,
  notes_publiees text[] not null default '{}',
  dernier_generique timestamptz,
  derniere_publication timestamptz,
  req_page bigint,
  req_notes bigint,
  req_depuis timestamptz,
  constraint nexus_jeux_url check (url ~ '^https://[a-z0-9.-]+$'),
  constraint nexus_jeux_webhook check (webhook is null or webhook ~ '^https://(discord\.com|discordapp\.com)/api/webhooks/\d+/[A-Za-z0-9_-]+$')
);
alter table prive.nexus_jeux enable row level security;
revoke all on prive.nexus_jeux from public, anon, authenticated;

insert into prive.nexus_jeux (slug, nom, emoji, url, couleur) values
  ('double-face',       'Double Face',       '🎭', 'https://double-face-kappa.vercel.app', x'f2b134'::int),
  ('eclats',            'Éclats',            '💎', 'https://eclat-henna.vercel.app',       x'3fa9f5'::int),
  ('allio',             'ALL.io',            '🟢', 'https://allio-blond.vercel.app',       x'3fbf4f'::int),
  ('agent-redacted',    'Agent Redacted',    '🗂️', 'https://agent-redacted.vercel.app',    x'e5484d'::int),
  ('forge-eternelle',   'Forge Éternelle',   '⚒️', 'https://forge-eternelle.vercel.app',   x'ff7a2a'::int),
  ('directeur-de-site', 'Directeur de site', '🏢', 'https://directeur-de-site.vercel.app', x'e8b04a'::int),
  ('elysee',            'Élysée',            '🏛️', 'https://elysee-two.vercel.app',        x'c9a45c'::int)
on conflict (slug) do update set nom = excluded.nom, emoji = excluded.emoji, url = excluded.url, couleur = excluded.couleur;

-- Les versions d'un changelog.json, dans l'ordre du fichier (la plus récente d'abord), chacune avec un id
create or replace function prive.nexus_versions(p_notes jsonb) returns table (id text, titre text, points jsonb, rang int)
language sql immutable as $$
  with liste as (
    select case jsonb_typeof(p_notes)
             when 'array' then p_notes
             when 'object' then coalesce(p_notes -> 'versions', '[]'::jsonb)
             else '[]'::jsonb end as v
  )
  select coalesce(nullif(e ->> 'id', ''), nullif(e ->> 'date', ''), nullif(e ->> 'titre', ''), nullif(e ->> 'version', '')),
         coalesce(nullif(e ->> 'titre', ''), nullif(e ->> 'version', ''), nullif(e ->> 'date', ''), nullif(e ->> 'id', '')),
         case when jsonb_typeof(e -> 'points') = 'array' then e -> 'points' else '[]'::jsonb end,
         n::int
    from liste, jsonb_array_elements(case when jsonb_typeof(liste.v) = 'array' then liste.v else '[]'::jsonb end)
         with ordinality as t(e, n)
   where jsonb_typeof(e) = 'object'
     and coalesce(nullif(e ->> 'id', ''), nullif(e ->> 'date', ''), nullif(e ->> 'titre', ''), nullif(e ->> 'version', '')) is not null;
$$;

create or replace function prive.nexus_publier(j prive.nexus_jeux, p_titre text, p_description text) returns void
language plpgsql volatile as $$
begin
  perform net.http_post(
    url := j.webhook,
    body := jsonb_build_object(
      'username', 'Nexus',
      'allowed_mentions', jsonb_build_object('parse', '[]'::jsonb),
      'embeds', jsonb_build_array(jsonb_build_object(
        'title', left(j.emoji || ' ' || j.nom || ' · ' || p_titre, 256),
        'url', j.url,
        'color', j.couleur,
        'description', left(p_description, 4000),
        'footer', jsonb_build_object('text', replace(j.url, 'https://', '') || ' · journal des modifications'),
        'timestamp', to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')))),
    headers := '{"Content-Type": "application/json"}'::jsonb,
    timeout_milliseconds := 10000);
end $$;

create or replace function prive.nexus_changelogs() returns void
language plpgsql volatile set search_path = public, pg_temp as $$
declare
  j prive.nexus_jeux;
  v_statut int;
  v_contenu text;
  v_statut_notes int;
  v_contenu_notes text;
  v_recue boolean;
  v_page text;
  v_notes jsonb;
  v_texte_notes text;
  v_empreinte text;
  v_nouvelles text[];
  v_desc text;
  v_titre text;
begin
  for j in select * from prive.nexus_jeux where actif order by slug for update skip locked loop
    -- 1. Lire les réponses demandées au passage précédent
    if j.req_page is not null then
      select status_code, content into v_statut, v_contenu from net._http_response where id = j.req_page;
      v_recue := found;
      v_statut_notes := null;
      v_contenu_notes := null;
      select status_code, content into v_statut_notes, v_contenu_notes from net._http_response where id = j.req_notes;
      if not v_recue and j.req_depuis > now() - interval '15 minutes' then
        continue;  -- pas encore de réponse : on attend
      end if;

      if v_recue and v_statut = 200 then
        v_page := coalesce(v_contenu, '');
        v_notes := null;
        v_texte_notes := '';
        if v_statut_notes = 200 then
          begin
            v_notes := v_contenu_notes::jsonb;
            v_texte_notes := v_contenu_notes;
          exception when others then
            v_notes := null;  -- une page HTML ou un JSON cassé : pas de notes
          end;
        end if;
        v_empreinte := md5(v_page || '|' || v_texte_notes);

        if j.empreinte is distinct from v_empreinte then
          j.empreinte := v_empreinte;
          j.empreinte_depuis := now();
          j.notes := v_notes;
        end if;

        -- 2. Point de départ : la première lecture d'un site ne publie rien
        if j.empreinte_publiee is null then
          j.empreinte_publiee := j.empreinte;
          j.notes_publiees := coalesce((select array_agg(id) from prive.nexus_versions(j.notes)), '{}');
        -- 3. Un changement stable depuis 20 minutes : on publie
        elsif j.empreinte <> j.empreinte_publiee and j.empreinte_depuis < now() - interval '20 minutes' then
          select array_agg(id order by rang) into v_nouvelles
            from prive.nexus_versions(j.notes) where id <> all (j.notes_publiees);

          if v_nouvelles is not null then
            select string_agg(
                     '**' || coalesce(titre, id) || '**' || chr(10) ||
                     coalesce((select string_agg('• ' || p, chr(10) order by o)
                                 from jsonb_array_elements_text(points) with ordinality as x(p, o)), ''),
                     chr(10) || chr(10) order by rang),
                   (array_agg(coalesce(titre, id) order by rang))[1]
              into v_desc, v_titre
              from prive.nexus_versions(j.notes)
             where id = any (v_nouvelles[1:5]);
            if j.webhook is not null then
              perform prive.nexus_publier(j, v_titre, v_desc);
              j.derniere_publication := now();
            end if;
            j.notes_publiees := j.notes_publiees || v_nouvelles;
          elsif j.dernier_generique is null or j.dernier_generique < now() - interval '12 hours' then
            if j.webhook is not null then
              perform prive.nexus_publier(j, 'nouvelle version en ligne',
                'Une mise à jour vient d''être déployée. Bon jeu !');
              j.derniere_publication := now();
            end if;
            j.dernier_generique := now();
          end if;
          j.empreinte_publiee := j.empreinte;
        end if;
      end if;
    end if;

    -- 4. Demander les pages pour le passage suivant (le paramètre t contourne les caches)
    j.req_page := net.http_get(url := j.url || '/', params := jsonb_build_object('t', extract(epoch from now())::bigint::text),
                               timeout_milliseconds := 15000);
    j.req_notes := net.http_get(url := j.url || '/changelog.json', params := jsonb_build_object('t', extract(epoch from now())::bigint::text),
                                timeout_milliseconds := 15000);
    j.req_depuis := now();

    update prive.nexus_jeux set
      empreinte = j.empreinte, empreinte_depuis = j.empreinte_depuis, empreinte_publiee = j.empreinte_publiee,
      notes = j.notes, notes_publiees = j.notes_publiees, dernier_generique = j.dernier_generique,
      derniere_publication = j.derniere_publication,
      req_page = j.req_page, req_notes = j.req_notes, req_depuis = j.req_depuis
    where slug = j.slug;
  end loop;
end $$;

revoke execute on function prive.nexus_changelogs(), prive.nexus_publier(prive.nexus_jeux, text, text),
  prive.nexus_versions(jsonb) from public, anon, authenticated;

do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_net')
     and exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_net;
    create extension if not exists pg_cron;
    perform cron.schedule('nexus-changelogs', '*/5 * * * *', 'select prive.nexus_changelogs()');
  end if;
exception when others then
  raise notice 'Changelogs Nexus non planifiés : %', sqlerrm;
end $$;
