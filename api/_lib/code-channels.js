// api/_lib/code-channels.js
// Where each role's sign-in codes go: WhatsApp or email, chosen by the super admin
// (lab_access_settings.code_channels, migration 20). A role that is not set uses WhatsApp.
// Before migration 20 every role uses WhatsApp (the old way), so nobody is locked out.

const { ALL_ROLES } = require('./auth');

const CHANNELS = ['WHATSAPP', 'EMAIL'];
const DEFAULT_CHANNEL = 'WHATSAPP';
const NOT_SET_UP = 'Sign-in code settings are not set up yet. Run migrations/20_code_channels_main_supabase.sql in the main Supabase.';

function cleanChannels(value) {
  const out = {};
  if (!value || typeof value !== 'object' || Array.isArray(value)) return out;
  for (const role of ALL_ROLES) {
    const ch = String(value[role] || '').toUpperCase();
    if (CHANNELS.includes(ch)) out[role] = ch;
  }
  return out;
}

function channelFor(channels, role) {
  const ch = channels && channels[role];
  return CHANNELS.includes(ch) ? ch : DEFAULT_CHANNEL;
}

function isMissingColumn(error) {
  return Boolean(error && /code_channels|column|does not exist|schema cache/i.test(error.message || ''));
}

// -> { channels, updatedAt, updatedBy, setUp } (never throws)
async function readCodeChannels(db) {
  try {
    const { data, error } = await db
      .from('lab_access_settings')
      .select('code_channels, code_channels_updated_at, code_channels_updated_by')
      .eq('id', 1)
      .maybeSingle();
    if (error) return { channels: {}, setUp: !isMissingColumn(error), error };
    return {
      channels: cleanChannels(data && data.code_channels),
      updatedAt: (data && data.code_channels_updated_at) || null,
      updatedBy: (data && data.code_channels_updated_by) || null,
      setUp: true
    };
  } catch (error) {
    return { channels: {}, setUp: true, error };
  }
}

module.exports = { CHANNELS, DEFAULT_CHANNEL, NOT_SET_UP, cleanChannels, channelFor, isMissingColumn, readCodeChannels };
