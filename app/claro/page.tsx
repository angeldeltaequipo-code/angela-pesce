import type { Metadata } from "next";
import Landing from "@/components/Landing";

export const revalidate = 60;
export const metadata: Metadata = { robots: { index: false } };

/* Light version of the landing, to compare with the dark one */
export default function Claro() {
  return <Landing light />;
}
