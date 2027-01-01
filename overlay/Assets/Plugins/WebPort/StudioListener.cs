using UnityEngine;

namespace FMODUnity
{
	public class StudioListener : MonoBehaviour
	{
		public GameObject attenuationObject;

		public int ListenerNumber;

		private void OnEnable()
		{
			AudioListener own = gameObject.TryGetComponent(out AudioListener found) ? found : gameObject.AddComponent<AudioListener>();
			foreach (AudioListener other in FindObjectsOfType<AudioListener>())
			{
				other.enabled = other == own;
			}
		}
	}
}
