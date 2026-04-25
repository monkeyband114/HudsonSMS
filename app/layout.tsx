import React from "react"
import type { Metadata } from 'next'
import { Inter } from 'next/font/google'
import { Analytics } from '@vercel/analytics/next'
import './globals.css'

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: {
    default: 'First Step Unique Schools',
    template: '%s | First Step Unique Schools',
  },
  description: 'Hard Work is the Secret of Success - First Step Unique Schools comprehensive management system for students, teachers, and administrators.',
  generator: 'v0.app',
  keywords: ['school', 'education', 'First Step Unique Schools', 'FSUS', 'school management'],
  authors: [{ name: 'First Step Unique Schools' }],
  icons: {
    icon: '/images/schllogo.jpeg',
    shortcut: '/images/schllogo.jpeg',
    apple: '/images/schllogo.jpeg',
  },
  openGraph: {
    title: 'First Step Unique Schools',
    description: 'Hard Work is the Secret of Success - Comprehensive school management system',
    siteName: 'First Step Unique Schools',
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
