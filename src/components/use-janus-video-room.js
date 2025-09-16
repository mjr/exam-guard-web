import * as React from 'react'

import Janus from '#/lib/janus'

import { useJanus } from './use-janus'

export function useJanusVideoRoom({ server, roomId, token, joinAs = 'publisher', allowed = null, private_id = null, onData = () => {} }) {
  // 1. Get the base Janus instance from our generic hook
  let { janus, status: janusStatus } = useJanus({ server, token })

  // 2. State specific to the VideoRoom
  let [isJoined, setIsJoined] = React.useState(false)
  let [myId, setMyId] = React.useState(null)
  let [publishers, setPublishers] = React.useState([])
  let [localStream, setLocalStream] = React.useState(null)
  let [remoteStreams, setRemoteStreams] = React.useState(new Map())

  // 3. Refs to hold plugin handles
  let pluginHandle = React.useRef(null)
  let subscriberHandles = React.useRef(new Map())

  // --- Core Effect for Publisher/Subscriber ---
  React.useEffect(() => {
    if (janusStatus !== 'CONNECTED' || !janus) return

    // Attach the plugin
    janus.attach({
      plugin: 'janus.plugin.videoroom',
      opaqueId: `videoroom-${joinAs}-${Janus.randomString(12)}`,
      success: (handle) => {
        pluginHandle.current = handle
      },
      error: (error) => console.error(`Error attaching ${joinAs} plugin...`, error),
      onmessage: (msg, jsep) => {
        let event = msg.videoroom
        if (event === 'joined') {
          setMyId(msg.id)
          setIsJoined(true)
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
          pluginHandle.current.handleRemoteJsep({ jsep: jsep })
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
      ondataopen: (label) => {
        console.log("Data channel opened:", label)
      },
      ondata: (data) => {
        onData(JSON.parse(data))
      },
      oncleanup: () => {
        setIsJoined(false)
        setLocalStream(null)
      },
    })

    // Cleanup on unmount
    return () => {
      if (pluginHandle.current) pluginHandle.current.detach()
      subscriberHandles.current.forEach((handle) => handle.detach())
    }
  }, [janus, janusStatus, roomId, joinAs, onData])

  // --- Effect for Handling Subscribers ---

  React.useEffect(() => {
    publishers.forEach((publisher) => {
      if (!subscriberHandles.current.has(publisher.id)) {
        subscribeToFeed(publisher)
      }
    })
  }, [publishers, janus])

  // --- Helper Functions (actions the component can trigger) ---

  let joinRoom = React.useCallback((username) => {
    if (!pluginHandle.current) return
    let joinRequest = {
      request: 'join',
      room: roomId,
      ptype: joinAs,
      display: username,
      token: token,
      data: true, // Enable data channel
    }
    if (allowed) {
      joinRequest.allowed = allowed
    }
    if (private_id) {
      joinRequest.private_id = private_id
    }
    pluginHandle.current.send({ message: joinRequest })
  }, [roomId, joinAs, token, allowed, private_id])

  const publishFeed = React.useCallback((useAudio, allowed = []) => {
    if (!pluginHandle.current) return;

    let tracks = [
        { type: 'data' }
    ];
    if (useAudio) {
        tracks.push({ type: 'audio', capture: true, recv: false });
    }
    tracks.push({ type: 'video', capture: true, recv: false });

    pluginHandle.current.createOffer({
      tracks: tracks,
      success: (jsep) => {
        const body = { request: "publish", audio: useAudio, video: true, data: true };
        if (allowed.length > 0) {
          body.allowed = allowed;
        }
        pluginHandle.current.send({ message: body, jsep: jsep });
      },
      error: (error) => {
        console.error("WebRTC error:", error);
      },
    });
  }, []);

  const unpublishFeed = React.useCallback(() => {
    if (!pluginHandle.current) return;
    pluginHandle.current.send({ message: { request: "unpublish" } });
  }, []);

  const sendData = React.useCallback((data) => {
    if (!pluginHandle.current) return;
    pluginHandle.current.data({
      text: JSON.stringify(data),
      error: (reason) => { alert(reason); },
      success: () => {},
    });
  }, []);

  let subscribeToFeed = React.useCallback((publisher) => {
    if (!janus) return
    let handle = null
    janus.attach({
      plugin: 'janus.plugin.videoroom',
      opaqueId: `subscriber-${Janus.randomString(12)}`,
      success: (pluginHandle) => {
        handle = pluginHandle
        subscriberHandles.current.set(publisher.id, handle)
        let subscribeRequest = {
          request: 'join',
          room: roomId,
          ptype: 'subscriber',
          feed: publisher.id,
          private_id: publisher.private_id,
          token: token,
          data: true,
        }
        handle.send({ message: subscribeRequest })
      },
      error: (error) => console.error('Error attaching subscriber plugin...', error),
      onmessage: (msg, jsep) => {
        if (jsep) {
          handle.createAnswer({
            jsep: jsep,
            media: { audioSend: false, videoSend: false, data: true },
            success: (answerJsep) => {
              handle.send({ message: { request: 'start', room: roomId }, jsep: answerJsep })
            },
            error: (error) => console.error('WebRTC error:', error),
          })
        }
      },
      ondataopen: (label) => {
        console.log("Data channel opened for subscriber:", label)
      },
      ondata: (data) => {
        onData(JSON.parse(data))
      },
      onremotetrack: (track, mid, on) => {
        if (on) {
          setRemoteStreams(prev => {
            let newMap = new Map(prev)
            let stream = newMap.get(publisher.id)?.stream || new MediaStream()
            stream.addTrack(track)
            const display = publisher.display
            const private_id = publisher.private_id
            newMap.set(publisher.id, { stream, display, private_id })
            return newMap
          })
        }
      },
    })
  }, [janus, roomId, token, onData])

  // 4. Expose a clean API to the component
  return {
    janusStatus,
    isJoined,
    joinRoom,
    localStream,
    remoteStreams,
    publishFeed,
    unpublishFeed,
    sendData,
  }
}
