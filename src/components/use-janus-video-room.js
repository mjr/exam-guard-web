import * as React from 'react'

import Janus from '#/lib/janus'

import { useJanus } from './use-janus'

export function useJanusVideoRoom({ server, roomId }) {
  // 1. Get the base Janus instance from our generic hook
  let { janus, status: janusStatus } = useJanus({ server })

  // 2. State specific to the VideoRoom
  let [isJoined, setIsJoined] = React.useState(false)
  let [myId, setMyId] = React.useState(null)
  let [publishers, setPublishers] = React.useState([])
  let [localStream, setLocalStream] = React.useState(null)
  let [remoteStreams, setRemoteStreams] = React.useState(new Map())

  // 3. Refs to hold plugin handles
  let publisherHandle = React.useRef(null)
  let subscriberHandles = React.useRef(new Map())

  // --- Core Effect for Publisher ---
  React.useEffect(() => {
    if (janusStatus !== 'CONNECTED' || !janus) return

    // Attach the publisher plugin
    janus.attach({
      plugin: 'janus.plugin.videoroom',
      opaqueId: `publisher-${Janus.randomString(12)}`,
      success: (handle) => {
        publisherHandle.current = handle
      },
      error: (error) => console.error('Error attaching publisher plugin...', error),
      onmessage: (msg, jsep) => {
        let event = msg.videoroom
        if (event === 'joined') {
          setMyId(msg.id)
          setIsJoined(true)
          publishOwnFeed(true) // Automatically publish after joining
          if (msg.publishers) {
            setPublishers(msg.publishers.filter((p) => !p.dummy))
          }
        } else if (event === 'event') {
          if (msg.publishers) {
            setPublishers((prev) => [...prev, ...msg.publishers.filter((p) => !p.dummy)])
          } else if (msg.leaving) {
            let leavingId = msg.leaving
            subscriberHandles.current.get(leavingId)?.detach()
            subscriberHandles.current.delete(leavingId)
            setPublishers((prev) => prev.filter((p) => p.id !== leavingId))
            setRemoteStreams((prev) => {
              let newMap = new Map(prev)
              newMap.delete(leavingId)
              return newMap
            })
          }
        }
        if (jsep) {
          publisherHandle.current.handleRemoteJsep({ jsep: jsep })
        }
      },
      onlocaltrack: (track, on) => {
        if (on) {
          setLocalStream((prev) => {
            let newStream = prev ? prev : new MediaStream()
            newStream.addTrack(track)
            return newStream
          })
        }
      },
      oncleanup: () => {
        setIsJoined(false)
        setLocalStream(null)
      },
    })

    // Cleanup on unmount
    return () => {
      if (publisherHandle.current) publisherHandle.current.detach()
      subscriberHandles.current.forEach((handle) => handle.detach())
    }
  }, [janus, janusStatus, roomId]) // Rerun if these change

  // --- Effect for Handling Subscribers ---

  React.useEffect(() => {
    // Subscribe to new publishers that we aren't already subscribed to
    publishers.forEach((publisher) => {
      if (!subscriberHandles.current.has(publisher.id)) {
        subscribeToFeed(publisher)
      }
    })
  }, [publishers, janus])

  // --- Helper Functions (actions the component can trigger) ---

  let joinRoom = React.useCallback((username) => {
    console.log('Joining room:', roomId, 'as', username)
    if (!publisherHandle.current) return
    let joinRequest = {
      request: 'join',
      room: roomId,
      ptype: 'publisher',
      display: username,
    }
    publisherHandle.current.send({ message: joinRequest })
  }, [roomId])

  let publishOwnFeed = React.useCallback((useAudio) => {
    if (!publisherHandle.current) return

    let doSimulcast = false
    let acodec = null
    let vcodec = null
    let doSvc = null

    let tracks = []
    if (useAudio) {
      tracks.push({ type: 'audio', capture: true, recv: false })
    }
    tracks.push({ type: 'video', capture: true, recv: false,
      // We may need to enable simulcast or SVC on the video track
      simulcast: doSimulcast,
      // We only support SVC for VP9 and (still WIP) AV1
      svc: ((vcodec === 'vp9' || vcodec === 'av1') && doSvc) ? doSvc : null
    })
    //~ tracks.push({ type: 'data' })

    publisherHandle.current.createOffer({
      tracks: tracks,
      success: (jsep) => {
        let publish = { request: 'configure', audio: useAudio, video: true }

        if (acodec) {
          publish['audiocodec'] = acodec
        }

        if (vcodec) {
          publish['videocodec'] = vcodec
        }

        publisherHandle.current.send({ message: publish, jsep: jsep })
      },
      error: (error) => console.error('WebRTC error:', error),
    })
  }, [])

  let subscribeToFeed = React.useCallback((publisher) => {
    if (!janus) return
    let handle = null
    janus.attach({
      plugin: 'janus.plugin.videoroom',
      opaqueId: `subscriber-${Janus.randomString(12)}`,
      success: (pluginHandle) => {
        handle = pluginHandle
        subscriberHandles.current.set(publisher.id, handle)
        let subscribeRequest = { request: 'join', room: roomId, ptype: 'subscriber', feed: publisher.id }
        handle.send({ message: subscribeRequest })
      },
      error: (error) => console.error('Error attaching subscriber plugin...', error),
      onmessage: (msg, jsep) => {
        if (jsep) {
          handle.createAnswer({
            jsep: jsep,
            media: { audioSend: false, videoSend: false },
            success: (answerJsep) => {
              handle.send({ message: { request: 'start', room: roomId }, jsep: answerJsep })
            },
            error: (error) => console.error('WebRTC error:', error),
          })
        }
      },
      onremotetrack: (track, mid, on) => {
        if (on) {
          setRemoteStreams(prev => {
            let newMap = new Map(prev)
            let stream = newMap.get(publisher.id)?.stream || new MediaStream()
            stream.addTrack(track)
            newMap.set(publisher.id, { stream, display: publisher.display })
            return newMap
          })
        }
      },
    })
  }, [janus, roomId])

  // 4. Expose a clean API to the component
  return {
    janusStatus,
    isJoined,
    joinRoom,
    localStream,
    remoteStreams,
  }
}
