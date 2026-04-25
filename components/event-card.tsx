import Image from "next/image"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"

interface EventCardProps {
  image: string
  title: string
  description: string
  category?: string
}

export function EventCard({ image, title, description, category }: EventCardProps) {
  return (
    <Card className="overflow-hidden border-2 hover:border-accent transition-colors hover:shadow-lg group">
      <div className="aspect-[16/10] relative overflow-hidden">
        <Image
          src={image || "/placeholder.svg"}
          alt={title}
          fill
          className="object-cover transition-transform duration-300 group-hover:scale-105"
        />
        {category && (
          <span className="absolute top-3 left-3 px-3 py-1 bg-primary text-primary-foreground text-xs font-medium rounded-full">
            {category}
          </span>
        )}
      </div>
      <CardContent className="p-5">
        <h3 className="text-lg font-semibold text-primary mb-2">{title}</h3>
        <p className="text-muted-foreground text-sm mb-4 line-clamp-2">{description}</p>
        <Link href="/gallery">
          <Button 
            variant="outline" 
            size="sm" 
            className="border-accent text-accent hover:bg-accent hover:text-accent-foreground bg-transparent"
          >
            View Gallery
          </Button>
        </Link>
      </CardContent>
    </Card>
  )
}
