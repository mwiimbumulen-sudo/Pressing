import { downloadCount, downloadUrl, filesForEntitlement } from "@/lib/downloads";
import { config } from "@/lib/config";
import { bytes } from "@/lib/format";
import { Down } from "./icons";

const FMT_LABEL: Record<string, string> = { flac: "FLAC · lossless", wav: "WAV · lossless", mp3: "MP3 · 320kbps" };

/** ZIP bundle buttons, one per audio format the entitlement includes. */
export function BundleButtons({ entitlementId }: { entitlementId: string }) {
  const files = filesForEntitlement(entitlementId);
  const formats = [...new Set(files.filter((f) => f.kind === "audio").map((f) => f.format))].sort((a, b) => ["flac", "wav", "mp3"].indexOf(a) - ["flac", "wav", "mp3"].indexOf(b));
  return (
    <div className="row" style={{ gap: 8 }}>
      {formats.map((f, i) => {
        const size = files.filter((x) => x.format === f || !["audio", "instrumental"].includes(x.kind)).reduce((s, x) => s + x.bytes, 0);
        return (
          <a key={f} href={downloadUrl(entitlementId, `zip:${f}`)} className={`btn ${i === 0 ? "btn-primary" : "btn-ghost"} btn-sm`} download>
            <Down size={16} /> {FMT_LABEL[f] ?? f.toUpperCase()} <span className="muted" style={{ fontWeight: 400 }}>{bytes(size)}</span>
          </a>
        );
      })}
    </div>
  );
}

/** Every individual file, grouped. */
export function FileList({ entitlementId }: { entitlementId: string }) {
  const files = filesForEntitlement(entitlementId);
  const groups: [string, typeof files][] = [
    ["Tracks", files.filter((f) => f.kind === "audio")],
    ["Instrumentals", files.filter((f) => f.kind === "instrumental")],
    ["Extras", files.filter((f) => !["audio", "instrumental"].includes(f.kind))],
  ];
  return (
    <div className="stack" style={{ gap: 32 }}>
      {groups.filter(([, g]) => g.length).map(([title, g]) => (
        <div key={title}>
          <div className="meta" style={{ marginBottom: 8 }}>{title}</div>
          <div className="files">
            {g.map((f) => {
              const used = downloadCount(entitlementId, f.id);
              return (
                <div className="file" key={f.id}>
                  <span style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{f.label}</span>
                  <span className="row" style={{ gap: 8 }}><span className="fmt">{f.format}</span><span className="small muted hide-s">{bytes(f.bytes)}</span></span>
                  {used >= config.downloadLimit ? <span className="small muted">Limit reached</span> :
                    <a className="icon-btn" href={downloadUrl(entitlementId, f.id)} download aria-label={`Download ${f.label} ${f.format}`} title={`${config.downloadLimit - used} downloads left`}><Down size={18} /></a>}
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
