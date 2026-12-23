import { redirect } from "next/navigation"

/**
 * ریشهٔ برنامه = پروژهٔ «مدیریت قالب جعبه» (Box Dieline Manager)
 * داشبورد، قالب‌ها، مشتریان، سفارش‌ها و فاکتورها.
 */
export default function HomePage() {
  redirect("/dashboard")
}
