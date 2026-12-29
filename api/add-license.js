import { supabase, requireAdmin } from './_supabase.js';

export default async function handler(req, res) {
  if (!requireAdmin(req, res)) return;
  if (req.method !== 'POST') return res.status(405).json({ error: 'method' });

  const { license_key, expires_at, max_devices, enabled } = req.body || {};
  if (!license_key) return res.status(400).json({ error: 'missing license_key' });
  if (!expires_at) return res.status(400).json({ error: 'missing expires_at' });

  const { error } = await supabase.from('licenses').upsert({
    license_key,
    expires_at,
    max_devices: Number(max_devices) > 0 ? Number(max_devices) : 1,
    enabled: enabled !== false
  });

  if (error) return res.status(500).json({ error: 'db_error', detail: error.message });
  return res.status(200).json({ ok: true, license_key });
}