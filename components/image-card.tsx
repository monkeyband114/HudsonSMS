"use client"

import Image from "next/image"
import { useState } from "react"
import { X } from "lucide-react"

interface ImageCardProps {
  src: string
  alt: string
  category?: string
  onClick?: () => void
}

export function ImageCard({ src, alt, category, onClick }: ImageCardProps) {
  return (
    <div 
      className="group relative overflow-hidden rounded-lg cursor-pointer"
      onClick={onClick}
    >
      <div className="aspect-[4/3] relative">
        <Image
          src={src || "/placeholder.svg"}
          alt={alt}
          fill
          className="object-cover transition-transform duration-300 group-hover:scale-105"
        />
      </div>
      <div className="absolute inset-0 bg-primary/0 group-hover:bg-primary/40 transition-colors duration-300 flex items-end">
        <div className="p-4 w-full translate-y-full group-hover:translate-y-0 transition-transform duration-300">
          {category && (
            <span className="inline-block px-2 py-1 bg-secondary text-secondary-foreground text-xs rounded mb-2">
              {category}
            </span>
          )}
          <p className="text-primary-foreground text-sm font-medium">{alt}</p>
        </div>
      </div>
    </div>
  )
}

interface ImageModalProps {
  src: string
  alt: string
  isOpen: boolean
  onClose: () => void
}

export function ImageModal({ src, alt, isOpen, onClose }: ImageModalProps) {
  if (!isOpen) return null

  return (
    <div 
      className="fixed inset-0 z-50 bg-foreground/80 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <button
        className="absolute top-4 right-4 text-primary-foreground hover:text-secondary transition-colors"
        onClick={onClose}
        aria-label="Close modal"
      >
        <X size={32} />
      </button>
      <div 
        className="relative max-w-4xl max-h-[90vh] w-full"
        onClick={(e) => e.stopPropagation()}
      >
        <Image
          src={src || "/placeholder.svg"}
          alt={alt}
          width={1200}
          height={800}
          className="object-contain w-full h-full rounded-lg"
        />
        <p className="text-center text-primary-foreground mt-4 text-lg">{alt}</p>
      </div>
    </div>
  )
}
