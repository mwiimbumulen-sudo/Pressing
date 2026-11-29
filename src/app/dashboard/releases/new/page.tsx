import UploadWizard from "@/components/UploadWizard";
import { artistPage } from "@/lib/auth";
import { getSettings, listGenres } from "@/lib/settings";

export default async function NewRelease() {
  const { artist } = await artistPage();
  return (
    <>
      <div className="dash-head"><div><span className="eyebrow">Upload</span><h1 className="display d-l" style={{ margin: "8px 0 0" }}>New release</h1></div></div>
      <UploadWizard artistName={artist.name} genres={listGenres().map((g) => g.name)} verified={!!artist.verified} commissionBps={getSettings().commissionBps} />
    </>
  );
}
