import { useEffect, useRef, useState } from "react"
// NOTE: agora-rtc-sdk-ng touches `window` as soon as it's imported, which blows up
// during server side rendering (react-router renders on the server first). so this
// can't be a normal top level import, has to be loaded dynamically from inside the
// effect below, which only ever runs in the browser.
import type { IAgoraRTCClient, IMicrophoneAudioTrack } from "agora-rtc-sdk-ng"
import { auth } from "./firebase"

// same backend address the socket connection uses, didn't bother making this configurable
const SERVER_URL = "http://localhost:3001"

// asks our backend for a fresh agora token, needs the user to be logged in already
async function fetchVoiceToken(roomId: string) {
  const user = auth.currentUser
  if (!user) {
    throw new Error("not logged in")
  }
  const idToken = await user.getIdToken()

  const res = await fetch(`${SERVER_URL}/api/agora/token?roomId=${roomId}`, {
    headers: { Authorization: `Bearer ${idToken}` }
  })

  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new Error(body.error || "could not get voice token")
  }

  return res.json() as Promise<{ token: string; appId: string; uid: string; channel: string }>
}

// Joins the agora voice channel for a room and keeps mic + remote audio going while the
// component using this hook stays mounted. roomId doubles as the agora channel name.
// Pass enabled = false to skip joining (eg. before the user is ready).
export function useVoiceChat(roomId: string | undefined, enabled: boolean) {
  const clientRef = useRef<IAgoraRTCClient | null>(null)
  const micTrackRef = useRef<IMicrophoneAudioTrack | null>(null)

  const [connecting, setConnecting] = useState(false)
  const [joined, setJoined] = useState(false)
  const [muted, setMuted] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // uids of whoever is currently talking above a small volume threshold, refreshed every couple seconds by agora
  const [speakingUids, setSpeakingUids] = useState<string[]>([])

  useEffect(() => {
    if (!roomId || !enabled) return

    let cancelled = false

    async function joinChannel() {
      setConnecting(true)
      setError(null)
      try {
        // has to happen in here, not at the top of the file, see the note up top
        const AgoraRTC = (await import("agora-rtc-sdk-ng")).default
        if (cancelled) return

        const client = AgoraRTC.createClient({ mode: "rtc", codec: "vp8" })
        clientRef.current = client

        client.on("user-published", async (user, mediaType) => {
          if (mediaType !== "audio") return
          await client.subscribe(user, mediaType)
          // agora keeps the audio element internally, just have to call play
          user.audioTrack?.play()
        })

        client.enableAudioVolumeIndicator()
        client.on("volume-indicator", (volumes) => {
          const talking = volumes.filter((v) => v.level > 5).map((v) => String(v.uid))
          setSpeakingUids(talking)
        })

        const { token, appId, uid } = await fetchVoiceToken(roomId as string)
        if (cancelled) return

        await client.join(appId, roomId as string, token, uid)
        if (cancelled) return

        const micTrack = await AgoraRTC.createMicrophoneAudioTrack()
        if (cancelled) {
          micTrack.close()
          return
        }
        // start off muted, don't want people getting broadcast the second they join
        micTrack.setEnabled(false)
        micTrackRef.current = micTrack
        await client.publish([micTrack])

        setJoined(true)
        setMuted(true)
      } catch (err: any) {
        // probably either mic permission got denied or the token request failed
        console.log("voice chat could not connect:", err)
        if (!cancelled) setError(err?.message || "could not start voice chat")
      } finally {
        if (!cancelled) setConnecting(false)
      }
    }

    joinChannel()

    return () => {
      cancelled = true
      if (micTrackRef.current) {
        micTrackRef.current.close()
        micTrackRef.current = null
      }
      const client = clientRef.current
      if (client) {
        client.removeAllListeners()
        // leave() can reject if we never actually joined, not a big deal either way
        client.leave().catch(() => {})
        clientRef.current = null
      }
      setJoined(false)
      setSpeakingUids([])
    }
    // only need to redo this when the room changes or voice gets turned on/off
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roomId, enabled])

  function toggleMute() {
    const track = micTrackRef.current
    if (!track) return
    const nextMuted = !muted
    track.setEnabled(!nextMuted)
    setMuted(nextMuted)
  }

  return { connecting, joined, muted, toggleMute, error, speakingUids }
}
