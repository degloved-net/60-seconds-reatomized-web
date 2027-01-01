import {readFileSync, readdirSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';

const NODE_EDITOR = ['Create', 'Duplicate', 'NodeGUI', 'DrawNodePropertyEditor', 'OnNodeValidate', 'OnRecreate', 'HeaderBox', 'HeaderBoxBold', 'IsNodeValid',
    'GetCurrentNodeVersion', 'AllowRecursion', 'ContinueCalculation', 'InitBase', 'GetNodeRect', 'OnAddInputConnection', 'OnDeleteInputConnection',
    'OnAddOutputConnection', 'OnDeleteOutputConnection', 'OnDelete', 'DrawNode', 'DrawKnobs', 'DrawConnections', 'GetScriptableObjects', 'CopyScriptableObjects', 'Validate'];
const NODE_HELPERS = ['RemoveConnections', 'CreateInputs', 'AddNewVariable', 'RemoveVariable', 'ShouldCreateInputs', 'HasTypeChanged', 'IsNodeAlreadyOnCanvas', 'AddNewElement', 'RemoveElement'];
const member = (kind, names) => new RegExp(`^(\\t+)${kind} [\\w.<>\\[\\]]+ (?:${names.join('|')})\\b(?:\\([^\\n]*\\))?(?: =>[^\\n]*;\\n|\\n\\1\\{\\n(?:[^]*?\\n)??\\1\\}\\n)\\n?`, 'gm');

const NODE_RULES = [
    [/^using NodeEditorFramework\.Utilities;\n/gm, ''],
    [member('(?:public|protected)(?: internal)? (?:sealed )?(?:override|virtual)', NODE_EDITOR), ''],
    [member('private', NODE_HELPERS), ''],
    [/^\t+public abstract override Node Create\(Vector2 pos\);\n\n/gm, ''],
];
const RULES = [
    [/(?=TermData termData = GetTermData\(term, allowCategoryMistmatch\);)/g, 'StoredLanguage.Load(this, languageIndex);\n\t\t\t\t'],
    [/\bScriptingBackend\.Mono\b/g, 'ScriptingBackend.IL2CPP'],
    [/using Rewired\.Utils\.Platforms\.Windows;\s*/g, ''],
    [/\bMain\.GetPlatformInitializer\(\)/g, 'null'],
    [/(: this\(add: true, remove: true, draggable: true, elementNameProperty)\)/g, '$1, null, null)'],
    [/ref Color reference = ref this\.color;\s*/g, ''],
    [/\breference = color;/g, 'this.color = color;'],
    [/\bApplication\.Quit\(\)/g, 'WebApp.Quit()'],
    [/StartCoroutine\(ActuallyExitGame\(\)\);/g, 'WebMenu.OpenGitHub();'],
    [/(public void Start\(\)\s*\{\s*)(?=ResetData\(\);\s*SaveGlobalData\(\);)/g, '$1WebMenu.Setup();\n\t\t\t'],
    [/\t*private void OnApplication(?:Focus|Pause)\(bool \w+\)\s*\{\s*if \(!?\w+\)\s*\{\s*SetPause\(paused: true\);\s*\}\s*\}\s*?\n\n/g, ''],
    [/Screen\.SetResolution\(_widthVariable\.Value, _heightVariable\.Value, _isFullScreen\.Value\);/g, 'WebApp.SetFullScreen(_isFullScreen.Value);'],
    [/(?=_knobAnimator\.Play\(_isFullScreen\.Value)/g, '_isFullScreen.Value = WebApp.FullScreen();\n\t\t\t'],
    [/\bScreen\.SetResolution\([^;]*;/g, '{ }'],
    [/\bScreen\.resolutions\b/g, 'WebApp.Resolutions'],
    [/\bApplication\.targetFrameRate = 60;/g, 'Application.targetFrameRate = -1;'],
    [/(File\.WriteAllBytes\(Application\.persistentDataPath \+ "\/\/" \+ fileName, content\);)/g, '$1 WebApp.SyncFiles();'],
    [/private bool AllowRecording = true;/g, 'private bool AllowRecording = false;'],
    [/_ = string\.Empty;\s*(?=List<RenderTexture> list)/g, 'if (!AllowRecording) { return JsonUtility.ToJson(SerializationFrames); }\n\t\t'],
    [/int num = 0;\s*(?=SetUp\(\);)/g, 'if (!AllowRecording) { return; }\n\t\tint num = 0;\n\t\t'],
    [/_shareToSocialButton\.SetActive\(_survivalData\.CurrentDay > 1\);/g, '_shareToSocialButton.SetActive(value: false);'],
    [/_ => throw new UnityException\("Unsupported platforms for Asset Bundles!"\)/g, '_ => _availableContentWin'],
    [/List<SpriteAtlas> _atlasesInBuild = new List<SpriteAtlas>\(\)/g, 'List<Sprite> _atlasesInBuild = new List<Sprite>()'],
    [/(_atlasesInBuild\[i\])\.GetSprite\(name\);\s*if \(sprite != null\)/g, '$1;\n\t\t\t\t\tif (sprite != null && sprite.name == name)'],
    [/device = SystemInfo\.graphicsDeviceType;/g, 'device = GraphicsDeviceType.Direct3D11;'],
    [/\(float\)_screenHeight\.Value \/ \(float\)_screenWidth\.Value/g, '(float)Screen.height / (float)Screen.width'],
    [/private void Awake\(\)(?=\s*\{\s*if \(_camera != null\)\s*\{\s*_camera\.orthographicSize)/g, 'private void Update()'],
    [/\.Platform == Application\.platform/g, '.Platform == RuntimePlatform.WindowsPlayer'],
];

const [assets] = process.argv.slice(2), used = new Map([...NODE_RULES, ...RULES].map(rule => [rule, 0]));
for (const name of readdirSync(assets, {recursive: true}).filter(name => name.endsWith('.cs') && !name.includes('WebPort')).sort()) {
    const path = join(assets, name), text = readFileSync(path, 'utf8').replace(/^\uFEFF/, '');
    const changed = [...text.includes('NodeEditorFramework') ? NODE_RULES : [], ...RULES].reduce((code, rule) => {
        used.set(rule, used.get(rule) + (code.match(rule[0])?.length ?? 0));
        return code.replace(...rule);
    }, text);
    if (changed !== text) writeFileSync(path, changed);
}
used.forEach((count, [pattern]) => {
    if (!count) throw Error(`${pattern.source} no longer matches the game code`);
});
console.log(`${[...used.values()].reduce((a, b) => a + b)} changes to the game code`);
