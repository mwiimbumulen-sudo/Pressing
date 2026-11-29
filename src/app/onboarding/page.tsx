import { redirect } from "next/navigation";
import Onboarding from "@/components/Onboarding";
import { currentArtist } from "@/lib/auth";
import { listGenres } from "@/lib/settings";
import { bannerUrl, portraitUrl } from "@/lib/media";

export const dynamic = "force-dynamic";
export const metadata = { title: "Set up your store", robots: { index: false } };

export default async function OnboardingPage() {
  const ctx = await currentArtist();
  if (!ctx) redirect("/signup?role=artist");
  const a = ctx.artist;
  return (
    <Onboarding
      genres={listGenres().map((g) => g.name)}
      initial={{ name: a.name, slug: a.slug, country: a.country ?? "", genres: JSON.parse(a.genres || "[]"), tagline: a.tagline ?? "", bio: a.bio ?? "", statement: a.statement ?? "", website: a.website ?? "", socials: JSON.parse(a.socials || "{}"), accent: a.accent }}
      portrait={portraitUrl(a)} banner={bannerUrl(a)}
    />
  );
}
