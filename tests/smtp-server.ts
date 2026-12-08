import { createServer } from "node:net"

export type ReceivedMail = { recipients: string[]; data: string }

// SMTP จำลองเท่าที่ nodemailer ใช้ เก็บอีเมลไว้ในหน่วยความจำ
export async function startSmtpServer() {
  const received: ReceivedMail[] = []
  const server = createServer((socket) => {
    let buffer = ""
    let inData = false
    let mail: ReceivedMail = { recipients: [], data: "" }
    socket.write("220 test\r\n")
    socket.on("data", (chunk) => {
      buffer += chunk.toString("utf8")
      let end: number
      while ((end = buffer.indexOf("\r\n")) >= 0) {
        const line = buffer.slice(0, end)
        buffer = buffer.slice(end + 2)
        if (inData) {
          if (line !== ".") {
            mail.data += `${line}\n`
            continue
          }
          inData = false
          received.push(mail)
          mail = { recipients: [], data: "" }
          socket.write("250 ok\r\n")
        } else if (/^DATA/i.test(line)) {
          inData = true
          socket.write("354 go\r\n")
        } else if (/^QUIT/i.test(line)) {
          socket.end("221 bye\r\n")
        } else {
          const recipient = line.match(/^RCPT TO:<(.+)>/i)?.[1]
          if (recipient) mail.recipients.push(recipient)
          socket.write("250 ok\r\n")
        }
      }
    })
  })

  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve))
  const address = server.address()
  if (!address || typeof address === "string") throw new Error("ไม่ได้พอร์ต")

  return {
    port: address.port,
    received,
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  }
}
