import { supabase } from './_supabase.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ allowed: false, reason: 'method' });
  }

  const { license_key, device_id } = req.body || {};
  if (!license_key || !device_id) {
    return res.status(400).json({ allowed: false, reason: 'missing_fields' });
  }

  try {
    // 1. Kill switch
    const { data: state } = await supabase
      .from('source_state')
      .select('enabled')
      .eq('id', 1)
      .single();

    if (state && state.enabled === false) {
      return res.status(200).json({ allowed: false, reason: 'kill_switch' });
    }

    // 2. License
    const { data: lic, error: licErr } = await supabase
      .from('licenses')
      .select('id, license_key, expires_at, max_devices, enabled')
      .eq('license_key', license_key)
      .single();

    if (licErr || !lic || lic.enabled === false) {
      return res.status(200).json({ allowed: false, reason: 'invalid_license' });
    }

    // 3. Expiry (server-side authoritative)
    if (lic.expires_at && Date.now() >= new Date(lic.expires_at).getTime()) {
      return res.status(200).json({ allowed: false, reason: 'expired' });
    }

    // 4. Device registration + limit
    const { data: devices } = await supabase
      .from('devices')
      .select('id, device_id')
      .eq('license_id', lic.id);

    const list = devices || [];
    const already = list.find(d => d.device_id === device_id);

    const ip = (req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'unknown')
      .split(',')[0].trim();

    if (!already) {
      if (list.length >= lic.max_devices) {
        return res.status(200).json({
          allowed: false,
          reason: 'device_limit',
          registered_devices: list.length,
          device_limit: lic.max_devices
        });
      }

      await supabase.from('devices').insert({
        license_id: lic.id,
        device_id,
        last_seen: new Date().toISOString()
      });
    } else {
      await supabase
        .from('devices')
        .update({ last_seen: new Date().toISOString() })
        .eq('id', already.id);
    }

    return res.status(200).json({
      allowed: true,
      device_limit: lic.max_devices,
      registered_devices: already ? list.length : list.length + 1,
      expires_at: lic.expires_at
    });
  } catch (err) {
    return res.status(500).json({ allowed: false, reason: 'server_error' });
  }
}
