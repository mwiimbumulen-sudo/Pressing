import CheckoutForm from "@/components/CheckoutForm";
import { currentUser } from "@/lib/auth";
import { availableMethods } from "@/lib/payments";
import { getSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";
export const metadata = { title: "Checkout", robots: { index: false } };

export default async function Checkout({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const user = await currentUser();
  return (
    <CheckoutForm
      methodsBy={{ USD: availableMethods("USD"), ZMW: availableMethods("ZMW") }}
      commissionBps={getSettings().commissionBps}
      defaultEmail={user?.email ?? ""}
      defaultName={user?.name ?? ""}
      notice={sp.declined ? "Your payment was declined. Nothing was charged — try again or use another method." : sp.cancelled ? "Payment cancelled. Your bag is still here." : null}
    />
  );
}
