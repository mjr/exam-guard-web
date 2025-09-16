'use client'

import * as React from 'react'
import { useJanusVideoRoom } from '#/components/use-janus-video-room'

function RemoteFeed({ className, stream, muted }) {
  let videoRef = React.useRef(null)

  React.useEffect(() => {
    if (videoRef.current && stream) {
      videoRef.current.srcObject = stream
    }
  }, [stream])

  return <video ref={videoRef} muted={muted} className={className} autoPlay playsInline />
}

function ContainerRemoteFeed({ title, stream, muted = false }) {
  return (
    <div className="flex max-w-xl flex-col items-start justify-between">
      <div className="group relative grow">
        <h3 className="mt-3 text-lg/6 font-semibold text-gray-900 group-hover:text-gray-600">
          {title}
        </h3>
        <div className="mt-5 relative w-full">
          <RemoteFeed stream={stream} muted={muted} className="aspect-video w-full rounded-2xl bg-gray-100 object-cover sm:aspect-2/1 lg:aspect-3/2" />
          <div className="absolute inset-0 rounded-2xl inset-ring inset-ring-gray-900/10"></div>
        </div>
      </div>
    </div>
  )
}

export default function StudentPage() {
  const [username, setUsername] = React.useState('')
  const [apiToken, setApiToken] = React.useState(null)
  const [allowedFeeds, setAllowedFeeds] = React.useState(null)
  const [privateId, setPrivateId] = React.useState(null)
  const [isJoining, setIsJoining] = React.useState(false)
  const [messages, setMessages] = React.useState([])

  const handleData = (data) => {
    // Student only cares about messages addressed to them
    if (data.to === privateId) {
      setMessages((prev) => [...prev, data])
    }
  }

  const {
    janusStatus,
    isJoined,
    joinRoom,
    publishFeed,
    localStream,
    remoteStreams,
  } = useJanusVideoRoom({
    server: 'ws://localhost:8188',
    roomId: 1234,
    token: apiToken,
    allowed: allowedFeeds,
    private_id: privateId,
    joinAs: 'publisher',
    onData: handleData,
  })

  async function handleJoin(event) {
    event.preventDefault()
    if (username && !isJoining) {
      setIsJoining(true)
      try {
        const response = await fetch('/api/join', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ role: 'student', username }),
        })
        const data = await response.json()
        if (data.token) {
          setApiToken(data.token)
          if (data.allowed) {
            setAllowedFeeds(data.allowed)
          }
          if (data.private_id) {
            setPrivateId(data.private_id)
          }
        } else {
          console.error('Failed to get join token')
          setIsJoining(false)
        }
      } catch (error) {
        console.error('Error joining room:', error)
        setIsJoining(false)
      }
    }
  }

  React.useEffect(() => {
    if (apiToken && janusStatus === 'CONNECTED' && !isJoined) {
      joinRoom(username)
    }
  }, [apiToken, janusStatus, isJoined, joinRoom, username])

  React.useEffect(() => {
    if (isJoined && !localStream) {
      publishFeed(true)
    }
  }, [isJoined, localStream, publishFeed])


  const teacherStream = remoteStreams.size > 0 ? Array.from(remoteStreams.values())[0] : null

  if (!isJoined) {
    return (
      <div className="isolate bg-white px-6 py-24 sm:py-32 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-balance text-4xl font-semibold tracking-tight text-gray-900 sm:text-5xl">
            Join Classroom
          </h2>
          <p className="mt-2 text-lg/8 text-gray-600">
            <strong>Janus Status:</strong> {janusStatus}
          </p>
        </div>
        {janusStatus === 'CONNECTED' || janusStatus === 'INITIALIZED' || janusStatus === 'IDLE' ? (
          <form onSubmit={handleJoin} className="mx-auto mt-16 max-w-xl sm:mt-20">
            <div className="grid grid-cols-1 gap-x-8 gap-y-6 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label htmlFor="username" className="block text-sm/6 font-semibold text-gray-900">Display name</label>
                <div className="mt-2.5">
                  <input
                    id="username"
                    name="username"
                    type="text"
                    placeholder="Enter your display name"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="block w-full rounded-md bg-white px-3.5 py-2 text-base text-gray-900 outline outline-1 -outline-offset-1 outline-gray-300 placeholder:text-gray-400 focus:outline focus:outline-2 focus:-outline-offset-2 focus:outline-blue-600"
                  />
                </div>
              </div>
            </div>
            <div className="mt-10">
              <button type="submit" disabled={isJoining || !username} className="block w-full rounded-md bg-blue-600 px-3.5 py-2.5 text-center text-sm font-semibold text-white shadow-sm hover:bg-blue-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:opacity-50">
                {isJoining ? 'Joining...' : 'Join Room'}
              </button>
            </div>
          </form>
        ) : (
          <p>Connecting to Janus...</p>
        )}
      </div>
    )
  }

  return (
    <div className="isolate bg-white px-6 py-24 sm:py-32 lg:px-8">
      <div className="mx-auto max-w-full text-center">
        <h2 className="text-balance text-4xl font-semibold tracking-tight text-gray-900 sm:text-5xl">
          In Classroom
        </h2>
      </div>
      <div className="mx-auto mt-10 grid max-w-full grid-cols-1 gap-x-8 gap-y-16 border-t border-gray-200 pt-10 sm:mt-16 sm:pt-16 lg:mx-0 lg:max-w-none lg:grid-cols-3">
        <ContainerRemoteFeed title={`You (${username})`} stream={localStream} muted={true} />
        {teacherStream ? (
          <ContainerRemoteFeed title={`Teacher: ${teacherStream.display}`} stream={teacherStream.stream} />
        ) : (
          <div className="flex max-w-xl flex-col items-center justify-center text-gray-500">
            Waiting for teacher...
          </div>
        )}
      </div>
      <div className="mx-auto max-w-2xl mt-10">
        <h3 className="text-lg/6 font-semibold text-gray-900">Messages from Teacher</h3>
        <ul>
          {messages.map((msg, i) => (
            <li key={i}>{msg.text}</li>
          ))}
        </ul>
      </div>
    </div>
  )
}
