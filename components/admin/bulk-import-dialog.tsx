"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { Badge } from "@/components/ui/badge"
import { Loader2, Check, AlertCircle } from "lucide-react"

interface BulkImportDialogProps {
  isOpen: boolean
  onClose: () => void
  onSuccess: () => void
}

export default function BulkImportDialog({ isOpen, onClose, onSuccess }: BulkImportDialogProps) {
  const [studentNames, setStudentNames] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [result, setResult] = useState<any>(null)
  const [error, setError] = useState<string | null>(null)

  const handleImport = async () => {
    setError(null)
    setResult(null)

    // Parse names from textarea
    const names = studentNames
      .split("\n")
      .map((name) => name.trim())
      .filter((name) => name.length > 0)

    if (names.length === 0) {
      setError("Please enter at least one student name")
      return
    }

    setIsLoading(true)

    try {
      const response = await fetch("/api/admin/bulk-add-students", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studentNames: names }),
      })

      const data = await response.json()

      if (!response.ok) {
        setError(data.error || "Failed to import students")
        return
      }

      setResult(data)
      setStudentNames("")
      
      // Refresh students list after a short delay
      setTimeout(() => {
        onSuccess()
        handleClose()
      }, 2000)
    } catch (err) {
      setError(err instanceof Error ? err.message : "An error occurred during import")
    } finally {
      setIsLoading(false)
    }
  }

  const handleClose = () => {
    setStudentNames("")
    setResult(null)
    setError(null)
    onClose()
  }

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[600px] max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Bulk Import Students</DialogTitle>
          <DialogDescription>
            Enter one student name per line to bulk add students to the platform.
          </DialogDescription>
        </DialogHeader>

        {result ? (
          <div className="space-y-4">
            <div className="rounded-lg bg-green-50 border border-green-200 p-4">
              <div className="flex items-start gap-3">
                <Check className="h-5 w-5 text-green-600 flex-shrink-0 mt-0.5" />
                <div>
                  <h3 className="font-semibold text-green-900">Import Successful!</h3>
                  <p className="text-sm text-green-800 mt-1">
                    Successfully created {result.created} out of {result.total} student account(s).
                  </p>
                </div>
              </div>
            </div>

            {result.details && result.details.length > 0 && (
              <div className="space-y-2">
                <h4 className="font-semibold text-sm">Created Students:</h4>
                <div className="space-y-2 max-h-[300px] overflow-y-auto">
                  {result.details.map((detail: any, index: number) => (
                    <div key={index} className="bg-green-50 border border-green-200 rounded p-3 text-sm">
                      <p className="font-medium text-green-900">{detail.full_name}</p>
                      <p className="text-green-800">
                        <span className="font-mono">Student ID: {detail.student_id}</span>
                      </p>
                      <p className="text-green-800">
                        Temporary Password: <span className="font-mono">{detail.temporary_password}</span>
                      </p>
                      <p className="text-green-700 text-xs mt-1 italic">{detail.note}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            {error && (
              <div className="rounded-lg bg-red-50 border border-red-200 p-4">
                <div className="flex items-start gap-3">
                  <AlertCircle className="h-5 w-5 text-red-600 flex-shrink-0 mt-0.5" />
                  <div>
                    <h3 className="font-semibold text-red-900">Import Failed</h3>
                    <p className="text-sm text-red-800 mt-1">{error}</p>
                  </div>
                </div>
              </div>
            )}

            <div className="space-y-2">
              <label className="text-sm font-medium">Student Names</label>
              <Textarea
                placeholder="Enter student names (one per line)&#10;Example:&#10;John Doe&#10;Jane Smith&#10;Ahmed Hassan"
                value={studentNames}
                onChange={(e) => setStudentNames(e.target.value)}
                className="min-h-[200px] font-mono text-sm"
                disabled={isLoading}
              />
              <p className="text-xs text-muted-foreground">
                {studentNames.split("\n").filter((n) => n.trim().length > 0).length} student(s) to import
              </p>
            </div>
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={handleClose} disabled={isLoading}>
            {result ? "Close" : "Cancel"}
          </Button>
          {!result && (
            <Button onClick={handleImport} disabled={isLoading || studentNames.trim().length === 0}>
              {isLoading ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Importing...
                </>
              ) : (
                "Import Students"
              )}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
