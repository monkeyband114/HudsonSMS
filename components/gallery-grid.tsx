"use client"

import { useState } from "react"
import { ImageCard, ImageModal } from "@/components/image-card"

export interface GalleryImage {
  src: string
  alt: string
  category: string
}

interface GalleryGridProps {
  images: GalleryImage[]
  columns?: 2 | 3 | 4
}

export function GalleryGrid({ images, columns = 3 }: GalleryGridProps) {
  const [selectedImage, setSelectedImage] = useState<GalleryImage | null>(null)

  const gridCols = {
    2: "grid-cols-1 sm:grid-cols-2",
    3: "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3",
    4: "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4",
  }

  return (
    <>
      <div className={`grid ${gridCols[columns]} gap-6`}>
        {images.map((image, index) => (
          <ImageCard
            key={index}
            src={image.src || "/placeholder.svg"}
            alt={image.alt}
            category={image.category}
            onClick={() => setSelectedImage(image)}
          />
        ))}
      </div>

      <ImageModal
        src={selectedImage?.src || ""}
        alt={selectedImage?.alt || ""}
        isOpen={!!selectedImage}
        onClose={() => setSelectedImage(null)}
      />
    </>
  )
}
