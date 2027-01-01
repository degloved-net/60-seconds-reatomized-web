import {readFileSync, readdirSync, writeFileSync} from 'node:fs';
import {basename, extname, join} from 'node:path';

export const read = path => readFileSync(path, 'latin1');
export const write = (path, text) => writeFileSync(path, text, 'latin1');
export const guid = meta => read(meta).match(/^guid: (\w+)/m)[1];
export const files = (folder, ...endings) => readdirSync(folder, {recursive: true}).filter(name => endings.includes(extname(name)))
    .sort().map(name => join(folder, name));

function blockSize(longest, shortest, size) {
    if (longest < 128 || size < 128) return size;
    for (let found = size - size % 4; found > size * 0.85; found -= 4) if (shortest * found / longest % 4 < 0.45) return found;
    return size;
}

function shrinkTextures(assets, targetSize) {
    const scales = {};
    for (const png of files(assets, '.png')) {
        const data = readFileSync(png), meta = `${png}.meta`, text = read(meta), limit = Number(text.match(/maxTextureSize: (\d+)/)[1]);
        const [width, height] = [16, 20].map(at => data.readUInt32BE(at)), longest = Math.max(width, height);
        const before = Math.min(longest, limit), wanted = Math.floor(targetSize(basename(png), before, text.match(/textureType: (\d+)/)[1]));
        const after = png.includes('SDF') ? wanted : blockSize(longest, Math.min(width, height), wanted);
        const scaled = (side, size) => Math.round(side * size / longest);
        if (after === before) continue;
        write(meta, text.replaceAll(/maxTextureSize: \d+/g, `maxTextureSize: ${after}`));
        scales[guid(meta)] = [width, height].map(side => scaled(side, after) / scaled(side, before));
    }
    return scales;
}

function shrinkSprites(assets, scales) {
    const number = value => Number(value.toFixed(5));
    for (const path of files(join(assets, 'Sprite'), '.asset')) {
        const text = read(path), scale = scales[text.match(/ texture: \{fileID: \d+, guid: (\w+)/)?.[1]];
        if (!scale) continue;
        const [sx, sy] = scale, factor = {x: sx, y: sy, z: sx, w: sy, width: sx, height: sy};
        const all = part => part.replace(/\b(x|y|z|w|width|height): (-?[\d.]+)/g, (line, key, value) => `${key}: ${number(value * factor[key])}`);
        write(path, text.replace(/^  m_Rect:\n(?: {4}.*\n)+/m, all)
            .replace(/^    textureRect:\n(?: {6}.*\n)+/m, all)
            .replace(/^  (?:m_Offset|m_Border): .*/gm, all)
            .replace(/^    textureRectOffset: .*/m, all)
            .replace(/^    uvTransform: \{x: (\S+), y: (\S+), z: (\S+), w: (\S+)\}/m,
                (line, x, y, z, w) => `    uvTransform: {x: ${number(x * sx)}, y: ${number(y * sx)}, z: ${number(z * sy)}, w: ${number(w * sy)}}`)
            .replace(/^  m_PixelsToUnits: (.*)/m, (line, value) => `  m_PixelsToUnits: ${number(value * sx)}`));
    }
}

function shrinkTextIcons(assets, scales) {
    for (const path of files(assets, '.asset')) {
        const text = read(path), scale = scales[text.match(/^  spriteSheet: \{fileID: \d+, guid: (\w+)/m)?.[1]];
        if (!scale) continue;
        const factor = {X: scale[0], Y: scale[1], Width: scale[0], Height: scale[1]};
        write(path, text.replace(/^    m_GlyphRect:\n(?: {6}.*\n)+/gm, rect => rect.replace(/m_(X|Y|Width|Height): (\d+)/g,
            (line, key, value) => `m_${key}: ${Math.round(value * factor[key])}`)));
    }
}

export function shrink(assets, targetSize) {
    const scales = shrinkTextures(assets, targetSize);
    shrinkSprites(assets, scales);
    shrinkTextIcons(assets, scales);
}
