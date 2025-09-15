export function createConnection(serverUrl, roomId) {
  return {
    connect() {
      console.log('✅ Connecting to "' + roomId + '" room at ' + serverUrl + '...')
    },
    disconnect() {
      console.log('❌ Disconnected from "' + roomId + '" room at ' + serverUrl)
    },
    send(message) {
      console.log('📤 Sending message to "' + roomId + '": ' + message)
    }
  }
}
