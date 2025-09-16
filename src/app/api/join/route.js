import { NextResponse } from 'next/server'

// In a real app, the teacher's private ID would be managed more securely.
const TEACHER_PRIVATE_ID = 'teacher-private-id'

export async function POST(request) {
  const { role, username } = await request.json()

  if (!role || !username) {
    return NextResponse.json({ error: 'Missing role or username' }, { status: 400 })
  }

  console.log(`Join request from ${role}: ${username}`)

  // This is where you would integrate with Janus Admin API to create a real token.
  // The token can have ACLs to restrict what the user can do.
  const mockToken = `mock-token-for-${role}-${username}-${Date.now()}`

  let responsePayload = { token: mockToken }

  if (role === 'student') {
    // Students are only allowed to subscribe to the teacher.
    responsePayload.allowed = [TEACHER_PRIVATE_ID]
    // Students use their username as their private_id
    responsePayload.private_id = username
  } else if (role === 'teacher') {
    // Teachers can subscribe to anyone, so we don't add an 'allowed' list.
    // The teacher also needs to use the fixed private_id so students can find them.
    responsePayload.private_id = TEACHER_PRIVATE_ID
  }

  return NextResponse.json(responsePayload)
}
