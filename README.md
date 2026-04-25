# Hudson Group of Schools Management System

A comprehensive digital platform designed for Hudson Group of Schools to streamline educational administration, enhance communication, and improve academic outcomes through modern web technology.

## 🌟 Overview

This school management system provides a unified digital environment for administrators, teachers, and students to manage academic activities, track progress, and facilitate communication. Built with Next.js and powered by Supabase, it offers a secure, scalable solution for modern educational institutions.

## ✨ Features

### 👨‍💼 Administrator Portal

- **Student Management**: Enroll students, manage profiles, and track academic records
- **Teacher Oversight**: Assign teachers to classes and subjects, manage staff records
- **Class & Subject Management**: Create and organize academic classes and subjects
- **Academic Sessions**: Manage terms, sessions, and academic calendars
- **Fee Management**: Track student fees, payments, and financial records
- **Announcements**: Broadcast important messages to the school community
- **Messaging System**: Facilitate communication between admins, teachers, and students
- **Results Management**: Oversee academic assessments and report cards
- **Bulk Operations**: Import students, reset passwords, and manage enrollments

### 👩‍🏫 Teacher Portal

- **Class Management**: View assigned classes and student rosters
- **Assignment Creation**: Create and distribute assignments to students
- **Attendance Tracking**: Record daily attendance for classes
- **Grade Management**: Input and update student scores and assessments
- **Progress Reports**: Generate student progress reports and analytics
- **Communication**: Send messages to students and administrators

### 👨‍🎓 Student Portal

- **Academic Dashboard**: View grades, assignments, and academic progress
- **Assignment Access**: Download and submit assignments
- **Attendance Records**: Check attendance history and patterns
- **Results Viewing**: Access report cards and academic assessments
- **Profile Management**: Update personal information and preferences

## 🛠️ Tech Stack

- **Frontend**: Next.js 16, React 19, TypeScript
- **Styling**: Tailwind CSS, Radix UI components
- **Backend**: Supabase (PostgreSQL, Authentication, Storage)
- **Deployment**: Vercel
- **Analytics**: Vercel Analytics
- **Icons**: Lucide React
- **Forms**: React Hook Form with Zod validation
- **Charts**: Recharts for data visualization

## 🚀 Getting Started

### Prerequisites

- Node.js 18+
- pnpm package manager
- Supabase account

### Installation

1. **Clone the repository**

   ```bash
   git clone https://github.com/monkeyband114/HudsonSMS.git
   cd HudsonSMS
   ```

2. **Install dependencies**

   ```bash
   pnpm install
   ```

3. **Environment Setup**

   Create a `.env.local` file in the root directory:

   ```env
   # Supabase Configuration
   NEXT_PUBLIC_SUPABASE_URL=your_supabase_project_url
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
   SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_role_key

   # Optional: Vercel Analytics
   NEXT_PUBLIC_VERCEL_ANALYTICS=true
   ```

4. **Database Setup**

   Run the SQL scripts in the `scripts/` directory in order:

   ```bash
   # Connect to your Supabase database and run these scripts:
   # 001_create_admins_table.sql
   # 002_create_core_schema.sql
   # 003_add_profile_photo.sql
   # ... (run all scripts in numerical order)
   ```

5. **Development Server**

   ```bash
   pnpm dev
   ```

   Open [http://localhost:3000](http://localhost:3000) in your browser.

### Database Schema

The system uses a comprehensive PostgreSQL schema with the following key tables:

- `users` - Unified user table for all roles
- `classes` - Academic class definitions
- `subjects` - Subjects organized by class
- `academic_sessions` - Term and session management
- `assignments` - Teacher-created assignments
- `student_scores` - Academic assessment records
- `attendance` - Daily attendance tracking
- `fees` - Financial transaction records
- `messages` - Inter-user communication
- `announcements` - School-wide notifications

## 📁 Project Structure

```
├── app/                    # Next.js app directory
│   ├── admin/             # Admin portal pages
│   ├── api/               # API routes
│   ├── student/           # Student portal pages
│   ├── teacher/           # Teacher portal pages
│   └── globals.css        # Global styles
├── components/            # Reusable UI components
│   ├── admin/            # Admin-specific components
│   ├── student/          # Student-specific components
│   ├── teacher/          # Teacher-specific components
│   └── ui/               # Base UI components
├── lib/                  # Utility libraries
│   └── supabase/         # Supabase client configuration
├── scripts/              # Database setup scripts
└── public/               # Static assets
```

## 🔐 Authentication & Security

- **Supabase Auth**: Secure authentication with role-based access control
- **Row Level Security (RLS)**: Database-level security policies
- **JWT Tokens**: Secure API authentication
- **Password Reset**: Built-in password recovery system
- **Session Management**: Secure session handling

## 📊 Key Features Implementation

### User Roles & Permissions

- **Admin**: Full system access and management
- **Teacher**: Class and student management within assigned subjects
- **Student**: Personal academic data access and submission

### Academic Management

- Multi-term session support
- Subject-based curriculum organization
- Automated grade calculation and reporting
- Attendance tracking with analytics

### Communication System

- Real-time messaging between users
- Announcement broadcasting
- Notification system for important updates

## 🚀 Deployment

### Vercel Deployment

1. **Connect Repository**
   - Import your GitHub repository to Vercel
   - Configure environment variables in Vercel dashboard

2. **Build Settings**
   - Build Command: `pnpm build`
   - Output Directory: `.next`
   - Node Version: 18+

3. **Database Connection**
   - Ensure Supabase project is properly configured
   - Update environment variables with production values

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## 📝 License

This project is proprietary software for Hudson Group of Schools.

## 🆘 Support

For technical support or questions:

- Contact Dinstack LTD (Website Developer & Maintainer)
- Phone: +2348134783993
- Create an issue in this repository
- Contact the school administration

## 🎯 Future Enhancements

- Mobile application development
- Advanced analytics and reporting
- Integration with learning management systems
- Parent portal for real-time updates
- Automated fee collection systems
- Online examination platform

---

**Motto: Hard Work is the Secret to Success**

**Location**: Anguanmakama, Kaduna State, Nigeria

**Built with ❤️ for Hudson Group of Schools**

**Website Designed & Maintained by Dinstack LTD** | Phone: +2348134783993
