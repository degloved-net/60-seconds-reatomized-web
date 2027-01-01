using TMPro;
using UnityEngine;

public class SetFontMaterial : MonoBehaviour
{
	[SerializeField] private FontMaterialsForLocalization _fontData;

	private TextMeshProUGUI _text;
	private TMP_FontAsset _font;
	private Material _material;

	private void OnEnable()
	{
		LateUpdate();
	}

	private void LateUpdate()
	{
		if (_text == null)
		{
			_text = GetComponent<TextMeshProUGUI>();
		}
		if (_text.font != _font)
		{
			_font = _text.font;
			_material = _fontData.Find(_font.name);
		}
		if (_material != null && _text.fontSharedMaterial != _material)
		{
			_text.fontSharedMaterial = _material;
		}
	}
}
