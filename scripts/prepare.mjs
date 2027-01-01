import {createHash} from 'node:crypto';
import {cpSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync} from 'node:fs';
import {basename, extname, join, relative} from 'node:path';
import {crc32, deflateSync} from 'node:zlib';
import {fixShader} from './fix-shaders.mjs';
import {dropNodeEditor, foldGraph} from './fold-graph.mjs';
import {loadFontsLater, splitLanguages} from './languages.mjs';
import {md4} from './md4.mjs';
import {files, guid, read, shrink, write} from './shrink.mjs';

const [ripped, shaders, programs, sounds, packages, overlay, project] = process.argv.slice(2);
const BUNDLE = 500, MAIN = 11400000, MAX_ATLAS = 2048;
const assets = join(project, 'Assets'), plugins = join(assets, 'Plugins');
const REPLACED = ['com.rlabrecque.steamworks.net', 'FMODUnity', 'FMODUnityResonance', 'Rewired_Windows'];
const PACKAGES = {'UnityEngine.UI': 'com.unity.ugui', 'Unity.TextMeshPro': 'com.unity.textmeshpro'};
const STAND_INS = {1744800889: 'StudioEventEmitter', 992374529: 'StudioListener'};

const md5 = text => createHash('md5').update(text).digest('hex');

function bundleObjects() {
    const folder = join(ripped, 'Assets', 'MonoBehaviour'), objects = new Map(), moved = new Map(), sceneOwned = new Set();
    const remade = files(join(ripped, 'Assets', 'Plugins'), '.cs').filter(path => basename(path).startsWith('LocalizeTarget_')).map(path => guid(`${path}.meta`));
    for (const name of readdirSync(folder)) {
        if (!name.endsWith('.asset')) continue;
        const text = read(join(folder, name)), at = text.indexOf('--- !u!');
        const id = guid(join(folder, `${name}.meta`));
        if (remade.includes(text.match(/m_Script: \{fileID: -?\d+, guid: (\w+)/)?.[1])) sceneOwned.add(id);
        else if (text.indexOf('--- !u!', at + 1) < 0 && !text.includes('m_AtlasPopulationMode:')) objects.set(id, text.slice(at));
    }
    const folded = foldGraph(ripped, overlay, objects), order = [];
    for (const first of objects.keys()) {
        for (const stack = [first]; stack.length;) {
            const id = stack.pop();
            if (moved.has(id)) continue;
            moved.set(id, order.push(id));
            for (const [, next] of objects.get(id).matchAll(/guid: (\w{32}), type: 2/g)) if (objects.has(next) && !moved.has(next)) stack.push(next);
        }
    }
    order.forEach((id, i) => moved.set(id, {file: md5(`objects ${Math.floor(i / BUNDLE)}`), id: MAIN + 2 + 2 * (i % BUNDLE)}));
    return {folder, objects, moved, order, sceneOwned, folded};
}

function packageScripts() {
    const scripts = {};
    for (const [library, name] of Object.entries(PACKAGES)) {
        const id = guid(join(plugins, `${library}.dll.meta`)), found = scripts[id] = {};
        for (const source of files(join(packages, name), '.cs').filter(source => existsSync(`${source}.meta`))) {
            for (const [, namespace] of readFileSync(source, 'utf8').matchAll(/^\s*namespace\s+([\w.]+)/gm)) {
                found[md4(`s\0\0\0${namespace}${basename(source, '.cs')}`).readInt32LE(0)] = guid(`${source}.meta`);
            }
        }
    }
    return scripts;
}

function writeBundles({objects, moved, order}, point) {
    const folder = join(assets, 'Objects'), script = guid(join(overlay, 'Assets/Plugins/WebPort/ObjectBundle.cs.meta'));
    mkdirSync(folder, {recursive: true});
    for (let start = 0; start < order.length; start += BUNDLE) {
        const name = `objects ${start / BUNDLE}`, own = md5(name);
        const parts = order.slice(start, start + BUNDLE).map(id => point(objects.get(id).replace(`&${MAIN}`, `&${moved.get(id).id}`))
            .replaceAll(`, guid: ${own}, type: 2}`, '}'));
        write(join(folder, `${name}.asset`), `%YAML 1.1
%TAG !u! tag:unity3d.com,2011:
--- !u!114 &${MAIN}
MonoBehaviour:
  m_ObjectHideFlags: 0
  m_CorrespondingSourceObject: {fileID: 0}
  m_PrefabInstance: {fileID: 0}
  m_PrefabAsset: {fileID: 0}
  m_GameObject: {fileID: 0}
  m_Enabled: 1
  m_EditorHideFlags: 0
  m_Script: {fileID: 11500000, guid: ${script}, type: 3}
  m_Name: ${name}
  m_EditorClassIdentifier: 
${parts.map(part => part.endsWith('\n') ? part : `${part}\n`).join('')}`);
        write(join(folder, `${name}.asset.meta`), `fileFormatVersion: 2
guid: ${own}
NativeFormatImporter:
  externalObjects: {}
  mainObjectFileID: ${MAIN}
  userData: 
  assetBundleName: 
  assetBundleVariant: 
`);
    }
    console.log(`${order.length} objects in ${Math.ceil(order.length / BUNDLE)} files`);
}

function targetSize(name, longest, type) {
    if (/SDF.*Atlas/.test(name)) return Math.min(longest, MAX_ATLAS);
    if (type === '1') return Math.min(longest, 512);
    if (type === '8') return longest >= 1024 ? longest / 2 : longest;
    return Math.min(longest, 1024);
}

function separateTwins() {
    const taken = new Set();
    for (const name of readdirSync(assets, {recursive: true}).filter(name => !name.endsWith('.meta')).sort()) {
        const ending = extname(name), stem = name.slice(0, name.length - ending.length);
        let free = name;
        for (let i = 2; taken.has(free.toLowerCase()); i++) free = `${stem} ${i}${ending}`;
        taken.add(free.toLowerCase());
        if (free === name) continue;
        renameSync(join(assets, name), join(assets, free));
        renameSync(join(assets, `${name}.meta`), join(assets, `${free}.meta`));
    }
}

function blankPicture(width, height) {
    const chunk = (type, data) => {
        const out = Buffer.alloc(data.length + 12);
        out.writeUInt32BE(data.length);
        out.write(type, 4);
        data.copy(out, 8);
        out.writeUInt32BE(crc32(out.subarray(4, data.length + 8)), data.length + 8);
        return out;
    };
    const header = Buffer.from([0, 0, 0, 0, 0, 0, 0, 0, 8, 6, 0, 0, 0]);
    header.writeUInt32BE(width);
    header.writeUInt32BE(height, 4);
    return Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), chunk('IHDR', header),
        chunk('IDAT', deflateSync(Buffer.alloc(height * (4 * width + 1)))), chunk('IEND', Buffer.alloc(0))]);
}

function repairFonts() {
    const atlases = new Map(files(join(assets, 'Texture2D'), '.png').filter(png => /SDF.*Atlas/.test(png)).map(png => [guid(`${png}.meta`), png]));
    const growing = [...atlases.values()].map(png => read(`${png}.meta`)).find(meta => meta.includes('isReadable: 1'));
    const still = new Map(atlases);
    for (const path of files(assets, '.asset')) {
        const text = read(path);
        if (!text.includes('m_AtlasPopulationMode: 1')) continue;
        const changed = text.split(/^(?=--- )/m).map(font => {
            if (!font.includes('m_AtlasPopulationMode: 1')) return font;
            const field = name => Number(font.match(new RegExp(`^  ${name}: (\\d+)`, 'm'))[1]), size = [field('m_AtlasWidth'), field('m_AtlasHeight')];
            const [, atlas] = font.match(/m_AtlasTextures:\n  - \{fileID: 2800000, guid: (\w+)/);
            if (!atlases.has(atlas)) {
                const png = join(assets, 'Texture2D', `${font.match(/m_Name: (.*)/)[1]} Atlas.png`);
                writeFileSync(png, blankPicture(...size));
                write(`${png}.meta`, growing.replace(/^guid: \w+/m, `guid: ${atlas}`));
            }
            if (Math.max(...size) > MAX_ATLAS) return font.replace('m_AtlasPopulationMode: 1', 'm_AtlasPopulationMode: 0').replace(/^(  m_SourceFontFile:) .*/m, '$1 {fileID: 0}');
            for (const [, used] of font.match(/^  m_AtlasTextures:\n(?:  - .*\n)+/m)[0].matchAll(/guid: (\w+)/g)) still.delete(used);
            return font;
        }).join('');
        if (changed !== text) write(path, changed);
    }
    for (const png of still.values()) write(`${png}.meta`, read(`${png}.meta`).replace('isReadable: 1', 'isReadable: 0'));
}

function compressTextures() {
    for (const png of files(assets, '.png')) {
        const meta = `${png}.meta`, text = read(meta), glyphs = basename(png).includes('SDF');
        write(meta, (glyphs ? text.replaceAll('textureFormat: -1', 'textureFormat: 1').replaceAll('textureCompression: 1', 'textureCompression: 0')
            : text.replaceAll('textureCompression: 2', 'textureCompression: 1').replaceAll('crunchedCompression: 0', 'crunchedCompression: 1'))
            .replace(/enableMipMap: 1/, `enableMipMap: ${Number(!text.includes('textureType: 8'))}`));
    }
}

function edit(settings, change) {
    const path = join(project, 'ProjectSettings', `${settings}.asset`), text = read(path), changed = change(text);
    if (changed === text) throw Error(`${settings} has changed`);
    write(path, changed);
}

function restoreSprites() {
    const originals = JSON.parse(readFileSync(join(programs, 'sprites.json'), 'utf8'));
    const vector = value => `{${Object.entries(value).map(([key, part]) => `${key}: ${part}`).join(', ')}}`;
    for (const path of files(join(assets, 'Sprite'), '.asset')) {
        const text = read(path), original = originals[text.match(/m_RenderDataKey:\n {4}(.*)/)[1]];
        if (!original) throw Error(`${basename(path)} is not in the game`);
        const {width, height, ...vectors} = original;
        const [x, y] = text.match(/^    textureRect:\n.*\n {6}x: (.*)\n {6}y: (.*)/m).slice(1).map(Number);
        const rect = {x: x - vectors.textureRectOffset.x, y: y - vectors.textureRectOffset.y, width, height};
        let changed = text.replace(/^(  m_Rect:\n.*\n)(?: {4}.*\n)+/m, (all, start) => start + Object.entries(rect).map(([key, value]) => `    ${key}: ${value}\n`).join(''));
        for (const [key, value] of Object.entries(vectors)) changed = changed.replace(new RegExp(`^( +${key}): .*`, 'm'), `$1: ${vector(value)}`);
        write(path, changed);
    }
}

function restoreShaders() {
    const variants = [];
    for (const placeholder of files(assets, '.shader')) {
        const real = join(shaders, 'Assets', relative(assets, placeholder)), builtIn = /^(Hidden_Internal|Hidden_FrameDebugger|GUI_)/.test(basename(placeholder));
        const [name, text, keep] = builtIn ? [] : fixShader(readFileSync(real, 'utf8'), programs);
        if (!text) {
            rmSync(placeholder);
            rmSync(`${placeholder}.meta`);
            continue;
        }
        writeFileSync(placeholder, text);
        for (const [pass, {keywords, sets}] of Object.entries(keep)) variants.push(`${name}\t${pass}\t${keywords.join(' ')}\t${sets.join('|')}\n`);
    }
    writeFileSync(join(project, 'shipped-variants.txt'), variants.join(''));
}

const bundles = bundleObjects();
for (const old of existsSync(project) ? readdirSync(project).filter(name => name !== 'Library') : []) rmSync(join(project, old), {recursive: true});
const bundled = new Set([...bundles.order, ...bundles.sceneOwned, ...bundles.folded]);
cpSync(ripped, project, {recursive: true, preserveTimestamps: true, filter: from => {
    if (!from.startsWith(bundles.folder) || !/\.asset(\.meta)?$/.test(from)) return !from.endsWith(join('StreamingAssets', 'Build'));
    return !bundled.has(guid(from.endsWith('.meta') ? from : `${from}.meta`));
}});

separateTwins();
const fmod = guid(join(plugins, 'FMODUnity.dll.meta'));
const stand = Object.fromEntries(Object.entries(STAND_INS).map(([id, name]) => [id, guid(join(overlay, `Assets/Plugins/WebPort/${name}.cs.meta`))]));
const official = packageScripts();
const point = text => text.replace(/\{fileID: (-?\d+), guid: (\w{32}), type: ([23])\}/g, (all, id, file, type) => {
    const target = bundles.moved.get(file);
    if (bundles.sceneOwned.has(file)) return '{fileID: 0}';
    if (target) return `{fileID: ${target.id}, guid: ${target.file}, type: 2}`;
    if (official[file]) {
        if (!official[file][id]) throw Error(`no package script for ${file} ${id}`);
        return `{fileID: 11500000, guid: ${official[file][id]}, type: 3}`;
    }
    return file === fmod && stand[id] ? `{fileID: 11500000, guid: ${stand[id]}, type: 3}` : all;
});
const common = readFileSync(join(programs, 'common-sprites.txt'), 'utf8').split('\n')
    .map(name => `  - {fileID: 21300000, guid: ${guid(join(ripped, 'Assets', 'Sprite', `${name}.asset.meta`))}, type: 2}\n`).join('');
for (const path of files(assets, '.unity', '.prefab', '.asset', '.controller', '.anim', '.mat', '.overrideController', '.playable')) {
    const text = read(path);
    if (!text.startsWith('%YAML')) continue;
    const changed = point(text).replace(/^(  _atlasesInBuild:\n)  - .*\n/m, `$1${common}`).replace(/^(    _bookAsset:) .*/m, '$1 {fileID: 0}');
    if (changed !== text) write(path, changed);
}
writeBundles(bundles, point);

for (const name of [...REPLACED, ...Object.keys(PACKAGES)]) for (const ending of ['.dll', '.dll.meta']) rmSync(join(plugins, name + ending));
for (const path of files(join(assets, 'Resources'), '.asset').filter(path => /fmodstudiosettings/i.test(path))) {
    rmSync(path);
    rmSync(`${path}.meta`);
}
dropNodeEditor(project);
for (const ending of ['', '.meta']) {
    rmSync(join(assets, 'StreamingAssets', `google-services-desktop.json${ending}`), {force: true});
    rmSync(join(assets, 'Resources', `Book.txt${ending}`));
}
edit('UnityConnectSettings', text => text.replace(/\b(m_Enabled|m_InitializeOnStartup): 1/g, '$1: 0').replace(/(m_\w*Url): .*/g, '$1: '));
edit('AudioManager', text => text.replace('m_DisableAudio: 1', 'm_DisableAudio: 0'));
edit('ProjectSettings', text => text.replace(/^(  submitAnalytics): 1/m, '$1: 0').replace(/^(  cloudProjectId): .*/m, '$1: '));
for (const meta of files(join(assets, 'AudioClip'), '.meta')) write(meta, read(meta).replace('preloadAudioData: 1', 'preloadAudioData: 0'));
repairFonts();
compressTextures();
restoreSprites();
shrink(assets, targetSize);
restoreShaders();
for (const name of Object.values(PACKAGES)) {
    cpSync(join(packages, name), join(project, 'Packages', name), {recursive: true, dereference: true, filter: from => !/\/(Tests|Documentation~)(\.meta)?$/.test(from)});
}
loadFontsLater(assets, project, splitLanguages(assets));
cpSync(overlay, project, {recursive: true});
cpSync(sounds, join(assets, 'Resources', 'Sounds'), {recursive: true});
