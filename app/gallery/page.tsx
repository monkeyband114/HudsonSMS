"use client"

import { useState } from "react"
import Link from "next/link"
import { Navbar } from "@/components/navbar"
import { Footer } from "@/components/footer"
import { GalleryGrid, type GalleryImage } from "@/components/gallery-grid"
import { Button } from "@/components/ui/button"
import { ChevronRight, Home } from "lucide-react"

const allImages: GalleryImage[] = [
  {
    src: "/images/school/graduation-ceremony.jpeg",
    alt: "Graduation Ceremony - Class of 2026",
    category: "Events",
  },
  {
    src: "/images/school/career-day-engineering.jpeg",
    alt: "Career Day - Engineering Professionals",
    category: "Events",
  },
  {
    src: "/images/school/medical-career-day.jpeg",
    alt: "Medical Career Day - Healthcare Exploration",
    category: "Events",
  },
  {
    src: "/images/school/cultural-festival.jpeg",
    alt: "Cultural Festival Celebration",
    category: "Events",
  },
  {
    src: "/images/school/staff-traditional-attire.jpeg",
    alt: "Staff in Traditional Attire",
    category: "Events",
  },
  {
    src: "/images/school/event-gathering.jpeg",
    alt: "Community Event Gathering",
    category: "Events",
  },
  {
    src: "/images/school/school-group-photo.jpeg",
    alt: "Student Group Photo",
    category: "Students",
  },
  {
    src: "/images/school/talent-show-performance.jpeg",
    alt: "Talent Show Performance",
    category: "Events",
  },
]

const categories = ["All", "Events", "Students"]

export default function GalleryPage() {
  const [activeCategory, setActiveCategory] = useState("All")

  const filteredImages = activeCategory === "All" 
    ? allImages 
    : allImages.filter(img => img.category === activeCategory)

  return (
    <div className="flex flex-col min-h-screen">
      <Navbar />
      
      <main className="flex-1">
        {/* Breadcrumb */}
        <div className="bg-muted border-b border-border">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
            <nav className="flex items-center gap-2 text-sm">
              <Link href="/" className="text-muted-foreground hover:text-primary transition-colors flex items-center gap-1">
                <Home className="h-4 w-4" />
                Home
              </Link>
              <ChevronRight className="h-4 w-4 text-muted-foreground" />
              <span className="text-primary font-medium">Gallery</span>
            </nav>
          </div>
        </div>

        {/* Header Section */}
        <section className="bg-gradient-to-b from-muted to-background py-12 md:py-16">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
            <h1 className="text-3xl md:text-4xl font-bold text-primary mb-4">
              School Gallery
            </h1>
            <p className="text-muted-foreground max-w-2xl mx-auto">
              Explore moments from our vibrant school community. From career development programs 
              to cultural celebrations, see the many ways Hudson Group of Schools creates memorable experiences for our students.
            </p>
          </div>
        </section>

        {/* Category Filters */}
        <section className="py-8 bg-background border-b border-border">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex flex-wrap gap-3 justify-center">
              {categories.map((category) => (
                <Button
                  key={category}
                  variant={activeCategory === category ? "default" : "outline"}
                  onClick={() => setActiveCategory(category)}
                  className={
                    activeCategory === category 
                      ? "bg-primary text-primary-foreground hover:bg-primary/90" 
                      : "border-accent text-accent hover:bg-accent hover:text-accent-foreground bg-transparent"
                  }
                >
                  {category}
                </Button>
              ))}
            </div>
          </div>
        </section>

        {/* Gallery Grid */}
        <section className="py-12 md:py-16 bg-background">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            {filteredImages.length > 0 ? (
              <GalleryGrid images={filteredImages} columns={3} />
            ) : (
              <div className="text-center py-12">
                <p className="text-muted-foreground">No images found in this category.</p>
              </div>
            )}
          </div>
        </section>

        {/* CTA Section */}
        <section className="py-12 bg-muted">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
            <h2 className="text-xl md:text-2xl font-bold text-primary mb-4">
              Want to Be Part of Our Story?
            </h2>
            <p className="text-muted-foreground mb-6 max-w-xl mx-auto">
              Join the Hudson Group of Schools family and create lasting memories with us.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Link href="/signup">
                <Button className="bg-secondary text-secondary-foreground hover:bg-secondary/90">
                  Enroll Your Child
                </Button>
              </Link>
              <Link href="/">
                <Button variant="outline" className="border-primary text-primary hover:bg-primary hover:text-primary-foreground bg-transparent">
                  Back to Home
                </Button>
              </Link>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  )
}
