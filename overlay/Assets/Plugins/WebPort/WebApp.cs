using System.Runtime.InteropServices;
using UnityEngine;

public static class WebApp
{
#if UNITY_WEBGL && !UNITY_EDITOR
	[DllImport("__Internal")] public static extern bool SoundBlocked();
	[DllImport("__Internal")] public static extern bool FullScreen();
	[DllImport("__Internal")] public static extern void SetFullScreen(bool on);
	[DllImport("__Internal")] public static extern void SyncFiles();
	[DllImport("__Internal")] public static extern void Quit();
#else
	public static bool SoundBlocked() => false;
	public static bool FullScreen() => Screen.fullScreen;
	public static void SetFullScreen(bool on) => Screen.fullScreen = on;
	public static void SyncFiles() { }
	public static void Quit() { }
#endif

	public static Resolution[] Resolutions => new[] { new Resolution { width = Screen.width, height = Screen.height, refreshRate = 60 } };
}
