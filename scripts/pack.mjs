import {createHash} from 'node:crypto';
import {mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync} from 'node:fs';
import {availableParallelism} from 'node:os';
import {join} from 'node:path';
import {promisify} from 'node:util';
import {brotliCompress, constants} from 'node:zlib';

process.env.UV_THREADPOOL_SIZE = availableParallelism();

const PART = 16 << 20;
const [web, quality = 11] = process.argv.slice(2), out = join(web, 'game');

function unityFiles(data) {
    const files = [];
    for (let at = 20; at < data.readUInt32LE(16);) {
        const [offset, size, length] = [0, 4, 8].map(field => data.readUInt32LE(at + field));
        files.push([`/${data.toString('utf8', at + 12, at + 12 + length)}`, data.subarray(offset, offset + size)]);
        at += 12 + length;
    }
    return files;
}

async function pack(data, squeeze) {
    const params = {
        [constants.BROTLI_PARAM_QUALITY]: Number(quality), [constants.BROTLI_PARAM_LGWIN]: 24, [constants.BROTLI_PARAM_SIZE_HINT]: data.length,
    };
    const name = createHash('sha256').update(data).digest('hex').slice(0, 16), packed = squeeze ? await promisify(brotliCompress)(data, {params}) : data;
    writeFileSync(join(out, name), packed);
    return [name, packed.length, data.length, Number(squeeze)];
}

const build = readdirSync(join(web, 'Build')).map(name => join(web, 'Build', name));
const [data, code, wasm] = ['.data', '.framework.js', '.wasm'].map(ending => build.find(path => path.endsWith(ending)));
const isSound = ([path]) => path.endsWith('.resource'), entries = [];
const files = unityFiles(readFileSync(data));
const contents = [['code', readFileSync(code)], ['wasm', readFileSync(wasm)], ...files.filter(file => !isSound(file))];
let end = 0;

function group(files) {
    for (const [path, content] of files) {
        entries.push([path, end, content.length]);
        end += content.length;
    }
    return Buffer.concat(files.map(([, content]) => content));
}

const slices = data => Array.from({length: Math.ceil(data.length / PART)}, (_, i) => data.subarray(i * PART, (i + 1) * PART));
const packAll = (data, squeeze) => Promise.all(slices(data).map(part => pack(part, squeeze)));

mkdirSync(out);
const parts = [await packAll(group(contents), true), await packAll(group(files.filter(isSound)), false)].flat();
for (const path of [data, code, wasm]) rmSync(path);
const [codeEntry, wasmEntry, ...rest] = entries, script = join(web, 'files.js');
const manifest = JSON.stringify({parts, code: codeEntry, wasm: wasmEntry, files: rest});
writeFileSync(script, readFileSync(script, 'utf8').replace('GAME_FILES', () => manifest));
console.log(`${web}: ${(parts.reduce((sum, part) => sum + part[1], 0) / 1e6).toFixed(1)} MB to download`);
