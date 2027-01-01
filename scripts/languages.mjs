import {mkdirSync, readFileSync, renameSync, writeFileSync} from 'node:fs';
import {basename, extname, join} from 'node:path';
import {files, guid, read, write} from './shrink.mjs';

const SOURCE = 'Resources/I2Languages.asset', LOCALIZE = 'Plugins/Assembly-CSharp-firstpass/I2/Loc/Localize.cs.meta';
const LARGE = /^(DroidSansFallback|Noto)/;

function value(text) {
    if (text.startsWith('"')) return JSON.parse(text);
    return text.startsWith("'") ? text.slice(1, -1).replaceAll("''", "'") : text;
}

export function splitLanguages(assets) {
    const path = join(assets, SOURCE), text = readFileSync(path, 'utf8'), folder = join(assets, 'Resources', 'Languages'), terms = [];
    const codes = [...text.matchAll(/^      Code: (.+)$/gm)].map(([, code]) => code);
    const short = text.replace(/^(    - Term: (.*)\n.*\n      Languages:)((?:\n      - .*)+)$/gm, (all, start, name, lines) => {
        const texts = lines.split('\n      - ').slice(1).map(value);
        if (texts.length < codes.length) throw Error(`${name} has ${texts.length} languages`);
        terms.push({name: value(name), texts});
        return `${start} []`;
    }).replace(/^    Assets:\n(?:    - .*\n)+/m, '    Assets: []\n');
    if (terms.length !== text.match(/^    - Term:/gm).length) throw Error('some texts were not read');
    mkdirSync(folder);
    codes.forEach((code, i) => {
        const near = codes.map((other, j) => j).filter(j => j !== i && codes[j].startsWith(code.split('-')[0]));
        const order = [i, ...near, ...codes.keys()];
        writeFileSync(join(folder, `${code}.txt`), terms.map(({texts}) => texts[order.find(j => texts[j])] ?? '').join('\u0001'));
    });
    writeFileSync(path, short);
    return new Map(terms.filter(({name}) => name.startsWith('UI/Font/')).map(({name, texts}) => [name, texts]));
}

export function loadFontsLater(assets, project, choices) {
    const fonts = new Map(), names = new Map(), materials = new Map(), tables = new Map();
    const script = name => guid(join(assets, 'Plugins/Assembly-CSharp-firstpass', `${name}.cs.meta`)), localize = script('I2/Loc/Localize'), outline = script('SetFontMaterial');
    for (const path of files(assets, '.mat')) materials.set(guid(`${path}.meta`), basename(path, '.mat'));
    for (const path of files(join(assets, 'MonoBehaviour'), '.asset')) {
        const text = read(path);
        if (!text.includes('m_AtlasPopulationMode:')) continue;
        const name = basename(path, '.asset'), id = guid(`${path}.meta`);
        fonts.set(id, {name, material: text.match(/^  (?:material|m_Material): \{fileID: 2100000, guid: (\w+)/m)[1]});
        names.set(name, id);
        for (const ending of ['', '.meta']) renameSync(path + ending, join(assets, 'Resources', `${name}.asset${ending}`));
    }

    const needed = new Set(), listed = text => [...text.matchAll(/guid: (\w+)/g)].map(([, id]) => id);
    for (const path of files(join(assets, 'Objects'), '.asset')) {
        const text = read(path), file = guid(`${path}.meta`);
        const changed = text.replace(/^--- !u!114 &(\d+)\n(?:(?!---).*\n)*?  _originalFont:\n((?:  - .*\n)+)  _fontMaterial:\n((?:  - .*\n)+)/gm, (all, id, from, to) => {
            const [own, outlines] = [from, to].map(listed), row = value => `  - ${value}\n`;
            if (own.length !== outlines.length) throw Error(`a font has no outline in ${basename(path)}`);
            outlines.forEach(material => needed.add(material));
            tables.set(`${file} ${id}`, new Map(own.map((font, i) => [font, outlines[i]])));
            return all.replace(`_originalFont:\n${from}`, () => `_fonts:\n${own.map(font => row(fonts.get(font).name)).join('')}`)
                .replace(`_fontMaterial:\n${to}`, () => `_materials:\n${outlines.map(material => row(materials.get(material))).join('')}`);
        });
        if (changed !== text) write(path, changed);
    }
    for (const id of needed) for (const ending of ['.mat', '.mat.meta']) renameSync(join(assets, 'Material', materials.get(id) + ending), join(assets, 'Resources', materials.get(id) + ending));

    const field = (text, name) => text.match(new RegExp(`^  ${name}: \\{fileID: (-?\\d+)(?:, guid: (\\w+))?`, 'm'));
    for (const path of files(assets, '.unity', '.prefab')) {
        const text = read(path);
        if (!text.includes('m_fontAsset:')) continue;
        const parts = text.split(/^(?=--- )/m), terms = new Map(), outlined = new Map();
        for (const part of parts) {
            if (!part.includes('  m_Enabled: 1\n')) continue;
            if (part.includes(localize)) terms.set(field(part, 'm_GameObject')[1], part.match(/^  mTermSecondary: (.*)/m)[1]);
            if (part.includes(outline)) outlined.set(field(part, 'm_GameObject')[1], tables.get(field(part, '_fontData').slice(1).reverse().join(' ')));
        }
        const changed = parts.map(part => {
            const [, , current] = field(part, 'm_fontAsset') ?? [], font = fonts.get(current);
            if (!font) return part;
            const [, , material] = field(part, 'm_sharedMaterial'), [, owner] = field(part, 'm_GameObject'), choice = choices.get(terms.get(owner));
            if (!material) return part.replace(/^(  m_fontAsset:) .*/m, '$1 {fileID: 0}');
            if (!choice) {
                if (LARGE.test(font.name)) throw Error(`${font.name} is always needed in ${basename(path)}`);
                return part;
            }
            if (material !== font.material && choice.includes(font.name) && !outlined.get(owner)?.has(current)) throw Error(`${basename(path)} has ${font.name} with ${materials.get(material)}`);
            const first = names.get(choice[0]);
            return part.replace(/^(  m_fontAsset:) .*/m, `$1 {fileID: 11400000, guid: ${first}, type: 2}`)
                .replace(/^(  m_sharedMaterial:) .*/m, `$1 {fileID: 2100000, guid: ${fonts.get(first).material}, type: 2}`);
        }).join('');
        if (changed !== text) write(path, changed);
    }

    const settings = join(assets, 'Resources', 'TMP Settings.asset'), text = read(settings), spare = [];
    write(settings, text.replace(/^  m_fallbackFontAssets:\n((?:  - .*\n)+)/m, (all, list) => {
        for (const [, id] of list.matchAll(/guid: (\w+)/g)) spare.push(fonts.get(id).name);
        return '  m_fallbackFontAssets: []\n';
    }));
    const change = (name, ...changes) => {
        const source = join(project, 'Packages/com.unity.textmeshpro/Scripts/Runtime', `${name}.cs`);
        write(source, changes.reduce((code, [from, to]) => {
            if (!code.includes(from)) throw Error(`${from} is not in ${name}`);
            return code.replace(from, () => to);
        }, read(source)));
    };
    change('TMP_Settings', ['get { return instance.m_fallbackFontAssets; }',
        `get { if (instance.m_fallbackFontAssets.Count == 0) LoadFallback(instance.m_fallbackFontAssets); return instance.m_fallbackFontAssets; }\n        }\n\n`
        + `        static readonly string[] k_Fallbacks = { ${spare.map(name => `"${name}"`).join(', ')} };\n\n`
        + `        internal static bool LoadFallback(List<TMP_FontAsset> loaded)\n        {\n`
        + `            if (loaded != instance.m_fallbackFontAssets || loaded.Count == k_Fallbacks.Length) return false;\n`
        + `            if (loaded.Count == 0) UnityEngine.SceneManagement.SceneManager.sceneUnloaded += ForgetFallbacks;\n`
        + `            loaded.Add(Resources.Load<TMP_FontAsset>(k_Fallbacks[loaded.Count]));\n            return true;\n        }\n\n`
        + `        static void ForgetFallbacks(UnityEngine.SceneManagement.Scene scene)\n        {\n`
        + `            UnityEngine.SceneManagement.SceneManager.sceneUnloaded -= ForgetFallbacks;\n            instance.m_fallbackFontAssets.Clear();`]);
    change('TMP_FontAssetUtilities', ['            int fontAssetCount = fontAssets.Count;\n\n', ''],
        ['i < fontAssetCount; i++', 'i < fontAssets.Count || TMP_Settings.LoadFallback(fontAssets); i++']);
    change('TMP_Text', ['if (TMP_Settings.fallbackFontAssets != null', 'if (m_overflowMode == TextOverflowModes.Ellipsis && TMP_Settings.fallbackFontAssets != null']);
    console.log(`${fonts.size} fonts load when needed, ${needed.size} materials with them`);
}
