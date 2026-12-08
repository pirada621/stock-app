"use client"

import { Button } from "@/components/ui/button"

export function PrintButton() {
  return (
    <Button type="button" size="lg" onClick={() => window.print()} className="self-start">
      พิมพ์
    </Button>
  )
}
