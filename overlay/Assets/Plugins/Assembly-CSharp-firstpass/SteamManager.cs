using UnityEngine;

public class SteamManager : MonoBehaviour
{
	public static bool Initialized => true;

	public static bool IsRunningOnSteamDeck() => false;
}
