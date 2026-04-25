import Link from "next/link"
import Image from "next/image"
import { Navbar } from "@/components/navbar"
import { Footer } from "@/components/footer"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { HeroCarousel } from "@/components/hero-carousel"
import { EventCard } from "@/components/event-card"
import { StatCard } from "@/components/stat-card"
import { 
  GraduationCap, 
  BookOpen, 
  ClipboardList, 
  Users, 
  BarChart3, 
  Shield,
  Award,
  Calendar,
  Mail
} from "lucide-react"

const carouselSlides = [
  {
    image: "/images/school/classroom.jpeg",
    caption: "A Safe and Nurturing Learning Environment",
  },
  {
    image: "/images/school/playground.jpeg",
    caption: "Interactive Classroom Experiences",
  },
  {
    image: "/images/school/graduation.jpeg",
    caption: "Building Confidence from an Early Age",
  },
  {
    image: "/images/school/cultural-day.jpeg",
    caption: "Celebrating Our Rich Cultural Heritage",
  },
  {
    image: "/images/school/escurtion.jpeg",
    caption: "Teaching Children Through Live Interaction",
  },
]

const schoolEvents = [
  {
    image: "/images/school/cultural-day.jpeg",
    title: "Cultural Day Celebration",
    description: "Students showcase the rich diversity of Nigerian cultures through traditional attire, dance, and performances.",
    category: "Events",
  },
  {
    image: "/images/school/graduation.jpeg",
    title: "Graduation Ceremony",
    description: "Celebrating our pupils as they complete their primary education and move on to new academic adventures.",
    category: "Events",
  },
  {
    image: "/images/school/sports-day.jpeg",
    title: "Inter-House Sports Day",
    description: "Annual athletic competition where students compete in various sporting events representing their house teams.",
    category: "Sports",
  },
  {
    image: "/images/school/debates.jpeg",
    title: "Morning Assembly",
    description: "Daily gatherings that foster discipline, unity, and school spirit among our students and staff.",
    category: "Daily Life",
  },
  {
    image: "/images/school/debates.jpeg",
    title: "Reading Club Activities",
    description: "Encouraging a love for reading through interactive library sessions and book discussions.",
    category: "Academics",
  },
  {
    image: "/images/school/cultural-day2.jpeg",
    title: "Activities",
    description: "Students showcase their innovative projects and discoveries at our annual science exhibition.",
    category: "Academics",
  },
]

export default function HomePage() {
  return (
    <div className="flex flex-col min-h-screen">
      <Navbar />
      
      <main className="flex-1">
        {/* Hero Section */}
        <section className="bg-gradient-to-b from-muted to-background py-16 md:py-24">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
            <div className="max-w-3xl mx-auto">
              <h1 className="text-3xl md:text-5xl font-bold text-primary mb-6 text-balance">
                Welcome to First Step Unique Schools
              </h1>
              <p className="text-lg md:text-xl text-muted-foreground mb-4">
                Building Strong Foundations for Lifelong Learning
              </p>
              <p className="text-foreground/80 mb-10 leading-relaxed">
                Our comprehensive school management platform helps streamline student records, 
                teacher assignments, academic results, and administrative tasks - all in one secure, 
                easy-to-use digital environment.
              </p>
              
              <div className="flex flex-col sm:flex-row gap-4 justify-center">
                <Link href="/login?role=admin">
                  <Button size="lg" className="w-full sm:w-auto bg-primary hover:bg-primary/90 text-primary-foreground">
                    <Shield className="mr-2 h-5 w-5" />
                    Admin Login
                  </Button>
                </Link>
                <Link href="/login?role=teacher">
                  <Button size="lg" variant="outline" className="w-full sm:w-auto border-accent text-accent hover:bg-accent hover:text-accent-foreground bg-transparent">
                    <GraduationCap className="mr-2 h-5 w-5" />
                    Teacher Login
                  </Button>
                </Link>
                <Link href="/login?role=student">
                  <Button size="lg" variant="outline" className="w-full sm:w-auto border-secondary text-secondary-foreground bg-secondary hover:bg-secondary/90">
                    <BookOpen className="mr-2 h-5 w-5" />
                    Student Login
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* Image Carousel Section */}
        <section>
          <HeroCarousel slides={carouselSlides} autoPlayInterval={5000} />
        </section>

        {/* About the School Section */}
        <section className="py-16 md:py-24 bg-background" id="about">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col lg:flex-row gap-12 items-center">
              <div className="flex-1">
                <h2 className="text-2xl md:text-4xl font-bold text-primary mb-6">
                  About First Step Unique Schools
                </h2>
                <div className="space-y-4 text-foreground/80 leading-relaxed">
                  <p>
                    Founded with a vision to provide quality education in a nurturing environment, 
                    First Step Nursery and Primary Schools has been a beacon of academic excellence 
                    in our community. We believe that every child deserves the opportunity to discover 
                    their potential and develop into confident, capable individuals.
                  </p>
                  <p>
                    Our dedicated team of qualified educators employs modern teaching methodologies 
                    while preserving the core values of discipline, respect, and integrity. We provide 
                    a balanced curriculum that nurtures intellectual curiosity, creativity, and 
                    social-emotional development.
                  </p>
                  <p>
                    At First Step, we understand that early childhood education forms the foundation 
                    for lifelong learning. Our child-centered approach ensures that each pupil receives 
                    individual attention and support to thrive academically and personally.
                  </p>
                </div>
                <div className="mt-8">
                  <Link href="/gallery">
                    <Button className="bg-accent hover:bg-accent/90 text-accent-foreground">
                      Explore Our Gallery
                    </Button>
                  </Link>
                </div>
              </div>
              <div className="flex-1 relative">
                <div className="relative w-full aspect-[4/3] rounded-lg overflow-hidden shadow-xl">
                  <Image
                    src="/images/school/Bildingser.jpeg"
                    alt="First Step Schools Building"
                    fill
                    className="object-cover"
                  />
                </div>
                <div className="absolute -bottom-6 -left-6 w-32 h-32 bg-secondary rounded-lg flex items-center justify-center shadow-lg">
                  <div className="text-center">
                    <span className="block text-3xl font-bold text-secondary-foreground">11+</span>
                    <span className="text-sm text-secondary-foreground/80">Years of Excellence</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Quick Statistics Section */}
        <section className="py-12 bg-muted">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
              <StatCard icon={Users} value="300+" label="Enrolled Pupils" />
              <StatCard icon={GraduationCap} value="35+" label="Qualified Teachers" />
              <StatCard icon={Award} value="11+" label="Years of Excellence" />
              <StatCard icon={BookOpen} value="12" label="Academic Programs" />
            </div>
          </div>
        </section>

        {/* Features Section */}
        <section className="py-16 md:py-24 bg-background">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center mb-12">
              <h2 className="text-2xl md:text-4xl font-bold text-primary mb-4">
                Empowering Education Through Technology
              </h2>
              <p className="text-muted-foreground max-w-2xl mx-auto">
                Our platform provides comprehensive tools for students, teachers, and administrators 
                to collaborate effectively and achieve academic excellence.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              {/* Student Card */}
              <Card className="border-2 hover:border-accent transition-colors hover:shadow-lg">
                <CardHeader className="text-center pb-2">
                  <div className="mx-auto w-16 h-16 bg-accent/10 rounded-full flex items-center justify-center mb-4">
                    <Users className="h-8 w-8 text-accent" />
                  </div>
                  <CardTitle className="text-primary">Student Learning & Results Tracking</CardTitle>
                </CardHeader>
                <CardContent className="text-center text-muted-foreground">
                  <p>
                    Students can access their academic records, view assignments, 
                    check grades, and track their progress throughout the academic year. 
                    Parents can also monitor their children&apos;s performance.
                  </p>
                </CardContent>
              </Card>

              {/* Teacher Card */}
              <Card className="border-2 hover:border-accent transition-colors hover:shadow-lg">
                <CardHeader className="text-center pb-2">
                  <div className="mx-auto w-16 h-16 bg-accent/10 rounded-full flex items-center justify-center mb-4">
                    <ClipboardList className="h-8 w-8 text-accent" />
                  </div>
                  <CardTitle className="text-primary">Teacher Assignment & Assessment Management</CardTitle>
                </CardHeader>
                <CardContent className="text-center text-muted-foreground">
                  <p>
                    Teachers can create and manage assignments, record attendance, 
                    input grades, and generate progress reports for their classes. 
                    Streamlined tools make administrative tasks efficient.
                  </p>
                </CardContent>
              </Card>

              {/* Admin Card */}
              <Card className="border-2 hover:border-accent transition-colors hover:shadow-lg">
                <CardHeader className="text-center pb-2">
                  <div className="mx-auto w-16 h-16 bg-accent/10 rounded-full flex items-center justify-center mb-4">
                    <BarChart3 className="h-8 w-8 text-accent" />
                  </div>
                  <CardTitle className="text-primary">Administrative Control & Reporting</CardTitle>
                </CardHeader>
                <CardContent className="text-center text-muted-foreground">
                  <p>
                    Administrators have full access to manage student enrollments, 
                    staff records, academic calendars, and generate comprehensive 
                    reports for school-wide insights and decision-making.
                  </p>
                </CardContent>
              </Card>
            </div>
          </div>
        </section>

        {/* School Events & Activities Section */}
        <section className="py-16 md:py-24 bg-muted" id="events">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center mb-12">
              <h2 className="text-2xl md:text-4xl font-bold text-primary mb-4">
                School Events and Activities
              </h2>
              <p className="text-muted-foreground max-w-2xl mx-auto">
                Our vibrant school community engages in a variety of events and activities 
                that foster learning, creativity, and cultural appreciation.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
              {schoolEvents.map((event, index) => (
                <EventCard
                  key={index}
                  image={event.image}
                  title={event.title}
                  description={event.description}
                  category={event.category}
                />
              ))}
            </div>

            <div className="text-center mt-12">
              <Link href="/gallery">
                <Button size="lg" className="bg-primary hover:bg-primary/90 text-primary-foreground">
                  <Calendar className="mr-2 h-5 w-5" />
                  View Full Gallery
                </Button>
              </Link>
            </div>
          </div>
        </section>

        {/* CTA Section */}
        <section className="py-16 bg-background">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
            <h2 className="text-2xl md:text-3xl font-bold text-primary mb-4">
              Ready to Get Started?
            </h2>
            <p className="text-muted-foreground mb-8 max-w-xl mx-auto">
              Join our digital learning community and experience seamless school management.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Link href="/signup">
                <Button size="lg" className="w-full sm:w-auto bg-secondary text-secondary-foreground hover:bg-secondary/90">
                  Create an Account
                </Button>
              </Link>
              <Link href="/login">
                <Button size="lg" variant="outline" className="w-full sm:w-auto border-primary text-primary hover:bg-primary hover:text-primary-foreground bg-transparent">
                  Sign In
                </Button>
              </Link>
            </div>
          </div>
        </section>

        {/* Final CTA Reinforcement Section */}
        <section className="py-20 bg-primary">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
            <h2 className="text-2xl md:text-4xl font-bold text-primary-foreground mb-4 text-balance">
              Join a School Where Learning Comes First
            </h2>
            <p className="text-primary-foreground/80 mb-10 max-w-2xl mx-auto leading-relaxed">
              At First Step Unique Schools, we are committed to providing 
              a world-class education that prepares your child for a bright future. 
              Take the first step today.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Link href="/signup">
                <Button size="lg" className="w-full sm:w-auto bg-secondary text-secondary-foreground hover:bg-secondary/90">
                  Sign Up Now
                </Button>
              </Link>
              <Link href="#contact">
                <Button size="lg" variant="outline" className="w-full sm:w-auto border-primary-foreground text-primary-foreground hover:bg-primary-foreground hover:text-primary bg-transparent">
                  <Mail className="mr-2 h-5 w-5" />
                  Contact Us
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
