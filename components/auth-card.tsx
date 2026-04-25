import React from "react"
import Image from "next/image"
import Link from "next/link"
import { Card, CardContent, CardHeader } from "@/components/ui/card"

interface AuthCardProps {
  title: string
  children: React.ReactNode
  footer?: React.ReactNode
}

export function AuthCard({ title, children, footer }: AuthCardProps) {
  return (
    <div className="min-h-screen bg-muted flex items-center justify-center px-4 py-12">
      <Card className="w-full max-w-md shadow-xl border-0">
        <CardHeader className="text-center space-y-4 pb-2">
          <Link href="/" className="flex justify-center group">
            <Image
              src="/images/hudson-logo.png"
              alt="Hudson Group of Schools Logo"
              width={80}
              height={80}
              className="rounded-full shadow-lg group-hover:shadow-xl transition-shadow duration-200 group-hover:scale-105 transform"
            />
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-primary">{title}</h1>
            <p className="text-sm text-muted-foreground mt-1">Hudson Group of Schools</p>
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          {children}
          {footer && (
            <div className="text-center text-sm text-muted-foreground pt-4 border-t">
              {footer}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
