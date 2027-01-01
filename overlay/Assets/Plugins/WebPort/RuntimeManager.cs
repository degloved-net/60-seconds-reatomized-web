using FMOD.Studio;
using UnityEngine;

namespace FMODUnity
{
	public class EventRefAttribute : PropertyAttribute
	{
		public string MigrateTo;
	}

	public static class RuntimeManager
	{
		public static bool IsInitialized => true;

		public static EventInstance CreateInstance(string path)
		{
			return new EventInstance { sound = new WebSound(path) };
		}

		public static Bus GetBus(string path) => new Bus { bus = WebSound.GetBus(path) };

		public static void LoadBank(string name, bool loadSamples = false) { }

		public static void PauseAllEvents(bool paused) => GetBus("bus:/").setPaused(paused);

		public static void PlayOneShot(string path, Vector3 position = default)
		{
			EventInstance instance = CreateInstance(path);
			instance.set3DAttributes(position);
			instance.start();
		}
	}

	public static class RuntimeUtils
	{
		public static Vector3 To3DAttributes(this Vector3 position) => position;

		public static Vector3 To3DAttributes(this GameObject source, Rigidbody body = null) => source.transform.position;

		public static Vector3 To3DAttributes(this Transform source) => source.position;
	}
}
