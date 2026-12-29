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

  const { data: state } = await supabase
    .from('source_state')
    .select('enabled, updated_at')
    .eq('id', 1)
    .single();

  const { data: licenses } = await supabase
    .from('licenses')
    .select('id, license_key, expires_at, max_devices, enabled, created_at')
    .order('created_at', { ascending: false });

  const { data: devices } = await supabase
    .from('devices')
    .select('id, license_id, device_id, created_at, last_seen')
    .order('last_seen', { ascending: false });

  const licById = {};
  (licenses || []).forEach(l => { licById[l.id] = l; });

  const users = (devices || []).map(d => ({
    license_key: licById[d.license_id]?.license_key || 'unknown',
    device_id: d.device_id,
    last_seen: d.last_seen,
    created_at: d.created_at
  }));

  return res.status(200).json({
    kill_switch: state && state.enabled === false ? 'on' : 'off',
    updated_at: state?.updated_at,
    total_users: users.length,
    users,
    licenses: licenses || []
  });
}