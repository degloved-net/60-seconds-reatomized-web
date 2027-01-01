namespace FMOD
{
	public enum RESULT
	{
		OK = 0
	}
}

namespace FMOD.Studio
{
	public enum STOP_MODE
	{
		ALLOWFADEOUT = 0,
		IMMEDIATE = 1
	}

	public enum PLAYBACK_STATE
	{
		PLAYING = 0,
		SUSTAINING = 1,
		STOPPED = 2,
		STARTING = 3,
		STOPPING = 4
	}

	public struct EventInstance
	{
		public WebSound sound;

		public bool isValid() => sound != null;

		public RESULT start()
		{
			sound?.Start();
			return RESULT.OK;
		}

		public RESULT stop(STOP_MODE mode)
		{
			sound?.Stop(mode == STOP_MODE.ALLOWFADEOUT);
			return RESULT.OK;
		}

		public RESULT release() => RESULT.OK;

		public RESULT setVolume(float volume)
		{
			sound?.SetVolume(volume);
			return RESULT.OK;
		}

		public RESULT setPaused(bool paused)
		{
			sound?.SetPaused(paused);
			return RESULT.OK;
		}

		public RESULT setParameterByName(string name, float value, bool ignoreSeekSpeed = false)
		{
			sound?.SetParameter(name, value);
			return RESULT.OK;
		}

		public RESULT getParameterByName(string name, out float value)
		{
			value = 0f;
			return RESULT.OK;
		}

		public RESULT getPlaybackState(out PLAYBACK_STATE state)
		{
			state = sound?.State ?? PLAYBACK_STATE.STOPPED;
			return RESULT.OK;
		}

		public RESULT set3DAttributes(UnityEngine.Vector3 position)
		{
			sound?.SetPosition(position);
			return RESULT.OK;
		}
	}

	public struct Bus
	{
		public WebSound.Bus bus;

		public bool isValid() => bus != null;

		public RESULT getVolume(out float volume) => getVolume(out volume, out _);

		public RESULT getVolume(out float volume, out float finalVolume)
		{
			volume = finalVolume = bus?.volume ?? 0f;
			return RESULT.OK;
		}

		public RESULT setVolume(float volume)
		{
			bus.volume = volume;
			WebSound.RefreshAll();
			return RESULT.OK;
		}

		public RESULT getMute(out bool mute)
		{
			mute = bus.muted;
			return RESULT.OK;
		}

		public RESULT setMute(bool mute)
		{
			bus.muted = mute;
			WebSound.RefreshAll();
			return RESULT.OK;
		}

		public RESULT getPaused(out bool paused)
		{
			paused = bus.paused;
			return RESULT.OK;
		}

		public RESULT setPaused(bool paused)
		{
			bus.paused = paused;
			WebSound.RefreshAll();
			return RESULT.OK;
		}

		public RESULT stopAllEvents(STOP_MODE mode)
		{
			if (bus != null)
			{
				WebSound.StopAll(bus, mode == STOP_MODE.ALLOWFADEOUT);
			}
			return RESULT.OK;
		}
	}
}
