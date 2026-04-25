"use client"

import { useEffect, useState, useRef } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { createClient } from "@/lib/supabase/client"
import {
  User, 
  Mail, 
  Phone, 
  Calendar, 
  GraduationCap, 
  BookOpen, 
  Hash,
  Camera,
  Pencil,
  Loader2,
  Check,
  AlertCircle,
  Eye,
  EyeOff,
  Lock,
  MapPin
} from "lucide-react"

interface UserProfile {
  id: string
  full_name: string
  email: string
  role: string
  phone: string | null
  student_id: string | null
  admission_number: string | null
  age: number | null
  date_of_birth: string | null
  gender: string | null
  parent_name: string | null
  parent_contact: string | null
  address: string | null
  profile_photo_url: string | null
  account_status: string
  profile_completed: boolean
  password_changed: boolean
  created_at: string
}

interface StudentEnrollment {
  class_name: string
  session_name: string
  term: string
}

interface SubjectEnrollment {
  subject_name: string
}

export default function StudentProfilePage() {
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null)
  const [enrollment, setEnrollment] = useState<StudentEnrollment | null>(null)
  const [subjects, setSubjects] = useState<SubjectEnrollment[]>([])
  const [loading, setLoading] = useState(true)
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false)
  const [isPasswordDialogOpen, setIsPasswordDialogOpen] = useState(false)
  const [isEmailDialogOpen, setIsEmailDialogOpen] = useState(false)
  const [isUploading, setIsUploading] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [showCurrentPassword, setShowCurrentPassword] = useState(false)
  const [showNewPassword, setShowNewPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)

  const [editForm, setEditForm] = useState({
    full_name: "",
    email: "",
    phone: "",
    age: "",
    date_of_birth: "",
    gender: "",
    parent_name: "",
    parent_contact: "",
    address: "",
  })

  const [passwordForm, setPasswordForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  })

  const [emailForm, setEmailForm] = useState({
    newEmail: "",
    confirmEmail: "",
    password: "",
  })

  const fileInputRef = useRef<HTMLInputElement>(null)
  const supabase = createClient()

  useEffect(() => {
    fetchProfile()
  }, [])

  async function fetchProfile() {
    const { data: { user } } = await supabase.auth.getUser()
    
    if (user) {
      const { data: profile } = await supabase
        .from("users")
        .select("*")
        .eq("id", user.id)
        .single()
      
      if (profile) {
        setUserProfile(profile)
        setEditForm({
          full_name: profile.full_name || "",
          email: profile.email || "",
          phone: profile.phone || "",
          age: profile.age ? String(profile.age) : "",
          date_of_birth: profile.date_of_birth || "",
          gender: profile.gender || "",
          parent_name: profile.parent_name || "",
          parent_contact: profile.parent_contact || "",
          address: profile.address || "",
        })
      }

      const { data: enrollmentData } = await supabase
        .from("student_enrollments_v2")
        .select(`
          classes:class_id (class_name),
          academic_sessions:session_id (session_name, term)
        `)
        .eq("student_id", user.id)
        .single()

      if (enrollmentData) {
        const classData = enrollmentData.classes as unknown as { class_name: string }
        const sessionData = enrollmentData.academic_sessions as unknown as { session_name: string, term: string }
        setEnrollment({
          class_name: classData?.class_name || "Not Assigned",
          session_name: sessionData?.session_name || "Not Assigned",
          term: sessionData?.term || "",
        })
      }

      const { data: subjectEnrollments } = await supabase
        .from("student_subject_enrollments")
        .select(`
          subjects:subject_id (subject_name)
        `)
        .eq("student_id", user.id)
        .eq("status", "active")

      if (subjectEnrollments) {
        const subjectList = subjectEnrollments.map(se => ({
          subject_name: (se.subjects as unknown as { subject_name: string })?.subject_name || "Unknown"
        }))
        setSubjects(subjectList)
      }
    }
    
    setLoading(false)
  }

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file || !userProfile) return

    setIsUploading(true)

    try {
      const formData = new FormData()
      formData.append("file", file)
      if (userProfile.profile_photo_url) {
        formData.append("oldUrl", userProfile.profile_photo_url)
      }

      const response = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || "Upload failed")
      }

      const data = await response.json()
      setUserProfile({ ...userProfile, profile_photo_url: data.url })
    } catch (error) {
      console.error("Photo upload error:", error)
      alert("Failed to upload photo. Please try again.")
    } finally {
      setIsUploading(false)
      if (fileInputRef.current) {
        fileInputRef.current.value = ""
      }
    }
  }

  const handleSaveProfile = async () => {
    if (!userProfile) return

    setIsSaving(true)

    try {
      const { error } = await supabase
        .from("users")
        .update({
          full_name: editForm.full_name,
          email: editForm.email,
          phone: editForm.phone || null,
          age: editForm.age ? parseInt(editForm.age) : null,
          date_of_birth: editForm.date_of_birth || null,
          gender: editForm.gender || null,
          parent_name: editForm.parent_name || null,
          parent_contact: editForm.parent_contact || null,
          address: editForm.address || null,
          profile_completed: true,
        })
        .eq("id", userProfile.id)

      if (error) throw error

      setUserProfile({
        ...userProfile,
        full_name: editForm.full_name,
        email: editForm.email,
        phone: editForm.phone || null,
        age: editForm.age ? parseInt(editForm.age) : null,
        date_of_birth: editForm.date_of_birth || null,
        gender: editForm.gender || null,
        parent_name: editForm.parent_name || null,
        parent_contact: editForm.parent_contact || null,
        address: editForm.address || null,
        profile_completed: true,
      })
      setIsEditDialogOpen(false)
      alert("Profile updated successfully!")
    } catch (error) {
      console.error("Save profile error:", error)
      alert("Failed to save profile. Please try again.")
    } finally {
      setIsSaving(false)
    }
  }

  const handleChangePassword = async () => {
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      alert("New passwords do not match!")
      return
    }

    if (passwordForm.newPassword.length < 6) {
      alert("Password must be at least 6 characters long.")
      return
    }

    setIsSaving(true)

    try {
      // Call API to update password (handles both Supabase Auth and bcrypt hash in users table)
      const response = await fetch("/api/student/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentPassword: passwordForm.currentPassword,
          newPassword: passwordForm.newPassword,
        }),
      })

      const result = await response.json()

      if (!response.ok) {
        throw new Error(result.error || "Failed to change password")
      }

      if (userProfile) {
        setUserProfile({ ...userProfile, password_changed: true })
      }

      alert("Password changed successfully!")
      setPasswordForm({ currentPassword: "", newPassword: "", confirmPassword: "" })
      setIsPasswordDialogOpen(false)
    } catch (error: any) {
      console.error("Password change error:", error)
      alert(error.message || "Failed to change password. Please try again.")
    } finally {
      setIsSaving(false)
    }
  }

  const handleChangeEmail = async () => {
    if (emailForm.newEmail !== emailForm.confirmEmail) {
      alert("Emails do not match!")
      return
    }

    if (!emailForm.newEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailForm.newEmail)) {
      alert("Please enter a valid email address.")
      return
    }

    if (!userProfile) return
    setIsSaving(true)

    try {
      // Students use placeholder emails for auth — only update the users table directly
      const { error } = await supabase
        .from("users")
        .update({ email: emailForm.newEmail })
        .eq("id", userProfile.id)

      if (error) throw error

      setUserProfile({ ...userProfile, email: emailForm.newEmail })
      alert("Email address updated successfully!")
      setEmailForm({ newEmail: "", confirmEmail: "", password: "" })
      setIsEmailDialogOpen(false)
    } catch (error) {
      console.error("Email change error:", error)
      alert("Failed to update email. Please try again.")
    } finally {
      setIsSaving(false)
    }
  }

  const displayName = userProfile?.full_name || "Student"
  const initials = displayName
    .split(" ")
    .map((n: string) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2)

  const profileCompletion = userProfile?.profile_completed ? 100 : 40

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-8 w-48 bg-muted animate-pulse rounded" />
        <Card>
          <CardContent className="p-6">
            <div className="h-48 bg-muted animate-pulse rounded" />
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Profile Header Card */}
      <Card>
        <CardContent className="p-6">
          <div className="flex flex-col sm:flex-row items-center sm:items-start gap-5">
            {/* Avatar with upload */}
            <div className="relative shrink-0">
              <Avatar className="h-24 w-24">
                <AvatarImage src={userProfile?.profile_photo_url || ""} alt={displayName} />
                <AvatarFallback className="text-2xl font-bold bg-primary text-primary-foreground">
                  {initials}
                </AvatarFallback>
              </Avatar>
              <button
                onClick={() => fileInputRef.current?.click()}
                disabled={isUploading}
                className="absolute -bottom-1 -right-1 p-1.5 rounded-full bg-primary text-primary-foreground shadow-md hover:bg-primary/90 transition-colors"
                aria-label="Change profile photo"
              >
                {isUploading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Camera className="h-3.5 w-3.5" />
                )}
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handlePhotoUpload}
              />
            </div>

            {/* Name & info */}
            <div className="flex-1 min-w-0 text-center sm:text-left">
              <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                <h2 className="text-xl font-bold text-foreground truncate">{displayName}</h2>
                <Button
                  variant="ghost"
                  size="sm"
                  className="gap-1.5 text-muted-foreground h-7 px-2 self-center"
                  onClick={() => setIsEditDialogOpen(true)}
                >
                  <Pencil className="h-3.5 w-3.5" />
                  Edit Name
                </Button>
              </div>
              <p className="text-sm text-muted-foreground mt-0.5">
                {userProfile?.student_id || userProfile?.admission_number
                  ? `ID: ${userProfile.student_id || userProfile.admission_number}`
                  : "Student"}
              </p>
              <div className="flex flex-wrap gap-2 mt-2 justify-center sm:justify-start">
                <Badge variant="secondary" className="capitalize">
                  {userProfile?.gender || "Student"}
                </Badge>
                {userProfile?.profile_completed ? (
                  <Badge className="bg-green-100 text-green-800">
                    <Check className="h-3 w-3 mr-1" />
                    Profile Complete
                  </Badge>
                ) : (
                  <Badge className="bg-amber-100 text-amber-800">
                    Incomplete Profile
                  </Badge>
                )}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Profile Completion Banner */}
      {!userProfile?.profile_completed && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 flex items-start gap-3">
          <AlertCircle className="h-5 w-5 text-blue-600 flex-shrink-0 mt-0.5" />
          <div className="flex-1">
            <h3 className="font-semibold text-blue-900">Complete Your Profile</h3>
            <p className="text-sm text-blue-800 mt-1">
              Please update your personal information including date of birth, parent details, and contact information.
            </p>
            <div className="mt-2 w-full bg-blue-200 rounded-full h-2">
              <div className="bg-blue-600 h-2 rounded-full" style={{ width: `${profileCompletion}%` }} />
            </div>
          </div>
        </div>
      )}

      <Card>
        <CardContent className="p-6">
          <Tabs defaultValue="personal" className="w-full">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="personal">Personal Information</TabsTrigger>
              <TabsTrigger value="security">Security</TabsTrigger>
            </TabsList>

            <TabsContent value="personal" className="mt-4 space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                <div className="flex items-center gap-3 text-sm">
                  <div className="p-2 rounded-lg bg-muted">
                    <User className="h-4 w-4 text-muted-foreground" />
                  </div>
                  <div>
                    <p className="text-muted-foreground">Student ID</p>
                    <p className="font-mono font-medium text-foreground">
                      {userProfile?.student_id || userProfile?.admission_number || "-"}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 text-sm">
                  <div className="p-2 rounded-lg bg-muted">
                    <User className="h-4 w-4 text-muted-foreground" />
                  </div>
                  <div>
                    <p className="text-muted-foreground">Full Name</p>
                    <p className="font-medium text-foreground">{userProfile?.full_name || "-"}</p>
                  </div>
                </div>

                <div className="flex items-center gap-3 text-sm">
                  <div className="p-2 rounded-lg bg-muted">
                    <Mail className="h-4 w-4 text-muted-foreground" />
                  </div>
                  <div>
                    <p className="text-muted-foreground">Email</p>
                    <p className="font-medium text-foreground break-all">{userProfile?.email || "-"}</p>
                  </div>
                </div>

                <div className="flex items-center gap-3 text-sm">
                  <div className="p-2 rounded-lg bg-muted">
                    <Calendar className="h-4 w-4 text-muted-foreground" />
                  </div>
                  <div>
                    <p className="text-muted-foreground">Age</p>
                    <p className="font-medium text-foreground">{userProfile?.age || "-"}</p>
                  </div>
                </div>

                <div className="flex items-center gap-3 text-sm">
                  <div className="p-2 rounded-lg bg-muted">
                    <Calendar className="h-4 w-4 text-muted-foreground" />
                  </div>
                  <div>
                    <p className="text-muted-foreground">Date of Birth</p>
                    <p className="font-medium text-foreground">
                      {userProfile?.date_of_birth
                        ? new Date(userProfile.date_of_birth).toLocaleDateString()
                        : "-"}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 text-sm">
                  <div className="p-2 rounded-lg bg-muted">
                    <User className="h-4 w-4 text-muted-foreground" />
                  </div>
                  <div>
                    <p className="text-muted-foreground">Gender</p>
                    <p className="font-medium text-foreground capitalize">
                      {userProfile?.gender || "Not provided"}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 text-sm md:col-span-2">
                  <div className="p-2 rounded-lg bg-muted">
                    <User className="h-4 w-4 text-muted-foreground" />
                  </div>
                  <div className="flex-1">
                    <p className="text-muted-foreground">Parent/Guardian Name</p>
                    <p className="font-medium text-foreground">
                      {userProfile?.parent_name || "Not provided"}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 text-sm md:col-span-2">
                  <div className="p-2 rounded-lg bg-muted">
                    <Phone className="h-4 w-4 text-muted-foreground" />
                  </div>
                  <div className="flex-1">
                    <p className="text-muted-foreground">Parent Contact Number</p>
                    <p className="font-medium text-foreground">
                      {userProfile?.parent_contact || "Not provided"}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 text-sm md:col-span-2">
                  <div className="p-2 rounded-lg bg-muted">
                    <MapPin className="h-4 w-4 text-muted-foreground" />
                  </div>
                  <div className="flex-1">
                    <p className="text-muted-foreground">Address</p>
                    <p className="font-medium text-foreground">
                      {userProfile?.address || "Not provided"}
                    </p>
                  </div>
                </div>
              </div>
              <Button onClick={() => setIsEditDialogOpen(true)} className="gap-2 w-full">
                <Pencil className="h-4 w-4" />
                Edit Personal Information
              </Button>
            </TabsContent>

            <TabsContent value="security" className="mt-4 space-y-4">
              <div className="space-y-3">
                <div className="p-4 border rounded-lg">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="font-semibold text-foreground">Password</h4>
                      <p className="text-sm text-muted-foreground">
                        {userProfile?.password_changed ? "You have changed your default password" : "Using default password"}
                      </p>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setIsPasswordDialogOpen(true)}
                      className="gap-2"
                    >
                      <Lock className="h-4 w-4" />
                      Change Password
                    </Button>
                  </div>
                </div>

                <div className="p-4 border rounded-lg">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="font-semibold text-foreground">Email Address</h4>
                      <p className="text-sm text-muted-foreground break-all">{userProfile?.email}</p>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setIsEmailDialogOpen(true)}
                      className="gap-2"
                    >
                      <Mail className="h-4 w-4" />
                      Change Email
                    </Button>
                  </div>
                </div>
              </div>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      {/* Academic Information */}
      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <GraduationCap className="h-5 w-5 text-primary" />
              Current Class
            </CardTitle>
            <CardDescription>Your class assignment for the current session</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-foreground">
              {enrollment?.class_name || "Not Enrolled"}
            </div>
            <div className="mt-2 space-y-1">
              <p className="text-sm text-muted-foreground">
                Session: {enrollment?.session_name || "Not Assigned"}
              </p>
              {enrollment?.term && (
                <Badge className="bg-primary/10 text-primary">
                  {enrollment.term} Term
                </Badge>
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BookOpen className="h-5 w-5 text-primary" />
              Enrolled Subjects
            </CardTitle>
            <CardDescription>Subjects you are enrolled in</CardDescription>
          </CardHeader>
          <CardContent>
            {subjects.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {subjects.map((subject, index) => (
                  <Badge key={index} variant="secondary">
                    {subject.subject_name}
                  </Badge>
                ))}
              </div>
            ) : (
              <p className="text-muted-foreground text-sm">No subjects enrolled yet</p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Edit Personal Information Dialog */}
      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit Personal Information</DialogTitle>
            <DialogDescription>
              Update your personal and contact details
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="full_name">Full Name</Label>
              <Input
                id="full_name"
                value={editForm.full_name}
                onChange={(e) => setEditForm({ ...editForm, full_name: e.target.value })}
                placeholder="Enter your full name"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="age">Age</Label>
              <Input
                id="age"
                type="number"
                value={editForm.age}
                onChange={(e) => setEditForm({ ...editForm, age: e.target.value })}
                placeholder="Enter your age"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="email">Email Address</Label>
              <Input
                id="email"
                type="email"
                value={editForm.email}
                onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                placeholder="Enter your email"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="date_of_birth">Date of Birth</Label>
              <Input
                id="date_of_birth"
                type="date"
                value={editForm.date_of_birth}
                onChange={(e) => setEditForm({ ...editForm, date_of_birth: e.target.value })}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="gender">Gender</Label>
              <Select value={editForm.gender} onValueChange={(value) => setEditForm({ ...editForm, gender: value })}>
                <SelectTrigger id="gender">
                  <SelectValue placeholder="Select your gender" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="male">Male</SelectItem>
                  <SelectItem value="female">Female</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="phone">Phone Number (Your Contact)</Label>
              <Input
                id="phone"
                value={editForm.phone}
                onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                placeholder="Enter your phone number"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="parent_name">Parent/Guardian Name</Label>
              <Input
                id="parent_name"
                value={editForm.parent_name}
                onChange={(e) => setEditForm({ ...editForm, parent_name: e.target.value })}
                placeholder="Enter parent or guardian name"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="parent_contact">Parent Contact Number</Label>
              <Input
                id="parent_contact"
                value={editForm.parent_contact}
                onChange={(e) => setEditForm({ ...editForm, parent_contact: e.target.value })}
                placeholder="Enter parent contact number"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="address">Address (Optional)</Label>
              <Input
                id="address"
                value={editForm.address}
                onChange={(e) => setEditForm({ ...editForm, address: e.target.value })}
                placeholder="Enter your address"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsEditDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSaveProfile} disabled={isSaving}>
              {isSaving ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Saving...
                </>
              ) : (
                <>
                  <Check className="h-4 w-4 mr-2" />
                  Save Changes
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Change Password Dialog */}
      <Dialog open={isPasswordDialogOpen} onOpenChange={setIsPasswordDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Change Password</DialogTitle>
            <DialogDescription>
              Enter a new password for your account
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="current_password">Current Password</Label>
              <div className="relative">
                <Input
                  id="current_password"
                  type={showCurrentPassword ? "text" : "password"}
                  value={passwordForm.currentPassword}
                  onChange={(e) => setPasswordForm({ ...passwordForm, currentPassword: e.target.value })}
                  placeholder="Enter your current password"
                  className="pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  {showCurrentPassword ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="new_password">New Password</Label>
              <div className="relative">
                <Input
                  id="new_password"
                  type={showNewPassword ? "text" : "password"}
                  value={passwordForm.newPassword}
                  onChange={(e) => setPasswordForm({ ...passwordForm, newPassword: e.target.value })}
                  placeholder="Enter new password"
                  className="pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowNewPassword(!showNewPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  {showNewPassword ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="confirm_password">Confirm Password</Label>
              <div className="relative">
                <Input
                  id="confirm_password"
                  type={showConfirmPassword ? "text" : "password"}
                  value={passwordForm.confirmPassword}
                  onChange={(e) => setPasswordForm({ ...passwordForm, confirmPassword: e.target.value })}
                  placeholder="Confirm new password"
                  className="pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  {showConfirmPassword ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
                </button>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsPasswordDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleChangePassword} disabled={isSaving}>
              {isSaving ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Changing...
                </>
              ) : (
                <>
                  <Check className="h-4 w-4 mr-2" />
                  Change Password
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Change Email Dialog */}
      <Dialog open={isEmailDialogOpen} onOpenChange={setIsEmailDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Change Email Address</DialogTitle>
            <DialogDescription>
              Enter your new email address. You'll need to confirm it via email.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="new_email">New Email Address</Label>
              <Input
                id="new_email"
                type="email"
                value={emailForm.newEmail}
                onChange={(e) => setEmailForm({ ...emailForm, newEmail: e.target.value })}
                placeholder="Enter new email address"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="confirm_email">Confirm Email Address</Label>
              <Input
                id="confirm_email"
                type="email"
                value={emailForm.confirmEmail}
                onChange={(e) => setEmailForm({ ...emailForm, confirmEmail: e.target.value })}
                placeholder="Confirm new email address"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsEmailDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleChangeEmail} disabled={isSaving}>
              {isSaving ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Processing...
                </>
              ) : (
                <>
                  <Check className="h-4 w-4 mr-2" />
                  Change Email
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
