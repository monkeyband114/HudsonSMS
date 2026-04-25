import type { LucideIcon } from "lucide-react"

interface StatCardProps {
  icon: LucideIcon
  value: string
  label: string
}

export function StatCard({ icon: Icon, value, label }: StatCardProps) {
  return (
    <div className="flex flex-col items-center p-6 bg-background rounded-lg border-2 border-secondary/30 hover:border-secondary transition-colors">
      <div className="w-14 h-14 bg-secondary/20 rounded-full flex items-center justify-center mb-3">
        <Icon className="h-7 w-7 text-accent" />
      </div>
      <span className="text-3xl font-bold text-primary">{value}</span>
      <span className="text-muted-foreground text-sm text-center">{label}</span>
    </div>
  )
}
