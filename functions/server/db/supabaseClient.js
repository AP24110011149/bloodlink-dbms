const { createClient } = require('@supabase/supabase-js');
require('dotenv').config({ path: require('path').join(__dirname, '../../.env') });

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.warn('⚠️ Supabase URL or Key missing in .env file');
}

const supabase = createClient(supabaseUrl, supabaseKey);

console.log('☁️ Supabase Cloud Client Initialized');

module.exports = { supabase };
