import Link from "next/link";
export default function NotFound() {
  return (
    <div className="wrap" style={{ minHeight: "80vh", display: "grid", placeItems: "center", textAlign: "center" }}>
      <div><span className="eyebrow">404</span><h1 className="display d-xl" style={{ margin: "16px 0 28px" }}>This track skipped.</h1><Link href="/discover" className="btn btn-primary">Back to the music</Link></div>
    </div>
  );
}
