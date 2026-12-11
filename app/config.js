// Innit Practice: configuración
// Pegá acá los datos de tu proyecto de Supabase (Project Settings > API Keys).
// Si los dejás vacíos, la app funciona en "modo prueba": todo queda en ese dispositivo.
window.INNIT_CONFIG = {
  supabaseUrl: "https://huctiqpdfmgbwkummchb.supabase.co",       // ej: "https://abcdxyz.supabase.co"
  supabaseAnonKey: "sb_publishable_vA2mvF6MuQUWBi5izMeCdw_lQghZr4g",   // la clave pública: "anon public" o "publishable". NUNCA la "service_role" ni la "secret".
  recordingDays: 60      // días que se guardan las grabaciones
};
