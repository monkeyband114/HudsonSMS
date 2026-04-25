"use client"

import Link from "next/link"
import Image from "next/image"
import { useState } from "react"
import { Menu, X } from "lucide-react"
import { Button } from "@/components/ui/button"

export function Navbar() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  return (
    <nav className="bg-primary text-primary-foreground sticky top-0 z-50 shadow-lg">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-20">
          {/* Left side - Logo and School Name */}
          <Link href="/" className="flex items-center gap-3 group">
            <Image
              src="/images/hudson-logo.png"
              alt="Hudson Group of Schools Logo"
              width={50}
              height={50}
              className="rounded-full bg-white p-1 shadow-lg group-hover:shadow-xl transition-shadow duration-200"
            />
            <div className="hidden sm:block">
              <h1 className="text-lg font-black leading-tight group-hover:text-secondary transition-colors">Hudson</h1>
              <p className="text-xs text-primary-foreground/80">Group of Schools</p>
            </div>
          </Link>

          {/* Center - Navigation Links (Desktop) */}
          <div className="hidden md:flex items-center gap-8">
            <Link href="/" className="hover:text-secondary transition-colors font-medium">
              Home
            </Link>
            <Link href="/#about" className="hover:text-secondary transition-colors font-medium">
              About
            </Link>
            <Link href="/gallery" className="hover:text-secondary transition-colors font-medium">
              Gallery
            </Link>
            <Link href="/#contact" className="hover:text-secondary transition-colors font-medium">
              Contact
            </Link>
          </div>

          {/* Right side - Auth Buttons (Desktop) */}
          <div className="hidden md:flex items-center gap-3">
            <Link href="/login">
              <Button variant="outline" className="border-primary-foreground text-primary-foreground hover:bg-primary-foreground hover:text-primary bg-transparent">
                Login
              </Button>
            </Link>
            <Link href="/signup">
              <Button className="bg-secondary text-secondary-foreground hover:bg-secondary/90">
                Sign Up
              </Button>
            </Link>
          </div>

          {/* Mobile menu button */}
          <button
            className="md:hidden p-2"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-label="Toggle menu"
          >
            {mobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
          </button>
        </div>

        {/* Mobile menu */}
        {mobileMenuOpen && (
          <div className="md:hidden pb-4 space-y-4">
            <div className="flex flex-col gap-2">
              <Link href="/" className="hover:text-secondary transition-colors py-2" onClick={() => setMobileMenuOpen(false)}>
                Home
              </Link>
              <Link href="/#about" className="hover:text-secondary transition-colors py-2" onClick={() => setMobileMenuOpen(false)}>
                About
              </Link>
              <Link href="/gallery" className="hover:text-secondary transition-colors py-2" onClick={() => setMobileMenuOpen(false)}>
                Gallery
              </Link>
              <Link href="/#contact" className="hover:text-secondary transition-colors py-2" onClick={() => setMobileMenuOpen(false)}>
                Contact
              </Link>
            </div>
            <div className="flex flex-col gap-2 pt-2 border-t border-primary-foreground/20">
              <Link href="/login" onClick={() => setMobileMenuOpen(false)}>
                <Button variant="outline" className="w-full border-primary-foreground text-primary-foreground hover:bg-primary-foreground hover:text-primary bg-transparent">
                  Login
                </Button>
              </Link>
              <Link href="/signup" onClick={() => setMobileMenuOpen(false)}>
                <Button className="w-full bg-secondary text-secondary-foreground hover:bg-secondary/90">
                  Sign Up
                </Button>
              </Link>
            </div>
          </div>
        )}
      </div>
    </nav>
  )
}
