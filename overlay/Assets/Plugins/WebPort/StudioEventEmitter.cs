using System;
using FMOD.Studio;
using UnityEngine;

namespace FMODUnity
{
	public enum EmitterGameEvent
	{
		None = 0,
		ObjectStart = 1,
		ObjectDestroy = 2,
		TriggerEnter = 3,
		TriggerExit = 4,
		ObjectEnable = 11,
		ObjectDisable = 12
	}

	[Serializable]
	public class ParamRef
	{
		public string Name;

		public float Value;
	}

	public class StudioEventEmitter : MonoBehaviour
	{
		[EventRef]
		public string Event = "";

		public EmitterGameEvent PlayEvent = EmitterGameEvent.None;

		public EmitterGameEvent StopEvent = EmitterGameEvent.None;

		public bool AllowFadeout = true;

		public bool TriggerOnce;

		public ParamRef[] Params = new ParamRef[0];

		private EventInstance instance;

		private bool played;

		public EventInstance EventInstance
		{
			get
			{
				if (!instance.isValid())
				{
					instance = RuntimeManager.CreateInstance(Event);
				}
				return instance;
			}
		}

		private void Start() => Handle(EmitterGameEvent.ObjectStart);

		private void OnEnable() => Handle(EmitterGameEvent.ObjectEnable);

		private void OnDisable() => Handle(EmitterGameEvent.ObjectDisable);

		private void OnDestroy()
		{
			Handle(EmitterGameEvent.ObjectDestroy);
			instance.stop(STOP_MODE.ALLOWFADEOUT);
		}

		private void Handle(EmitterGameEvent happened)
		{
			if (PlayEvent == happened)
			{
				Play();
			}
			if (StopEvent == happened)
			{
				Stop();
			}
		}

		private void Update()
		{
			if (IsPlaying())
			{
				instance.set3DAttributes(transform.position);
			}
		}

		public void Play()
		{
			if (TriggerOnce && played || string.IsNullOrEmpty(Event))
			{
				return;
			}
			played = true;
			foreach (ParamRef parameter in Params)
			{
				EventInstance.setParameterByName(parameter.Name, parameter.Value);
			}
			EventInstance.set3DAttributes(transform.position);
			EventInstance.start();
		}

		public void Stop() => instance.stop(AllowFadeout ? STOP_MODE.ALLOWFADEOUT : STOP_MODE.IMMEDIATE);

		public void SetParameter(string name, float value, bool ignoreSeekSpeed = false) => EventInstance.setParameterByName(name, value);

		public bool IsPlaying()
		{
			instance.getPlaybackState(out PLAYBACK_STATE state);
			return state != PLAYBACK_STATE.STOPPED;
		}
	}
}
