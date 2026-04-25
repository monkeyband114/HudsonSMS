import { Card } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"

export default function StudentLoginLoading() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-sky-50 via-background to-blue-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <Card className="shadow-xl border-0 bg-background/95 backdrop-blur">
          <div className="p-8 space-y-6">
            {/* Logo placeholder */}
            <div className="flex justify-center">
              <Skeleton className="w-20 h-20 rounded-full" />
            </div>
            
            {/* Title placeholder */}
            <div className="space-y-2 text-center">
              <Skeleton className="h-4 w-32 mx-auto" />
              <Skeleton className="h-6 w-48 mx-auto" />
              <Skeleton className="h-4 w-56 mx-auto" />
            </div>

            {/* Form placeholders */}
            <div className="space-y-4">
              <div className="space-y-2">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-11 w-full" />
              </div>
              <div className="space-y-2">
                <Skeleton className="h-4 w-20" />
                <Skeleton className="h-11 w-full" />
              </div>
              <Skeleton className="h-11 w-full" />
            </div>

            {/* Footer placeholders */}
            <div className="space-y-2 text-center">
              <Skeleton className="h-4 w-40 mx-auto" />
              <Skeleton className="h-4 w-24 mx-auto" />
            </div>
          </div>
        </Card>
      </div>
    </div>
  )
}
