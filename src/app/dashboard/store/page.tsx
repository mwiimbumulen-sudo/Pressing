import StoreEditor from "@/components/StoreEditor";
import { artistPage } from "@/lib/auth";
import { all } from "@/lib/db";
import { bannerUrl, portraitUrl } from "@/lib/media";
import { listGenres } from "@/lib/settings";

export default async function Store() {
  const { artist: a } = await artistPage();
  const releases = all<any>("SELECT id, title FROM releases WHERE artist_id = ? AND status = 'published' ORDER BY release_date DESC", a.id);
  return (
    <>
      <div className="dash-head"><div><span className="eyebrow">Storefront</span><h1 className="display d-l" style={{ margin: "8px 0 0" }}>Make it yours</h1></div>
        <a href={`/artist/${a.slug}`} className="btn btn-ghost btn-sm" target="_blank">View store ↗</a></div>
      <StoreEditor
        genres={listGenres().map((g) => g.name)}
        artist={{
          id: a.id, name: a.name, slug: a.slug, tagline: a.tagline ?? "", bio: a.bio ?? "", statement: a.statement ?? "", location: a.location ?? "", accent: a.accent,
          featured_release_id: a.featured_release_id ?? "", socials: JSON.parse(a.socials || "{}"), genres: JSON.parse(a.genres || "[]"), country: a.country ?? "",
          website: a.website ?? "", verification: a.verification, payoutLabel: a.payout_details ? JSON.parse(a.payout_details).label : null,
        }}
        portrait={portraitUrl(a)} banner={bannerUrl(a)} releases={releases}
      />
    </>
  );
}
