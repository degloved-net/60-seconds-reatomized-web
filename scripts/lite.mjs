import {rmSync} from 'node:fs';
import {join} from 'node:path';
import {files, read, shrink, write} from './shrink.mjs';

const [assets] = process.argv.slice(2);

function change(path, pattern, value) {
    const text = read(path), changed = text.replace(pattern, value);
    if (changed === text) throw Error(`nothing to change in ${path}`);
    write(path, changed);
}

for (const clip of files(join(assets, 'Resources', 'Sounds'), '.m4a', '.ogg', '.wav', '.mp3', '.flac')) {
    rmSync(clip);
    rmSync(`${clip}.meta`, {force: true});
}
shrink(assets, (name, longest) => longest > 256 && !name.includes('SDF') ? longest / 2 : longest);

change(join(assets, '..', 'ProjectSettings', 'QualitySettings.asset'), /^    WebGL: \d+/m, '    WebGL: 0');
const effects = files(join(assets, 'Objects'), '.asset').find(path => read(path).includes('m_Name: PostprocessScavenge\n'));
change(effects, /^(  (?:ambientOcclusion|antialiasing|chromaticAberration):\n    m_Enabled:) 1/gm, '$1 0');
