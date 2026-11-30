export const site = {
  name: "Angela Pesce",
  title: "Angela Pesce · Trader y asesora de inversiones",
  description:
    "Trader chilena. Asesoría en trading e inversiones para personas, emprendedores y empresas.",
  url: process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000",
  whatsapp: process.env.NEXT_PUBLIC_WHATSAPP || "56967440739",
  calendar: process.env.NEXT_PUBLIC_CALENDAR_URL || "https://calendar.app.google/REEMPLAZAR",
  instagram: "https://www.instagram.com/angelapesceg/",
  linkedin: "https://www.linkedin.com/in/angela-pesce-41a603309/",
};

export const supabaseReady = Boolean(
  process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
);
