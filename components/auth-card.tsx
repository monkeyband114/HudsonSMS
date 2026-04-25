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
          <Link href="/" className="flex justify-center">
            <Image
              src="/images/schllogo.jpeg"
              alt="First Step Nursery and Primary Schools Logo"
              width={80}
              height={80}
              className="rounded-full"
            />
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-primary">{title}</h1>
            <p className="text-sm text-muted-foreground mt-1">First Step Unique Schools</p>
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
