import * as React from 'react'

import Janus from '#/lib/janus'

export function useJanus({ server = 'ws://localhost:8188', iceServers = null }) {
  let [status, setStatus] = React.useState('IDLE')
  let janusRef = React.useRef(null)

  React.useEffect(() => {
    setStatus('INITIALIZING')
    Janus.init({
      debug: 'all',
      callback: function() {
        if (!Janus.isWebrtcSupported()) {
          setStatus('NO_WEBRTC')
          return
        }
        setStatus('INITIALIZED')
      },
    })

    janusRef.current = new Janus({
      server: server,
      iceServers: iceServers,
      success: function() {
        setStatus('CONNECTED')
      },
      error: function(error) {
        console.error('Janus error:', error)
        setStatus('ERROR')
        janusRef.current = null
      },
      destroyed: function() {
        setStatus('DISCONNECTED')
        janusRef.current = null
      },
    })

    return () => {
      janusRef.current.destroy()
      janusRef.current = null
    }
  }, [server, iceServers])

  return { status, janus: janusRef.current }
}
