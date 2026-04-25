import React from "react"
import type { Metadata } from 'next'
import { Inter } from 'next/font/google'
import { Analytics } from '@vercel/analytics/next'
import './globals.css'

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: {
    default: 'Hudson Group of Schools',
    template: '%s | Hudson Group of Schools',
  },
  description: 'Hard Work is the Secret of Success - Hudson Group of Schools comprehensive management system for students, teachers, and administrators.',
  generator: 'v0.app',
  keywords: ['school', 'education', 'Hudson Group of Schools', 'Hudson SMS', 'school management'],
  authors: [{ name: 'Hudson Group of Schools' }],
  icons: {
    icon: '/images/hudson-logo.png',
    shortcut: '/images/hudson-logo.png',
    apple: '/images/hudson-logo.png',
  },
  openGraph: {
    title: 'Hudson Group of Schools',
    description: 'Hard Work is the Secret of Success - Comprehensive school management system',
    siteName: 'Hudson Group of Schools',
    type: 'website',
  },
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en">
      <body className={`${inter.className} antialiased`}>
        {children}
        <Analytics />
      </body>
    </html>
  )
}
