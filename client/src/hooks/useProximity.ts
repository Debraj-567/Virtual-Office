// Drives automatic LiveKit connect/disconnect from proximity.enter/proximity.leave events, and
// applies distance-based volume falloff to nearby peers' remote audio tracks.
import { useEffect, useRef } from 'react';
import { Room, RoomEvent, Track } from 'livekit-client';
import type { RemoteAudioTrack, RemoteVideoTrack } from 'livekit-client';
import type { ProximityEnterPayload, ProximityLeavePayload } from 'shared/types';

import { PROXIMITY_RADIUS_PX } from '../lib/constants';
import { joinLivekitRoom } from '../lib/livekitClient';
import { socket } from '../lib/socket';
import { useProximityStore } from '../state/useProximityStore';

// ─────────────────────────────────────────────────────────
// useProximity()
// Purpose: joins a single shared LiveKit room on the first nearby peer and disconnects once no
// peers remain nearby; scales each nearby peer's remote audio volume by live distance so audio
// attenuates as avatars move apart, per Section C.
// Reusability: side-effect-only hook, mount once (e.g. from OfficePage) — not meant to be called
// from more than one component at a time, since it owns the shared `socket` proximity listeners
// and a single LiveKit Room connection.
// ─────────────────────────────────────────────────────────
export function useProximity(): void {
  const roomRef = useRef<Room | null>(null);
  // LiveKit does not auto-play remote audio — a track must be attached to a media element.
  // These elements are invisible and exist purely for playback; video gets its own visible
  // element in ProximityMediaLayer.
  const audioElsRef = useRef<Map<string, HTMLMediaElement>>(new Map());

  useEffect(() => {
    function registerTrackListeners(room: Room) {
      room.on(RoomEvent.TrackSubscribed, (track, _publication, participant) => {
        if (track.kind === Track.Kind.Video) {
          useProximityStore
            .getState()
            .setNearbyPeer(participant.identity, { videoTrack: track as RemoteVideoTrack });
        } else if (track.kind === Track.Kind.Audio) {
          const el = track.attach();
          el.style.display = 'none';
          document.body.appendChild(el);
          audioElsRef.current.set(participant.identity, el);
          useProximityStore.getState().setNearbyPeer(participant.identity, { hasAudio: true });
        }
      });

      room.on(RoomEvent.TrackUnsubscribed, (track, _publication, participant) => {
        if (track.kind === Track.Kind.Video) {
          useProximityStore
            .getState()
            .setNearbyPeer(participant.identity, { videoTrack: undefined });
        } else if (track.kind === Track.Kind.Audio) {
          const el = audioElsRef.current.get(participant.identity);
          if (el) {
            track.detach(el);
            el.remove();
            audioElsRef.current.delete(participant.identity);
          }
          useProximityStore.getState().setNearbyPeer(participant.identity, { hasAudio: false });
        }
      });

      room.on(RoomEvent.ParticipantDisconnected, (participant) => {
        const el = audioElsRef.current.get(participant.identity);
        if (el) {
          el.remove();
          audioElsRef.current.delete(participant.identity);
        }
        useProximityStore.getState().removeNearbyPeer(participant.identity);
      });

      // Real WebRTC audio-level data from LiveKit — drives the avatar speaking-ring animation,
      // not a fabricated effect. Fires with the full current set of active speakers each time.
      room.on(RoomEvent.ActiveSpeakersChanged, (speakers) => {
        const speakingIds = new Set(speakers.map((p) => p.identity));
        const store = useProximityStore.getState();

        for (const peerId of Object.keys(store.nearbyPeers)) {
          store.setNearbyPeer(peerId, { isSpeaking: speakingIds.has(peerId) });
        }
        store.setLocalIsSpeaking(speakingIds.has(room.localParticipant.identity));
      });
    }

    async function handleEnter(payload: ProximityEnterPayload) {
      // While the user has explicitly joined a meeting room (useMeetingRoom.ts), skip ambient
      // proximity entirely — they shouldn't be pulled into two audio rooms at once.
      if (useProximityStore.getState().meetingRoomActive) return;

      useProximityStore.getState().setNearbyPeer(payload.peerId, { distance: payload.distance });

      // Join once, on the first nearby peer — later proximity.enter events for additional peers
      // just extend the nearby set, they don't reconnect (the room is shared, see
      // server/src/socket/proximityHandlers.ts).
      if (roomRef.current) return;
      try {
        const room = await joinLivekitRoom(payload.livekitUrl, payload.livekitToken);
        roomRef.current = room;
        registerTrackListeners(room);
      } catch (err) {
        console.error('[useProximity] failed to join LiveKit room', err);
      }
    }

    function handleLeave({ peerId }: ProximityLeavePayload) {
      useProximityStore.getState().removeNearbyPeer(peerId);

      const stillNearbyAnyone = Object.keys(useProximityStore.getState().nearbyPeers).length > 0;
      if (!stillNearbyAnyone && roomRef.current) {
        roomRef.current.disconnect();
        roomRef.current = null;
        useProximityStore.getState().setLocalIsSpeaking(false);
      }
    }

    socket.on('proximity.enter', handleEnter);
    socket.on('proximity.leave', handleLeave);

    // If a meeting room is joined while already connected to the ambient proximity room, drop
    // the ambient connection immediately rather than waiting for the next proximity.leave.
    const unsubscribeMeetingRoom = useProximityStore.subscribe((state, prevState) => {
      if (state.meetingRoomActive && !prevState.meetingRoomActive && roomRef.current) {
        roomRef.current.disconnect();
        roomRef.current = null;
        useProximityStore.getState().clearNearbyPeers();
        useProximityStore.getState().setLocalIsSpeaking(false);
      }
    });

    // Recomputed on every position-store change (i.e. every position tick, per Section C) so
    // volume tracks live distance rather than only the distance captured at proximity.enter time.
    const unsubscribe = useProximityStore.subscribe((state) => {
      const room = roomRef.current;
      if (!room) return;

      // Read-only pass: computes volume from position data and applies it directly to LiveKit
      // tracks. Deliberately does not write the recomputed distance back into the store — doing
      // so from inside this store's own subscriber would re-trigger it on every peer, every tick.
      for (const peerId of Object.keys(state.nearbyPeers)) {
        const peerPos = state.peerPositions[peerId];
        if (!peerPos) continue;

        const distance = Math.hypot(
          peerPos.x - state.localPosition.x,
          peerPos.y - state.localPosition.y
        );
        const volume = Math.max(0, 1 - distance / PROXIMITY_RADIUS_PX);

        const audioTrack = room.remoteParticipants
          .get(peerId)
          ?.getTrackPublication(Track.Source.Microphone)?.track;
        if (audioTrack?.kind === Track.Kind.Audio) {
          (audioTrack as RemoteAudioTrack).setVolume(volume);
        }
      }
    });

    return () => {
      socket.off('proximity.enter', handleEnter);
      socket.off('proximity.leave', handleLeave);
      unsubscribe();
      unsubscribeMeetingRoom();
      roomRef.current?.disconnect();
      roomRef.current = null;
      for (const el of audioElsRef.current.values()) el.remove();
      audioElsRef.current.clear();
      useProximityStore.getState().clearNearbyPeers();
      useProximityStore.getState().setLocalIsSpeaking(false);
    };
  }, []);
}
