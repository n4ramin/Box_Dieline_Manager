import { AppHeader } from "@/components/navigation/app-header"
import { AppSidebar } from "@/components/navigation/app-sidebar"
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar"
import { Toaster } from "@/components/ui/toaster"

/**
 * پوستهٔ بخش‌های مدیریتی برنامه (سایدبار، هدر، توست) — فقط صفحات داخل این
 * Route Group آن را دارند؛ صفحات چاپ در /print/* لایهٔ مستقل خودشان را دارند.
 */
export default function MainLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <SidebarProvider>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:m-3 focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground"
      >
        پرش به محتوای اصلی
      </a>
      <AppSidebar />
      <SidebarInset className="min-w-0">
        <AppHeader />
        <main id="main-content" className="flex-1 px-4 py-6 md:px-6 lg:px-8">
          <div className="mx-auto w-full max-w-6xl">{children}</div>
        </main>
      </SidebarInset>
      <Toaster />
    </SidebarProvider>
  )
}
