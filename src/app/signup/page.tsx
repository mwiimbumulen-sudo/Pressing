import AuthForm from "@/components/AuthForm";
export const metadata = { title: "Create an account" };
export default async function Signup({ searchParams }: { searchParams: Promise<{ role?: string }> }) {
  return <AuthForm mode="signup" role={(await searchParams).role === "artist" ? "artist" : "fan"} />;
}
