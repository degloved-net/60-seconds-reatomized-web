using System.IO;
using UnityEngine;

namespace Steamworks
{
	public enum EOverlayToStoreFlag
	{
		k_EOverlayToStoreFlag_None = 0
	}

	public struct AppId_t
	{
		public uint m_AppId;

		public AppId_t(uint id) => m_AppId = id;

		public override string ToString() => m_AppId.ToString();
	}

	public struct CSteamID
	{
		public ulong m_SteamID;
	}

	public struct GameOverlayActivated_t
	{
		public byte m_bActive;
	}

	public class Callback<T>
	{
		public delegate void DispatchDelegate(T data);

		public static Callback<T> Create(DispatchDelegate handler) => new Callback<T>();

		public void Dispose() { }
	}

	public static class SteamAPI
	{
		public static bool IsSteamRunning() => true;
	}

	public static class SteamUser
	{
		public static CSteamID GetSteamID() => default;
	}

	public static class SteamUtils
	{
		public static AppId_t GetAppID() => new AppId_t(1012880);
	}

	public static class SteamApps
	{
		public static bool BIsSubscribedApp(AppId_t id) => true;

		public static string GetCurrentGameLanguage()
		{
			switch (Application.systemLanguage)
			{
			case SystemLanguage.ChineseTraditional:
				return "tchinese";
			case SystemLanguage.Chinese:
			case SystemLanguage.ChineseSimplified:
				return "schinese";
			case SystemLanguage.Korean:
				return "koreana";
			case SystemLanguage.Portuguese:
				return "brazilian";
			case SystemLanguage.Unknown:
				return "english";
			default:
				return Application.systemLanguage.ToString().ToLowerInvariant();
			}
		}
	}

	public static class SteamFriends
	{
		public static bool SetRichPresence(string key, string value) => true;

		public static void ActivateGameOverlayToStore(AppId_t id, EOverlayToStoreFlag flag) =>
			Application.OpenURL("https://store.steampowered.com/app/" + id);
	}

	public static class SteamRemoteStorage
	{
		private static string PathOf(string name) => Path.Combine(Application.persistentDataPath, name);

		public static bool FileExists(string name) => File.Exists(PathOf(name));

		public static int GetFileSize(string name) => FileExists(name) ? (int)new FileInfo(PathOf(name)).Length : 0;

		public static int FileRead(string name, byte[] data, int size)
		{
			byte[] saved = File.ReadAllBytes(PathOf(name));
			System.Array.Copy(saved, data, Mathf.Min(size, saved.Length));
			return Mathf.Min(size, saved.Length);
		}

		public static bool FileWrite(string name, byte[] data, int size)
		{
			File.WriteAllBytes(PathOf(name), data);
			WebApp.SyncFiles();
			return true;
		}

		public static bool FileDelete(string name)
		{
			File.Delete(PathOf(name));
			WebApp.SyncFiles();
			return true;
		}
	}

	public static class SteamUserStats
	{
		private static bool Saved(bool changed)
		{
			PlayerPrefs.Save();
			return changed;
		}

		public static bool RequestCurrentStats() => true;

		public static bool StoreStats() => Saved(true);

		public static bool GetStat(string name, out int value)
		{
			value = PlayerPrefs.GetInt("stat " + name);
			return true;
		}

		public static bool GetStat(string name, out float value)
		{
			value = PlayerPrefs.GetFloat("float stat " + name);
			return true;
		}

		public static bool SetStat(string name, int value)
		{
			PlayerPrefs.SetInt("stat " + name, value);
			return true;
		}

		public static bool SetStat(string name, float value)
		{
			PlayerPrefs.SetFloat("float stat " + name, value);
			return true;
		}

		public static bool GetAchievement(string name, out bool achieved)
		{
			achieved = PlayerPrefs.GetInt("achievement " + name) == 1;
			return true;
		}

		public static bool SetAchievement(string name)
		{
			PlayerPrefs.SetInt("achievement " + name, 1);
			return true;
		}

		public static bool ClearAchievement(string name)
		{
			PlayerPrefs.DeleteKey("achievement " + name);
			return true;
		}

		public static bool IndicateAchievementProgress(string name, uint value, uint max) => true;

		public static bool ResetAllStats(bool bAchievementsToo) => true;
	}
}
