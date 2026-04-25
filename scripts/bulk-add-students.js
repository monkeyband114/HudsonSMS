import { createClient } from "@supabase/supabase-js"

const students = [
  "EGBEGBADIA OGHENEMARHO",
  "EKATAH EVIDENCE",
  "ERAKPOR WILLIAM EJIRO OSODWE",
  "ANIGHORO KENICE OGHENEOSOLOGBRUWHE EGHELE",
  "ODIBO SAMUEL OGHENEOGAGA",
  "IDUDU YOLE SAMUEL",
  "OBADIAH CHIGOZIRIM RADIANCE",
  "AFFE PEARL OGHENEFEJIRO",
  "OJOBOH OKEOGHENE ZANI",
  "ORIOGHWO OGHENERUKEVWE WEALTH",
  "ODJUVWEDERHIE OGHENEOGAGA COURAGE",
  "EGOKINIOVO IGBUNUOGHENE AMEN",
  "AKPEDE OSOGWOMARHEN TREASURE",
  "EDELEKPISI OGHENEOVOWERO JAHSWILL",
  "OJARIKRE EJIROOGHENE JOSEPH",
  "OGHENEKEVWE NANCY",
  "ERHIEGHUNA OGHENEOCHUCKO JULIA",
  "OYIBO ERHOMOSENE WEALTH",
  "OGHENEOCHUKO GODSON OGHENERUONA",
  "AKPONNAH DOMINION",
  "OBEIRERI GABRIEL",
  "AKPOVEHIRE EFE MAXWELL",
  "AYOMANOR OTITE CLAIRE",
  "AKPOVWOVWO HARRY",
  "AGAHNEMU GRAHAM",
  "OSHILLIM EMMANUEL",
  "ADAGHE ROBINSON",
]

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || ""
const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || ""

if (!supabaseUrl || !supabaseServiceRoleKey) {
  console.error("Missing Supabase environment variables")
  process.exit(1)
}

const supabase = createClient(supabaseUrl, supabaseServiceRoleKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
  },
})

const generateStudentId = async (sequence: number): Promise<string> => {
  const currentYear = new Date().getFullYear() % 100
  return `HGS-${String(currentYear).padStart(2, "0")}${String(sequence).padStart(2, "0")}`
}

const bulkAddStudents = async () => {
  console.log(`Starting bulk import of ${students.length} students...`)

  const results = {
    success: 0,
    failed: 0,
    errors: [] as string[],
  }

  // Get the highest current student ID to determine starting sequence
  const { data: lastStudent } = await supabase
    .from("users")
    .select("admission_number")
    .eq("role", "student")
    .order("created_at", { ascending: false })
    .limit(1)

  let startSequence = 1
  if (lastStudent && lastStudent.length > 0 && lastStudent[0].admission_number) {
    const lastId = lastStudent[0].admission_number
    const match = lastId.match(/HGS-\d{2}(\d{2})/)
    if (match) {
      startSequence = parseInt(match[1]) + 1
      if (startSequence > 99) {
        startSequence = 1
      }
    }
  }

  for (let i = 0; i < students.length; i++) {
    const fullName = students[i]
    const sequence = startSequence + i
    const studentId = await generateStudentId(sequence)
    const password = "firststep123"
    const tempEmail = `student-${studentId.toLowerCase().replace("-", "")}@hudsonschools.local`

    try {
      // Create auth user with admin API
      const { data: authData, error: authError } = await supabase.auth.admin.createUser({
        email: tempEmail,
        password: password,
        email_confirm: true,
        user_metadata: {
          full_name: fullName,
          role: "student",
        },
      })

      if (authError) {
        throw new Error(`Auth creation failed: ${authError.message}`)
      }

      if (!authData.user) {
        throw new Error("No user returned from auth creation")
      }

      // Create user profile
      const { error: insertError } = await supabase.from("users").insert({
        id: authData.user.id,
        full_name: fullName,
        email: tempEmail,
        role: "student",
        admission_number: studentId,
        account_status: "active",
        profile_completed: false,
        password_changed: false,
      })

      if (insertError) {
        throw new Error(`Profile creation failed: ${insertError.message}`)
      }

      results.success++
      console.log(`✓ [${i + 1}/${students.length}] ${fullName} (${studentId})`)
    } catch (error) {
      results.failed++
      const errorMsg = `✗ [${i + 1}/${students.length}] ${fullName}: ${error instanceof Error ? error.message : String(error)}`
      results.errors.push(errorMsg)
      console.error(errorMsg)
    }
  }

  console.log("\n--- Bulk Import Summary ---")
  console.log(`Total: ${students.length}`)
  console.log(`Success: ${results.success}`)
  console.log(`Failed: ${results.failed}`)

  if (results.errors.length > 0) {
    console.log("\nErrors:")
    results.errors.forEach((error) => console.log(error))
  }

  return results
}

bulkAddStudents()
  .then(() => {
    console.log("\nBulk import completed!")
    process.exit(0)
  })
  .catch((error) => {
    console.error("Fatal error during bulk import:", error)
    process.exit(1)
  })
