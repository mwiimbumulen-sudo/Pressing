import Link from "next/link";
import { Arrow } from "@/components/icons";

export const metadata = { title: "Sell your music", description: "Open a store on Pressing. Sell albums, singles and exclusive editions directly to fans. Keep 90%, get paid weekly to bank or mobile money." };

const STEPS = [
  ["Open your store", "Name, photo, bio and a colour. Your storefront lives at pressing/artist/you and looks like your brand, not ours."],
  ["Upload a release", "Drop in your masters. We make MP3, WAV and FLAC downloads and 30-second previews automatically."],
  ["Choose your editions", "Standard, Deluxe, Exclusive. Set prices, limit copies, add bonus tracks, booklets and films. Let fans pay more if they want."],
  ["Withdraw your earnings", "Fans pay by card, mobile money or bank. You keep 90% and withdraw your balance to your bank or mobile money wallet."],
];

export default function Sell() {
  return (
    <>
      <section className="hero" style={{ minHeight: "86vh" }}>
        <div className="hero-bg"><div className="light" /><div className="grooves" /></div>
        <div className="wrap">
          <span className="eyebrow fade-up"><span className="dot" />For independent artists</span>
          <h1 className="display d-xxl fade-up d1" style={{ maxWidth: "11ch", margin: "26px 0" }}>Your music. Your price. <em>Your fans.</em></h1>
          <p className="lede fade-up d2">Pressing is a direct-to-fan record store. No label, no distributor, no algorithm deciding who hears you. Sell downloads and exclusive editions, keep 90% of every sale, and own the relationship with the people who buy.</p>
          <div className="hero-ctas fade-up d3">
            <Link href="/signup?role=artist" className="btn btn-signal btn-lg">Open your store — free <Arrow size={18} /></Link>
            <Link href="/artist/thegenesis" className="btn btn-ghost btn-lg">See an example store</Link>
          </div>
        </div>
      </section>
      <section className="section paper">
        <div className="wrap">
          <h2 className="display d-xl reveal" style={{ maxWidth: "14ch", marginBottom: 56 }}>From masters to money in an afternoon.</h2>
          <div className="why-grid reveal" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))" }}>
            {STEPS.map(([h, p], i) => <div className="why" key={h} style={{ borderRight: 0, paddingLeft: 0 }}><span className="n">0{i + 1}</span><h3>{h}</h3><p>{p}</p></div>)}
          </div>
        </div>
      </section>
      <section className="section">
        <div className="wrap" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 320px), 1fr))", gap: 48 }}>
          <div><span className="eyebrow">The numbers</span><h2 className="display d-l" style={{ marginTop: 16 }}>Simple, fair, public.</h2></div>
          <div className="stack" style={{ gap: 0 }}>
            {[["90%", "of every sale goes to you. 10% covers payments, hosting and delivery."], ["$0", "to open a store. No monthly fees, no upload fees."], ["Fast", "withdrawals to bank accounts and mobile money (M-Pesa, MTN, Airtel, Zamtel)."], ["100%", "of your fan data is yours. Export your supporters' emails any time."]].map(([b, t]) => (
              <div key={b} className="row" style={{ gap: 24, padding: "22px 0", borderBottom: "1px solid var(--line)", flexWrap: "nowrap" }}><b className="display d-m" style={{ minWidth: 130 }}>{b}</b><span className="muted">{t}</span></div>
            ))}
          </div>
        </div>
      </section>
      <section className="final"><div className="wrap"><h2 className="display d-xl">The next record is yours to sell.</h2><Link href="/signup?role=artist" className="btn btn-primary btn-lg">Start selling</Link></div></section>
    </>
  );
}
