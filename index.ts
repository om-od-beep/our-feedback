// Deploy with Supabase CLI. Configure a Database Webhook on public.notifications INSERT
// pointing to this function. Store SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY,
// VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY and VAPID_SUBJECT as Edge Function secrets.
import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type" };
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const event = await req.json();
    const row = event.record ?? event;
    if (!row?.recipient_id) return new Response("No recipient", { status: 400, headers: cors });

    const client = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { data: subscriptions, error } = await client.from("push_subscriptions")
      .select("subscription").eq("user_id", row.recipient_id);
    if (error) throw error;

    webpush.setVapidDetails(
      Deno.env.get("VAPID_SUBJECT")!,
      Deno.env.get("VAPID_PUBLIC_KEY")!,
      Deno.env.get("VAPID_PRIVATE_KEY")!
    );
    const payload = JSON.stringify({
      title: row.title ?? "Наша обратная связь",
      body: row.body ?? "Появилось новое событие",
      url: "./"
    });
    const results = await Promise.allSettled((subscriptions ?? []).map((s) => webpush.sendNotification(s.subscription, payload)));
    const stale = results.map((r, i) => ({r, endpoint: subscriptions![i].subscription.endpoint}))
      .filter(x => x.r.status === "rejected" && [404, 410].includes((x.r.reason as any)?.statusCode))
      .map(x => x.endpoint);
    if (stale.length) await client.from("push_subscriptions").delete().in("endpoint", stale);
    return new Response(JSON.stringify({ sent: results.filter(r => r.status === "fulfilled").length }), {
      headers: { ...cors, "Content-Type": "application/json" }
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: String(e) }), { status: 500, headers: { ...cors, "Content-Type": "application/json" } });
  }
});
