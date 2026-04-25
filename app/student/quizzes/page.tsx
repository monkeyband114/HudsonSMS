"use client"

import { useEffect, useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { HelpCircle, Clock, CheckCircle, Play, Trophy, Calendar, BookOpen } from "lucide-react"

interface Quiz {
  id: string
  title: string
  subject: string
  teacher: string
  duration: string
  questions: number
  dueDate: string
  status: "available" | "completed" | "expired"
  score?: number
  maxScore: number
}

export default function StudentQuizzesPage() {
  const [loading, setLoading] = useState(true)

  // Sample quizzes data
  const quizzes: Quiz[] = [
    {
      id: "1",
      title: "Algebra Basics Quiz",
      subject: "Mathematics",
      teacher: "Mr. Adeyemi",
      duration: "30 mins",
      questions: 20,
      dueDate: "Jan 30, 2026",
      status: "available",
      maxScore: 100,
    },
    {
      id: "2",
      title: "Grammar Test",
      subject: "English Language",
      teacher: "Mrs. Okonkwo",
      duration: "25 mins",
      questions: 25,
      dueDate: "Feb 1, 2026",
      status: "available",
      maxScore: 100,
    },
    {
      id: "3",
      title: "Plant Biology Quiz",
      subject: "Basic Science",
      teacher: "Mr. Ibrahim",
      duration: "20 mins",
      questions: 15,
      dueDate: "Jan 28, 2026",
      status: "available",
      maxScore: 100,
    },
    {
      id: "4",
      title: "Nigerian Geography",
      subject: "Social Studies",
      teacher: "Mrs. Chukwu",
      duration: "30 mins",
      questions: 20,
      dueDate: "Jan 22, 2026",
      status: "completed",
      score: 85,
      maxScore: 100,
    },
    {
      id: "5",
      title: "Computer Basics",
      subject: "Computer Studies",
      teacher: "Mr. Balogun",
      duration: "20 mins",
      questions: 15,
      dueDate: "Jan 18, 2026",
      status: "completed",
      score: 92,
      maxScore: 100,
    },
    {
      id: "6",
      title: "Fractions Quiz",
      subject: "Mathematics",
      teacher: "Mr. Adeyemi",
      duration: "25 mins",
      questions: 18,
      dueDate: "Jan 10, 2026",
      status: "expired",
      maxScore: 100,
    },
  ]

  useEffect(() => {
    const timer = setTimeout(() => setLoading(false), 500)
    return () => clearTimeout(timer)
  }, [])

  const availableQuizzes = quizzes.filter(q => q.status === "available")
  const completedQuizzes = quizzes.filter(q => q.status === "completed")
  const expiredQuizzes = quizzes.filter(q => q.status === "expired")

  const averageScore = completedQuizzes.length > 0
    ? Math.round(completedQuizzes.reduce((acc, q) => acc + (q.score || 0), 0) / completedQuizzes.length)
    : 0

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "available":
        return <Badge className="bg-green-100 text-green-800">Available</Badge>
      case "completed":
        return <Badge className="bg-blue-100 text-blue-800">Completed</Badge>
      case "expired":
        return <Badge className="bg-gray-100 text-gray-800">Expired</Badge>
      default:
        return null
    }
  }

  const QuizCard = ({ quiz }: { quiz: Quiz }) => (
    <div className="p-4 rounded-lg border bg-background hover:bg-muted/50 transition-colors">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-start gap-3 flex-1 min-w-0">
          <div className="p-2 rounded-lg bg-primary/10">
            <HelpCircle className="h-5 w-5 text-primary" />
          </div>
          <div className="flex-1 min-w-0">
            <h3 className="font-medium text-foreground">{quiz.title}</h3>
            <p className="text-sm text-primary mt-1">{quiz.subject}</p>
            <p className="text-xs text-muted-foreground mt-1">By {quiz.teacher}</p>
            <div className="flex flex-wrap items-center gap-4 mt-3 text-sm text-muted-foreground">
              <div className="flex items-center gap-1">
                <Clock className="h-4 w-4" />
                <span>{quiz.duration}</span>
              </div>
              <div className="flex items-center gap-1">
                <BookOpen className="h-4 w-4" />
                <span>{quiz.questions} questions</span>
              </div>
              <div className="flex items-center gap-1">
                <Calendar className="h-4 w-4" />
                <span>Due: {quiz.dueDate}</span>
              </div>
            </div>
          </div>
        </div>
        <div className="text-right shrink-0">
          {getStatusBadge(quiz.status)}
          {quiz.score !== undefined && (
            <p className="text-lg font-bold text-foreground mt-2">
              {quiz.score}%
            </p>
          )}
        </div>
      </div>
      {quiz.status === "available" && (
        <div className="mt-4 pt-4 border-t">
          <Button size="sm" className="w-full">
            <Play className="h-4 w-4 mr-2" />
            Start Quiz
          </Button>
        </div>
      )}
      {quiz.status === "completed" && (
        <div className="mt-4 pt-4 border-t">
          <Button size="sm" variant="outline" className="w-full">
            View Results
          </Button>
        </div>
      )}
    </div>
  )

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-8 w-48 bg-muted animate-pulse rounded" />
        <div className="grid gap-4 md:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <Card key={i}>
              <CardContent className="p-6">
                <div className="h-16 bg-muted animate-pulse rounded" />
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div>
        <h1 className="text-2xl font-bold text-foreground">My Quizzes</h1>
        <p className="text-muted-foreground">Take quizzes and track your progress</p>
      </div>

      {/* Summary Cards */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Available
            </CardTitle>
            <Play className="h-4 w-4 text-green-600" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-foreground">{availableQuizzes.length}</div>
            <p className="text-xs text-muted-foreground mt-1">Ready to take</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Completed
            </CardTitle>
            <CheckCircle className="h-4 w-4 text-blue-600" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-foreground">{completedQuizzes.length}</div>
            <p className="text-xs text-muted-foreground mt-1">Finished</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Average Score
            </CardTitle>
            <Trophy className="h-4 w-4 text-yellow-600" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-foreground">{averageScore}%</div>
            <p className="text-xs text-muted-foreground mt-1">Overall performance</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total Quizzes
            </CardTitle>
            <HelpCircle className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-foreground">{quizzes.length}</div>
            <p className="text-xs text-muted-foreground mt-1">This term</p>
          </CardContent>
        </Card>
      </div>

      {/* Quizzes Tabs */}
      <Card>
        <CardHeader>
          <CardTitle>All Quizzes</CardTitle>
          <CardDescription>Take quizzes and view your results</CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="available" className="w-full">
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="available">
                Available ({availableQuizzes.length})
              </TabsTrigger>
              <TabsTrigger value="completed">
                Completed ({completedQuizzes.length})
              </TabsTrigger>
              <TabsTrigger value="expired">
                Expired ({expiredQuizzes.length})
              </TabsTrigger>
            </TabsList>

            <TabsContent value="available" className="mt-4 space-y-4">
              {availableQuizzes.length > 0 ? (
                availableQuizzes.map(quiz => (
                  <QuizCard key={quiz.id} quiz={quiz} />
                ))
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  <HelpCircle className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p>No quizzes available right now</p>
                </div>
              )}
            </TabsContent>

            <TabsContent value="completed" className="mt-4 space-y-4">
              {completedQuizzes.length > 0 ? (
                completedQuizzes.map(quiz => (
                  <QuizCard key={quiz.id} quiz={quiz} />
                ))
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  <CheckCircle className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p>No completed quizzes yet</p>
                </div>
              )}
            </TabsContent>

            <TabsContent value="expired" className="mt-4 space-y-4">
              {expiredQuizzes.length > 0 ? (
                expiredQuizzes.map(quiz => (
                  <QuizCard key={quiz.id} quiz={quiz} />
                ))
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  <Clock className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p>No expired quizzes</p>
                </div>
              )}
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  )
}
