using I2.Loc;
using TMPro;
using UnityEngine;
using UnityEngine.UI;

public static class WebMenu
{
	public static void Setup()
	{
		GameObject sign = GameObject.Find("PerspectiveUI/Buttons/Exit");
		foreach (Localize localize in sign.GetComponents<Localize>())
		{
			Object.DestroyImmediate(localize);
		}
		TextMeshProUGUI label = sign.GetComponent<TextMeshProUGUI>();
		label.isRightToLeftText = false;
		label.text = "GitHub";

		RectTransform corner = (RectTransform)sign.transform.parent.parent;
		AddLine(corner, label, "Web Port Version 1", 265f);
		TextMeshProUGUI author = AddLine(corner, label, "Port by Cirsius", 155f);
		author.raycastTarget = true;
		Button button = author.gameObject.AddComponent<Button>();
		ColorBlock colors = button.colors;
		colors.highlightedColor = colors.pressedColor = new Color(1f, 0.85f, 0.2f);
		colors.selectedColor = Color.white;
		button.colors = colors;
		button.navigation = new Navigation { mode = Navigation.Mode.None };
		button.onClick.AddListener(() => Application.OpenURL("https://cirsius.net"));
	}

	public static void OpenGitHub() => Application.OpenURL("https://github.com/degloved-net/60-seconds-reatomized-web");

	private static TextMeshProUGUI AddLine(RectTransform corner, TextMeshProUGUI style, string words, float height)
	{
		GameObject line = new GameObject(words, typeof(RectTransform)) { layer = corner.gameObject.layer };
		line.transform.SetParent(corner, worldPositionStays: false);
		TextMeshProUGUI text = line.AddComponent<TextMeshProUGUI>();
		text.font = style.font;
		text.fontSharedMaterial = style.fontSharedMaterial;
		text.fontSize = 90f;
		text.color = Color.white;
		text.alignment = TextAlignmentOptions.BottomLeft;
		text.enableWordWrapping = false;
		text.raycastTarget = false;
		text.text = words;
		RectTransform area = text.rectTransform;
		area.anchorMin = area.anchorMax = area.pivot = Vector2.zero;
		area.anchoredPosition = new Vector2(80f, height);
		area.sizeDelta = text.GetPreferredValues();
		return text;
	}
}
