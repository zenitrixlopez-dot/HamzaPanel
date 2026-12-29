import { supabase, requireAdmin } from './_supabase.js';

export default async function handler(req, res) {
  if (!requireAdmin(req, res)) return;

  if (req.method === 'GET') {
    const { data } = await supabase
      .from('source_state')
      .select('enabled, updated_at')
      .eq('id', 1)
      .single();
    return res.status(200).json({ enabled: data?.enabled ?? true, updated_at: data?.updated_at });
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'method' });
  }

  const { enabled } = req.body || {};
  if (typeof enabled !== 'boolean') {
    return res.status(400).json({ error: 'expected { enabled: boolean }' });
  }

  const { error } = await supabase
    .from('source_state')
    .update({ enabled, updated_at: new Date().toISOString() })
    .eq('id', 1);

  if (error) return res.status(500).json({ error: 'db_error' });
  return res.status(200).json({ enabled });
}
