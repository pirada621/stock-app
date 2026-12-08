"use client"

import { useEffect, useRef, useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { findByCode, type ScanTarget } from "@/lib/scan"

type Props = {
  products: ScanTarget[]
  onFound: (id: string) => void
}

export function ProductScanner({ products, onFound }: Props) {
  const [message, setMessage] = useState("")
  const [camera, setCamera] = useState(false)

  const select = (code: string) => {
    const product = findByCode(products, code)
    if (product) onFound(product.id)
    setMessage(product ? `เลือก ${product.sku} แล้ว` : `ไม่พบสินค้ารหัส ${code}`)
  }

  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor="scan">สแกนบาร์โค้ด/QR หรือพิมพ์ SKU</Label>
      <div className="flex gap-2">
        <Input
          id="scan"
          autoComplete="off"
          // เครื่องสแกน USB พิมพ์รหัสแล้วกด Enter ต้องกันไม่ให้ฟอร์มถูกส่ง
          onKeyDown={(event) => {
            if (event.key !== "Enter") return
            event.preventDefault()
            select(event.currentTarget.value)
            event.currentTarget.value = ""
          }}
        />
        <Button type="button" variant="outline" onClick={() => setCamera(!camera)}>
          {camera ? "ปิดกล้อง" : "ใช้กล้อง"}
        </Button>
      </div>
      {camera && (
        <Camera
          onCode={(code) => {
            setCamera(false)
            select(code)
          }}
          onError={(error) => {
            setCamera(false)
            setMessage(error)
          }}
        />
      )}
      <p role="status" className="text-sm text-muted-foreground">
        {message}
      </p>
    </div>
  )
}

function Camera({
  onCode,
  onError,
}: {
  onCode: (code: string) => void
  onError: (message: string) => void
}) {
  const video = useRef<HTMLVideoElement>(null)
  const callbacks = useRef({ onCode, onError })
  useEffect(() => {
    callbacks.current = { onCode, onError }
  })

  useEffect(() => {
    let stopped = false
    let stop: (() => void) | undefined

    async function start() {
      // เบราว์เซอร์ให้ใช้กล้องเฉพาะ HTTPS หรือ localhost
      if (!navigator.mediaDevices) {
        callbacks.current.onError("ใช้กล้องได้เมื่อเปิดผ่าน HTTPS เท่านั้น")
        return
      }
      try {
        const { BrowserMultiFormatReader } = await import("@zxing/browser")
        if (stopped || !video.current) return
        const controls = await new BrowserMultiFormatReader().decodeFromConstraints(
          { video: { facingMode: "environment" } },
          video.current,
          (result) => {
            if (!result || stopped) return
            stopped = true
            stop?.()
            callbacks.current.onCode(result.getText())
          },
        )
        stop = () => controls.stop()
        // ผู้ใช้อาจปิดกล้องระหว่างที่กำลังเปิด
        if (stopped) stop()
      } catch (error) {
        console.error(error)
        callbacks.current.onError("เปิดกล้องไม่ได้ ตรวจสิทธิ์การใช้กล้องของเบราว์เซอร์")
      }
    }
    start()

    return () => {
      stopped = true
      stop?.()
    }
  }, [])

  return <video ref={video} muted playsInline className="w-full max-w-sm rounded-lg border" />
}
