import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY,
  { auth: { persistSession: false } }
);

export default async function handler(req, res) {
  const auth = req.headers.authorization || '';
  const tokenQuery = req.query.token || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : tokenQuery;

  if (!token || token !== process.env.ADMIN_TOKEN) {
    return res.status(401).json({ error: 'unauthorized' });
  }

  if (req.method === 'GET') {
    const { data } = await supabase
      .from('source_state')
      .select('enabled, updated_at')
      .eq('id', 1)
      .single();
    return res.status(200).json({
      enabled: data?.enabled ?? true,
      kill_switch: data?.enabled === false ? 'on' : 'off',
      updated_at: data?.updated_at
    });
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'method' });
  }

  let enabled = null;

  if (typeof req.body?.enabled === 'boolean') {
    enabled = req.body.enabled;
  } else if (req.body?.state === 'on') {
    enabled = false;
  } else if (req.body?.state === 'off') {
    enabled = true;
  } else if (req.query.state === 'on') {
    enabled = false;
  } else if (req.query.state === 'off') {
    enabled = true;
  }

  if (enabled === null) {
    return res.status(400).json({ error: 'expected { enabled: boolean } or state=on/off' });
  }

  const { error } = await supabase
    .from('source_state')
    .update({ enabled, updated_at: new Date().toISOString() })
    .eq('id', 1);

  if (error) {
    return res.status(500).json({ error: 'db_error', detail: error.message });
  }

  return res.status(200).json({
    enabled,
    kill_switch: enabled ? 'off' : 'on'
  });
}