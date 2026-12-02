import { Navbar } from "@/components/marketing/navbar";

export default function PlatformLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <Navbar />
      <div className="w-full">{children}</div>
    </div>
  );
}