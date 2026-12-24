import type { Q } from "./db";
import type { ClientRow } from "./types";

export const listClients = (q: Q, salonId: string, o: { search?: string; id?: string; limit?: number } = {}) =>
  q.query<ClientRow>(
    `select c.id, c.first_name, c.last_name, c.phone, c.email, c.notes,
       count(a.id) filter (where a.status = 'completed')::int visits,
       max(a.starts_at) filter (where a.status = 'completed') last_visit,
       min(a.starts_at) filter (where a.status in ('pending', 'confirmed') and a.starts_at > now()) next_visit,
       coalesce(sum(a.price_cents) filter (where a.status = 'completed'), 0)::int spent_cents
     from clients c left join appointments a on a.client_id = c.id
     where c.salon_id = $1 and ($2::text is null or c.id::text = $2)
       and ($3::text = '' or (c.first_name || ' ' || c.last_name || ' ' || c.first_name || ' ' || coalesce(c.email, '')) ilike '%' || $3 || '%'
            or (regexp_replace($3, '\\D', '', 'g') <> '' and regexp_replace(c.phone, '\\D', '', 'g') like '%' || regexp_replace($3, '\\D', '', 'g') || '%'))
     group by c.id order by lower(c.last_name), lower(c.first_name) limit $4`,
    [salonId, o.id ?? null, (o.search ?? "").replace(/[\\%_]/g, "\\$&"), o.limit ?? 500]);
