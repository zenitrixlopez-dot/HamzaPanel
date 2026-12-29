import { supabase, requireAdmin } from './_supabase.js';

export default async function handler(req, res) {
  if (!requireAdmin(req, res)) return;
  if (req.method !== 'POST') return res.status(405).json({ error: 'method' });

  const { license_key, device_id } = req.body || {};
  if (!device_id) return res.status(400).json({ error: 'missing device_id' });

  let licenseId = null;
  if (license_key) {
    const { data: lic } = await supabase
      .from('licenses')
      .select('id')
      .eq('license_key', license_key)
      .single();
    if (lic) licenseId = lic.id;
  }

  if (licenseId) {
    await supabase
      .from('devices')
      .delete()
      .eq('license_id', licenseId)
      .eq('device_id', device_id);
  } else {
    // fallback: delete any device with this id
    await supabase.from('devices').delete().eq('device_id', device_id);
  }

  return res.status(200).json({ ok: true });
}