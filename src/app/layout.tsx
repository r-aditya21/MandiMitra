import './globals.css'
import 'leaflet/dist/leaflet.css'
import { Plus_Jakarta_Sans, JetBrains_Mono, Noto_Sans_Devanagari } from 'next/font/google'

const jakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-jakarta',
})

const mono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  variable: '--font-mono',
})

const deva = Noto_Sans_Devanagari({
  subsets: ['devanagari'],
  weight: ['400', '600', '700'],
  variable: '--font-deva',
})

export const metadata = {
  title: 'MandiMitra — Your trusted companion for smarter farming',
  description: 'MandiMitra: Your trusted companion for smarter farming. Know your price, choose your market, earn smarter.',
}

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${jakarta.variable} ${mono.variable} ${deva.variable} font-sans antialiased`}>
        {children}
      </body>
    </html>
  )
}
