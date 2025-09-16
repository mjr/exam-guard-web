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

function ContainerRemoteFeed({ title, stream, muted = false, children }) {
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
        <div className="mt-4">{children}</div>
      </div>
    </div>
  )
}

export default function TeacherPage() {
  const [username, setUsername] = React.useState('teacher')
  const [apiToken, setApiToken] = React.useState(null)
  const [privateId, setPrivateId] = React.useState(null)
  const [isJoining, setIsJoining] = React.useState(false)
  const [selectedStudent, setSelectedStudent] = React.useState(null)
  const [isPublishing, setIsPublishing] = React.useState(false)
  const [messages, setMessages] = React.useState([])
  const [message, setMessage] = React.useState('')

  const handleData = (data) => {
    setMessages((prev) => [...prev, data])
  }

  const {
    janusStatus,
    isJoined,
    joinRoom,
    publishFeed,
    unpublishFeed,
    sendData,
    localStream,
    remoteStreams,
  } = useJanusVideoRoom({
    server: 'ws://localhost:8188',
    roomId: 1234,
    token: apiToken,
    private_id: privateId,
    joinAs: 'publisher',
    onData: handleData,
  })

  async function handleJoin(event) {
    if(event) event.preventDefault()
    if (username && !isJoining) {
      setIsJoining(true)
      try {
        const response = await fetch('/api/join', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ role: 'teacher', username }),
        })
        const data = await response.json()
        if (data.token) {
          setApiToken(data.token)
          if (data.private_id) {
            setPrivateId(data.private_id)
          }
        } else {
          console.error('Failed to get join token')
        }
      } catch (error) {
        console.error('Error joining room:', error)
      } finally {
        setIsJoining(false)
      }
    }
  }

  React.useEffect(() => {
    if (!isJoined && !isJoining && janusStatus === 'CONNECTED') {
       handleJoin(null);
    }
  }, [isJoined, isJoining, janusStatus]);


  React.useEffect(() => {
    if (apiToken && janusStatus === 'CONNECTED' && !isJoined) {
      joinRoom(username)
    }
  }, [apiToken, janusStatus, isJoined, joinRoom, username])

  function handleTogglePublish() {
    if (isPublishing) {
      unpublishFeed()
      setIsPublishing(false)
    } else if(selectedStudent) {
      publishFeed(true, [selectedStudent[1].private_id])
      setIsPublishing(true)
    }
  }

  function handleSendMessage(e) {
    e.preventDefault()
    if (message && selectedStudent) {
      const payload = {
        text: message,
        to: selectedStudent[1].private_id,
      }
      sendData(payload)
      setMessage('')
      setMessages((prev) => [...prev, { ...payload, from: 'teacher' }])
    }
  }

  const studentFeeds = Array.from(remoteStreams.entries())

  return (
    <div className="isolate bg-white px-6 py-24 sm:py-32 lg:px-8">
      <div className="mx-auto max-w-full text-center">
        <h2 className="text-balance text-4xl font-semibold tracking-tight text-gray-900 sm:text-5xl">
          Teacher View
        </h2>
        <p className="mt-2 text-lg/8 text-gray-600">
          <strong>Janus Status:</strong> {janusStatus}
        </p>
        {!isJoined && janusStatus === 'CONNECTED' && (
          <p>Joining classroom...</p>
        )}
      </div>
      {isJoined && (
        <>
        <div className="mx-auto max-w-full text-center mt-8">
          <ContainerRemoteFeed title="Your Camera" stream={localStream} muted={true} />
          <div className="mt-4">
            <select
              onChange={(e) => {
                const selectedFeed = studentFeeds.find(([id]) => id === parseInt(e.target.value))
                setSelectedStudent(selectedFeed || null)
              }}
              value={selectedStudent ? selectedStudent[0] : ''}
              className="rounded-md border-gray-300 shadow-sm"
              disabled={isPublishing}
            >
              <option value="">Select a student</option>
              {studentFeeds.map(([id, feed]) => (
                <option key={id} value={id}>{feed.display}</option>
              ))}
            </select>
            <button
              onClick={handleTogglePublish}
              disabled={!selectedStudent}
              className="ml-4 rounded-md bg-blue-600 px-3.5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-500 disabled:opacity-50"
            >
              {isPublishing ? `End Call with ${selectedStudent?.[1].display}` : `Start Private Call with ${selectedStudent?.[1].display}`}
            </button>
          </div>
          {selectedStudent && (
            <div className="mt-4">
              <form onSubmit={handleSendMessage}>
                <input
                  type="text"
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder={`Message ${selectedStudent[1].display}`}
                  className="rounded-md border-gray-300 shadow-sm"
                />
                <button type="submit" className="ml-2 rounded-md bg-gray-600 px-3.5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-gray-500">Send</button>
              </form>
              <div className="mt-2 text-left">
                <h4 className="font-semibold">Messages with {selectedStudent[1].display}:</h4>
                <ul>
                  {messages.filter(m => m.to === selectedStudent[1].private_id || m.from === selectedStudent[1].private_id).map((msg, i) => (
                    <li key={i}><strong>{msg.from}:</strong> {msg.text}</li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </div>
        <div className="mx-auto mt-10 grid max-w-full grid-cols-1 gap-x-8 gap-y-16 border-t border-gray-200 pt-10 sm:mt-16 sm:pt-16 lg:mx-0 lg:max-w-none lg:grid-cols-3">
          {studentFeeds.length > 0 ? (
            studentFeeds.map(([id, feed]) => (
              <ContainerRemoteFeed key={id} title={`Student: ${feed.display}`} stream={feed.stream}>
              </ContainerRemoteFeed>
            ))
          ) : (
            <p className="col-span-3 text-center text-gray-500">No students have joined yet.</p>
          )}
        </div>
        </>
      )}
    </div>
  )
}
