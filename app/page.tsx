import { redirect } from "next/navigation"

// ชั่วคราว จนกว่าจะทำ Dashboard
export default function Home() {
  redirect("/products")
}
