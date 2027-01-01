using I2.Loc;
using UnityEngine;

public static class StoredLanguage
{
	private static LanguageSourceData source;
	private static int current;

	public static void Load(LanguageSourceData data, int language)
	{
		if (data == source && language == current)
		{
			return;
		}
		TextAsset file = Resources.Load<TextAsset>("Languages/" + data.mLanguages[language].Code);
		string[] texts = file.text.Split('\u0001');
		Resources.UnloadAsset(file);
		for (int i = 0; i < texts.Length; i++)
		{
			string[] all = data.mTerms[i].Languages;
			all[current] = null;
			all[language] = texts[i];
		}
		source = data;
		current = language;
	}
}
