using System.Collections.Generic;
using FMOD.Studio;
using UnityEngine;

public class WebSound
{
	private class Entry
	{
		public string path, bus;
		public int takes, last = -1;
		public bool loop, spatial;
		public float near, far, length;
		public AudioClip[] clips;
	}

	public class Bus
	{
		public string path;
		public float volume = 1f;
		public bool muted, paused;

		public bool Holds(string other) => path == "bus:/" || other == path || other.StartsWith(path + "/");
	}

	private const float FadeTime = 0.5f, ShortSound = 20f;

	private static readonly Dictionary<string, Entry> entries = new Dictionary<string, Entry>();
	private static readonly Dictionary<string, Bus> buses = new Dictionary<string, Bus>();
	private static readonly List<WebSound> playing = new List<WebSound>();
	private static readonly Stack<AudioSource> free = new Stack<AudioSource>();
	private static GameObject root;

	private readonly string path;
	private Entry entry;
	private AudioSource source;
	private float volume = 1f, fade = 1f, elapsed;
	private bool paused, held, moved;
	private Vector3 position;

	public PLAYBACK_STATE State { get; private set; } = PLAYBACK_STATE.STOPPED;

	public WebSound(string path)
	{
		this.path = path;
		entries.TryGetValue(path, out entry);
	}

	[RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.BeforeSceneLoad)]
	private static void Load()
	{
		foreach (string line in Resources.Load<TextAsset>("Sounds/sounds").text.Split('\n'))
		{
			string[] cells = line.Split('\t');
			if (cells.Length < 8)
			{
				continue;
			}
			entries["event:/" + cells[0]] = new Entry
			{
				path = "Sounds/" + cells[0], bus = cells[1], takes = int.Parse(cells[2]), loop = cells[3] == "1", spatial = cells[4] == "1",
				near = Number(cells[5]), far = Number(cells[6]), length = Number(cells[7])
			};
		}
		root = new GameObject("Sounds");
		root.AddComponent<Updater>();
		Object.DontDestroyOnLoad(root);
	}

	private static float Number(string text) => float.Parse(text, System.Globalization.CultureInfo.InvariantCulture);

	public static bool Exists(string path) => !string.IsNullOrEmpty(path) && (entries.ContainsKey(path) || entries.ContainsKey(path + "0"));

	public static Bus GetBus(string path)
	{
		if (!buses.TryGetValue(path, out Bus bus))
		{
			buses[path] = bus = new Bus { path = path };
		}
		return bus;
	}

	public void SetParameter(string name, float value)
	{
		if (entries.TryGetValue(path + Mathf.RoundToInt(value), out Entry variant) && name == "Ambient")
		{
			entry = variant;
		}
	}

	public void SetVolume(float value)
	{
		volume = value;
		Refresh();
	}

	public void SetPaused(bool value)
	{
		paused = value;
		Refresh();
	}

	public void SetPosition(Vector3 value)
	{
		position = value;
		moved = true;
		if (source != null)
		{
			source.transform.position = value;
		}
	}

	public void Start()
	{
		Stop(false);
		elapsed = 0f;
		fade = 1f;
		held = false;
		if (entry == null || entry.takes == 0)
		{
			return;
		}
		State = PLAYBACK_STATE.PLAYING;
		playing.Add(this);
		if (!entry.loop && entry.length < ShortSound && WebApp.SoundBlocked())
		{
			return;
		}
		AudioClip clip = NextTake();
		if (clip == null)
		{
			return;
		}
		source = free.Count > 0 ? free.Pop() : NewSource();
		source.clip = clip;
		source.loop = entry.loop;
		source.spatialBlend = entry.spatial && moved ? 1f : 0f;
		source.minDistance = entry.near;
		source.maxDistance = entry.far;
		source.transform.position = position;
		Refresh();
		source.Play();
		if (held)
		{
			source.Pause();
		}
	}

	private AudioClip NextTake()
	{
		if (entry.clips == null)
		{
			entry.clips = new AudioClip[entry.takes];
		}
		int take = Random.Range(0, entry.takes);
		if (take == entry.last)
		{
			take = (take + 1) % entry.takes;
		}
		entry.last = take;
		if (entry.clips[take] == null)
		{
			entry.clips[take] = Resources.Load<AudioClip>(entry.path + "~" + take);
		}
		return entry.clips[take];
	}

	private static AudioSource NewSource()
	{
		GameObject holder = new GameObject("Sound");
		holder.transform.SetParent(root.transform);
		AudioSource source = holder.AddComponent<AudioSource>();
		source.playOnAwake = false;
		source.rolloffMode = AudioRolloffMode.Linear;
		source.dopplerLevel = 0f;
		return source;
	}

	public void Stop(bool fadeOut)
	{
		if (State == PLAYBACK_STATE.STOPPED)
		{
			return;
		}
		if (fadeOut && source != null)
		{
			State = PLAYBACK_STATE.STOPPING;
			return;
		}
		State = PLAYBACK_STATE.STOPPED;
		playing.Remove(this);
		if (source != null)
		{
			AudioClip clip = source.clip;
			source.Stop();
			source.clip = null;
			free.Push(source);
			source = null;
			Unload(clip);
		}
	}

	private void Unload(AudioClip clip)
	{
		int take = System.Array.IndexOf(entry.clips, clip);
		if (entry.length >= ShortSound && take >= 0 && !playing.Exists(sound => sound.source != null && sound.source.clip == clip))
		{
			entry.clips[take] = null;
			Resources.UnloadAsset(clip);
		}
	}

	private void Refresh()
	{
		if (entry == null)
		{
			return;
		}
		float total = volume * fade;
		bool hold = paused;
		foreach (Bus bus in buses.Values)
		{
			if (bus.Holds(entry.bus))
			{
				total *= bus.muted ? 0f : bus.volume;
				hold |= bus.paused;
			}
		}
		if (source != null)
		{
			source.volume = total;
			if (hold != held && hold)
			{
				source.Pause();
			}
			else if (hold != held)
			{
				source.UnPause();
			}
		}
		held = hold;
	}

	private void Tick(float time, bool blocked)
	{
		if (held || blocked && source != null && State == PLAYBACK_STATE.PLAYING)
		{
			return;
		}
		elapsed += time;
		if (State == PLAYBACK_STATE.STOPPING)
		{
			fade -= time / FadeTime;
			Refresh();
		}
		if (fade <= 0f || !entry.loop && elapsed >= entry.length)
		{
			Stop(false);
		}
	}

	public static void RefreshAll()
	{
		foreach (WebSound sound in playing)
		{
			sound.Refresh();
		}
	}

	public static void StopAll(Bus bus, bool fadeOut)
	{
		foreach (WebSound sound in playing.ToArray())
		{
			if (bus.Holds(sound.entry.bus))
			{
				sound.Stop(fadeOut);
			}
		}
	}

	private class Updater : MonoBehaviour
	{
		private void Update()
		{
			bool blocked = WebApp.SoundBlocked();
			for (int i = playing.Count - 1; i >= 0; i--)
			{
				playing[i].Tick(Time.unscaledDeltaTime, blocked);
			}
		}
	}
}
