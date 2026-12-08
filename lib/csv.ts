export type CsvCell = string | number | null

function escape(cell: CsvCell) {
  if (cell === null) return ""
  if (typeof cell === "number") return String(cell)
  // Excel ตีความข้อความที่ขึ้นต้นด้วยอักขระเหล่านี้เป็นสูตร
  const safe = /^[=+\-@\t\r]/.test(cell) ? `'${cell}` : cell
  return /[",\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe
}

// BOM ทำให้ Excel อ่านภาษาไทยเป็น UTF-8
export function toCsv(rows: CsvCell[][]) {
  return "﻿" + rows.map((row) => row.map(escape).join(",") + "\r\n").join("")
}

export function csvResponse(filename: string, rows: CsvCell[][]) {
  return new Response(toCsv(rows), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  })
}

// อ่าน CSV ตาม RFC 4180 คืนแถวว่างด้วยเพื่อให้เลขแถวตรงกับใน Excel
export function parseCsv(text: string) {
  const rows: string[][] = []
  let row: string[] = []
  let cell = ""
  let quoted = false
  const source = text.replace(/^﻿/, "").replace(/\r\n?/g, "\n")

  for (let i = 0; i < source.length; i++) {
    const char = source[i]
    if (quoted) {
      if (char !== '"') cell += char
      else if (source[i + 1] === '"') cell += source[++i]
      else quoted = false
    } else if (char === '"' && cell === "") quoted = true
    else if (char === ",") {
      row.push(cell)
      cell = ""
    } else if (char === "\n") {
      rows.push([...row, cell])
      row = []
      cell = ""
    } else cell += char
  }

  if (quoted) throw new Error("เครื่องหมายคำพูดในไฟล์ไม่ครบคู่")
  if (cell !== "" || row.length > 0) rows.push([...row, cell])
  return rows
}
