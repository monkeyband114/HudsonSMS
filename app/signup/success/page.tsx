import Link from "next/link"
import { AuthCard } from "@/components/auth-card"
import { Button } from "@/components/ui/button"
import { CheckCircle, UserCheck, Clock } from "lucide-react"

export default function SignUpSuccessPage() {
  return (
    <AuthCard
      title="Registration Complete"
      footer={
        <div className="space-y-2">
          <p>
            <Link href="/" className="text-muted-foreground hover:text-foreground transition-colors">
              Back to Home
            </Link>
          </p>
        </div>
      }
    >
      <div className="text-center space-y-6">
        <div className="flex justify-center">
          <div className="relative">
            <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center">
              <UserCheck className="h-10 w-10 text-green-600" />
            </div>
            <div className="absolute -bottom-1 -right-1 w-8 h-8 bg-green-100 rounded-full flex items-center justify-center">
              <CheckCircle className="h-5 w-5 text-green-600" />
            </div>
          </div>
        </div>

        <div className="space-y-3">
          <h3 className="text-lg font-semibold text-foreground">
            Account Created Successfully!
          </h3>
          <p className="text-muted-foreground text-sm leading-relaxed">
            Your account has been created. Please note that your account is currently pending approval by an administrator.
          </p>
        </div>

        <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 text-sm text-amber-800">
          <div className="flex items-center gap-2 justify-center">
            <Clock className="h-4 w-4" />
            <p className="font-medium">Pending Approval</p>
          </div>
          <p className="mt-2 text-amber-700">
            An administrator will review and activate your account. You will be able to log in once approved.
          </p>
        </div>

        <Button asChild className="w-full bg-primary hover:bg-primary/90 text-primary-foreground">
          <Link href="/login">
            Go to Login
          </Link>
        </Button>
      </div>
    </AuthCard>
  )
}
