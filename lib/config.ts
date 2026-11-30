export const site = {
  name: "Angela Pesce",
  title: "Angela Pesce · Trading e inversión para mujeres",
  description:
    "Trader chilena. Asesorías 1:1 para mujeres que quieren aprender a invertir y hacer trading con criterio.",
  url: process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000",
  whatsapp: process.env.NEXT_PUBLIC_WHATSAPP || "56900000000",
  calendar: process.env.NEXT_PUBLIC_CALENDAR_URL || "https://calendar.app.google/REEMPLAZAR",
  instagram: "https://www.instagram.com/angelapesceg/",
  linkedin: "https://www.linkedin.com/in/angela-pesce-41a603309/",
};

export const supabaseReady = Boolean(
  process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
);
