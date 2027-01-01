using System.Linq;
using System.Text.RegularExpressions;
using UnityEditor;
using UnityEditor.Build.Reporting;
using UnityEditor.Rendering;
using UnityEngine.Rendering;

public static class WebBuild
{
	public static void Build()
	{
		string[] args = System.Environment.GetCommandLineArgs();

		PlayerSettings.SetUseDefaultGraphicsAPIs(BuildTarget.WebGL, false);
		PlayerSettings.SetGraphicsAPIs(BuildTarget.WebGL, new[] { GraphicsDeviceType.OpenGLES3 });
		PlayerSettings.SetManagedStrippingLevel(BuildTargetGroup.WebGL, ManagedStrippingLevel.Low);
		PlayerSettings.productName = "60 Seconds! Reatomized";
		PlayerSettings.stripEngineCode = true;
		PlayerSettings.SplashScreen.show = false;
		PlayerSettings.SplashScreen.showUnityLogo = false;
		PlayerSettings.WebGL.exceptionSupport = args.Contains("-webTraces")
			? WebGLExceptionSupport.FullWithStacktrace : WebGLExceptionSupport.FullWithoutStacktrace;
		PlayerSettings.SetAdditionalIl2CppArgs("--enable-divide-by-zero-check");
		PlayerSettings.SetIl2CppCompilerConfiguration(BuildTargetGroup.WebGL, args.Contains("-webFast")
			? Il2CppCompilerConfiguration.Debug : Il2CppCompilerConfiguration.Release);
		PlayerSettings.WebGL.emscriptenArgs = "-s MEMORY_GROWTH_LINEAR_STEP=16777216" + (args.Contains("-webNames") ? " --profiling-funcs" : "");
		PlayerSettings.WebGL.compressionFormat = WebGLCompressionFormat.Disabled;
		PlayerSettings.WebGL.decompressionFallback = false;
		PlayerSettings.WebGL.dataCaching = false;
		PlayerSettings.WebGL.template = "PROJECT:SixtySeconds";
		PlayerSettings.runInBackground = true;
		EditorUserBuildSettings.webGLBuildSubtarget = WebGLTextureSubtarget.DXT;
		EditorUserBuildSettings.il2CppCodeGeneration = UnityEditor.Build.Il2CppCodeGeneration.OptimizeSize;

		foreach (GraphicsTier tier in new[] { GraphicsTier.Tier1, GraphicsTier.Tier2, GraphicsTier.Tier3 })
		{
			EditorGraphicsSettings.SetTierSettings(BuildTargetGroup.WebGL, tier,
				EditorGraphicsSettings.GetTierSettings(BuildTargetGroup.Standalone, tier));
		}

		int skip = System.Array.IndexOf(args, "-webSkip");
		BuildReport report = BuildPipeline.BuildPlayer(new BuildPlayerOptions
		{
			scenes = EditorBuildSettings.scenes.Select(s => s.path).Where(path => skip < 0 || !Regex.IsMatch(path, args[skip + 1])).ToArray(),
			target = BuildTarget.WebGL,
			locationPathName = args[System.Array.IndexOf(args, "-webOutput") + 1],
			options = BuildOptions.UncompressedAssetBundle
		});
		EditorApplication.Exit(report.summary.result == BuildResult.Succeeded ? 0 : 1);
	}
}
