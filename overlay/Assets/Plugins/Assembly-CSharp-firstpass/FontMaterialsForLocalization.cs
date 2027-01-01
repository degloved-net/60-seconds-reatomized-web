using System;
using UnityEngine;

public class FontMaterialsForLocalization : ScriptableObject
{
	[SerializeField] private string[] _fonts, _materials;

	public Material Find(string font)
	{
		int i = Array.IndexOf(_fonts, font);
		return i < 0 ? null : Resources.Load<Material>(_materials[i]);
	}
}
