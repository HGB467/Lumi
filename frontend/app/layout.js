import { Outfit } from 'next/font/google'
import './globals.css'

const outfit = Outfit({ subsets: ['latin'] })

export const metadata = {
  title: 'Lumi',
  description: 'A low-latency streaming app using WebTransport',
}

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className={`${outfit.className} bg-[#0b0a10] text-white min-h-screen`}>{children}</body>
    </html>
  )
}
