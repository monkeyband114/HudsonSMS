"use client"

import { useRef, useState } from "react"
import { Camera, Loader2 } from "lucide-react"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"

interface ProfilePhotoUploadProps {
  currentPhotoUrl: string | null
  initials: string
  size?: "sm" | "md" | "lg"
  onUploadSuccess: (newUrl: string) => void
  onUploadError?: (message: string) => void
}

const sizeMap = {
  sm: { avatar: "h-16 w-16", icon: "h-3 w-3", fallback: "text-lg" },
  md: { avatar: "h-24 w-24", icon: "h-4 w-4", fallback: "text-2xl" },
  lg: { avatar: "h-32 w-32", icon: "h-5 w-5", fallback: "text-3xl" },
}

export function ProfilePhotoUpload({
  currentPhotoUrl,
  initials,
  size = "lg",
  onUploadSuccess,
  onUploadError,
}: ProfilePhotoUploadProps) {
  const [uploading, setUploading] = useState(false)
  const [localPreview, setLocalPreview] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const { avatar, icon, fallback } = sizeMap[size]

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    // Validate type
    const allowed = ["image/jpeg", "image/png", "image/gif", "image/webp"]
    if (!allowed.includes(file.type)) {
      onUploadError?.("Only JPEG, PNG, GIF or WebP images are allowed.")
      return
    }

    // Validate size — 5 MB max
    if (file.size > 5 * 1024 * 1024) {
      onUploadError?.("Image must be smaller than 5 MB.")
      return
    }

    // Show instant local preview
    const reader = new FileReader()
    reader.onloadend = () => setLocalPreview(reader.result as string)
    reader.readAsDataURL(file)

    setUploading(true)

    try {
      const formData = new FormData()
      formData.append("file", file)
      if (currentPhotoUrl) {
        formData.append("oldUrl", currentPhotoUrl)
      }

      const res = await fetch("/api/upload", { method: "POST", body: formData })
      const json = await res.json()

      if (!res.ok) throw new Error(json.error || "Upload failed")

      setLocalPreview(null)
      onUploadSuccess(json.url)
    } catch (err) {
      setLocalPreview(null)
      onUploadError?.(err instanceof Error ? err.message : "Upload failed. Please try again.")
    } finally {
      setUploading(false)
      if (fileInputRef.current) fileInputRef.current.value = ""
    }
  }

  const displaySrc = localPreview ?? currentPhotoUrl ?? undefined

  return (
    <div className="relative group w-fit">
      <Avatar className={`${avatar} border-4 border-primary/10`}>
        <AvatarImage src={displaySrc} alt="Profile photo" />
        <AvatarFallback className={`${fallback} font-bold bg-primary text-primary-foreground`}>
          {initials}
        </AvatarFallback>
      </Avatar>

      {/* Hover overlay */}
      <button
        type="button"
        onClick={() => fileInputRef.current?.click()}
        disabled={uploading}
        aria-label="Change profile photo"
        className="absolute inset-0 flex items-center justify-center rounded-full bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity duration-200 cursor-pointer disabled:cursor-not-allowed"
      >
        {uploading ? (
          <Loader2 className={`${icon} text-white animate-spin`} />
        ) : (
          <Camera className={`${icon} text-white`} />
        )}
      </button>

      {/* Uploading ring */}
      {uploading && (
        <span className="absolute inset-0 rounded-full border-2 border-primary border-t-transparent animate-spin pointer-events-none" />
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/gif,image/webp"
        onChange={handleFileChange}
        className="hidden"
      />
    </div>
  )
}
