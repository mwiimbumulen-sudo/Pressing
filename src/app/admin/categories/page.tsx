import { adminPage } from "@/lib/auth";
import Link from "next/link";
import AdminAction from "@/components/AdminAction";
import CategoryAdd from "@/components/CategoryAdd";
import { listGenres } from "@/lib/settings";

export default async function Categories() {
  await adminPage();
  const genres = listGenres(true);
  return (
    <>
      <div className="dash-head"><div><span className="eyebrow">Marketplace</span><h1 className="display d-l" style={{ margin: "8px 0 0" }}>Categories</h1></div></div>
      <p className="muted" style={{ marginTop: -16, marginBottom: 24, maxWidth: "70ch" }}>Genres shown in discovery, on the homepage and in the artist upload flow. Hidden categories keep their releases but disappear from navigation.</p>
      <CategoryAdd />
      <div className="panel table-wrap" style={{ marginTop: 12 }}>
        <table className="table">
          <thead><tr><th>Category</th><th>Releases</th><th>Visibility</th><th></th></tr></thead>
          <tbody>{genres.map((g, i) => (
            <tr key={g.name}>
              <td><Link href={`/discover?genre=${g.slug}`} style={{ fontWeight: 500 }}>{g.name}</Link><div className="small muted">/{g.slug}</div></td>
              <td className="num">{g.releases ?? 0}</td>
              <td><span className={`status ${g.active ? "active" : "unpublished"}`}>{g.active ? "Visible" : "Hidden"}</span></td>
              <td><div className="actions">
                <AdminAction action="genre.move" id={g.name} value="up" label="↑" done="Moved" />
                <AdminAction action="genre.move" id={g.name} value="down" label="↓" done="Moved" />
                <AdminAction action="genre.toggle" id={g.name} label={g.active ? "Hide" : "Show"} done="Updated" />
                {!g.releases && <AdminAction action="genre.delete" id={g.name} label="Delete" tone="link" confirm={`Delete ${g.name}?`} done="Deleted" />}
              </div></td>
            </tr>
          ))}</tbody>
        </table>
      </div>
    </>
  );
}
