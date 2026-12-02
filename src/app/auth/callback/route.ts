import { createClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'

export async function GET(request: Request) {
  const requestUrl = new URL(request.url)
  const code = requestUrl.searchParams.get('code')
  const type = requestUrl.searchParams.get('type')
  const origin = requestUrl.origin

  if (code) {
    const cookieStore = await cookies()
    const supabase = await createClient()
    
    // Exchange code for session
    const { data, error } = await supabase.auth.exchangeCodeForSession(code)
    
    // QA W-02 (2026-11-30): the reset email links here with ?type=recovery. The code exchange
    // above signs the user in with a recovery session; send them to the set-new-password
    // page instead of the home/dashboard (nothing else ever called updateUser({password})).
    // On a failed/expired exchange the reset page itself explains the link is no longer valid.
    if (type === 'recovery') {
      return NextResponse.redirect(`${origin}/auth/reset-password`)
    }

    if (!error && data.user) {
      
      // Smart redirect based on user role
      const userRoles = data.user?.user_metadata?.user_roles || []
      let redirectPath = '/'
      
      if (userRoles.includes('admin')) {
        redirectPath = '/admin/dashboard'
      } else if (userRoles.includes('vendor')) {
        redirectPath = '/vendor/dashboard'
      } else if (userRoles.includes('stylist')) {
        redirectPath = '/stylist/dashboard'
      }
      
      // Redirect to appropriate dashboard
      return NextResponse.redirect(`${origin}${redirectPath}`)
    }
  }

  // Recovery link with no code at all: still land on the reset page so the user sees why.
  if (type === 'recovery') {
    return NextResponse.redirect(`${origin}/auth/reset-password`)
  }

  // If error or no code, redirect to home
  return NextResponse.redirect(`${origin}/`)
}
