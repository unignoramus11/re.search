import { BottomNav } from "@/components/BottomNav";

export default function TabsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col h-full bg-black">
      <div className="flex-1 overflow-y-auto scrollbar-hide pb-16">
        {children}
      </div>
      <BottomNav />
    </div>
  );
}
