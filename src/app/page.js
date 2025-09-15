'use client'

import * as React from 'react'

import { useJanusVideoRoom } from '#/components/use-janus-video-room'

function RemoteFeed({ className, stream, muted }) {
  let videoRef = React.useRef(null)

  React.useEffect(() => {
    // Attach the stream to the video element whenever the stream prop changes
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

export default function VideoRoom() {
  let {
    janusStatus,
    isJoined,
    joinRoom,
    localStream,
    remoteStreams,
  } = useJanusVideoRoom({ server: 'ws://localhost:8188', roomId: 1234 })

  let [username, setUsername] = React.useState('')

  function handleJoin(event) {
    event.preventDefault()
    if (username) {
      joinRoom(username)
    }
  }

  // Convert Map to Array for easy rendering
  let remoteFeeds = Array.from(remoteStreams.entries())

  if (!isJoined) {
    return (
      <div className="isolate bg-white px-6 py-24 sm:py-32 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-balance text-4xl font-semibold tracking-tight text-gray-900 sm:text-5xl">
            Join Video Room
          </h2>
          <p className="mt-2 text-lg/8 text-gray-600">
            <strong>Janus Status:</strong> {janusStatus}
          </p>
        </div>
        {janusStatus === 'CONNECTED' && (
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
              <button type="submit" className="block w-full rounded-md bg-blue-600 px-3.5 py-2.5 text-center text-sm font-semibold text-white shadow-sm hover:bg-blue-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600">Join Room</button>
            </div>
          </form>
        )}
      </div>
    )
  }

  return (
    <div className="isolate bg-white px-6 py-24 sm:py-32 lg:px-8">
      <div className="mx-auto max-w-2xl text-center">
        <h2 className="text-balance text-4xl font-semibold tracking-tight text-gray-900 sm:text-5xl">
          In Room
        </h2>
      </div>
      <div className="mx-auto mt-10 grid max-w-2xl grid-cols-1 gap-x-8 gap-y-16 border-t border-gray-200 pt-10 sm:mt-16 sm:pt-16 lg:mx-0 lg:max-w-none lg:grid-cols-3">
        <ContainerRemoteFeed title={`Local User (${username})`} stream={localStream} muted={true} />
        {remoteFeeds.map(([id, feed]) => (
          <ContainerRemoteFeed key={id} title={`Remote: ${feed.display}`} stream={feed.stream} />
        ))}
      </div>
    </div>
  )
}
