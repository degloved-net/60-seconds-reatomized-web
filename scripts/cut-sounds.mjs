import {mkdirSync, readFileSync, readdirSync, writeFileSync} from 'node:fs';
import {dirname, join} from 'node:path';

const [rendered, output] = process.argv.slice(2);
const RATE = 48000, QUIET = 16;

function samples(file) {
    const data = readFileSync(file), start = data.indexOf('data') + 8;
    return new Int16Array(data.buffer.slice(data.byteOffset + start, data.byteOffset + start + (data.length - start & ~3)));
}

function wave(pcm) {
    const header = Buffer.alloc(44);
    header.write('RIFF');
    header.writeUInt32LE(36 + pcm.byteLength, 4);
    header.write('WAVEfmt ', 8);
    header.writeUInt32LE(16, 16);
    header.writeUInt16LE(1, 20);
    header.writeUInt16LE(2, 22);
    header.writeUInt32LE(RATE, 24);
    header.writeUInt32LE(RATE * 4, 28);
    header.writeUInt16LE(4, 32);
    header.writeUInt16LE(16, 34);
    header.write('data', 36);
    header.writeUInt32LE(pcm.byteLength, 40);
    return Buffer.concat([header, Buffer.from(pcm.buffer, pcm.byteOffset, pcm.byteLength)]);
}

function trimmed(pcm) {
    let end = pcm.length;
    while (end && Math.abs(pcm[end - 1]) < QUIET) end--;
    return pcm.subarray(0, end + 1 & ~1);
}

const loudness = pcm => Math.sqrt(pcm.reduce((sum, value) => sum + value * value, 0) / pcm.length);
const same = (a, b) => Math.abs(a.length - b.length) < RATE / 10 && Math.abs(loudness(a) / loudness(b) - 1) < 0.04;

let count = 0, seconds = 0;
const table = [];
for (const line of readdirSync(rendered).filter(name => name.endsWith('.txt')).map(name => readFileSync(join(rendered, name), 'utf8')).join('').trim().split(/\r?\n/)) {
    const [path, file, length, size, looped, spatial, near, far, bus, ...starts] = line.split('\t'), pcm = samples(join(rendered, file)), takes = [];
    for (const start of starts.map(Number)) {
        const lap = Math.round(length * RATE / 1000) * 2, from = start * 2;
        const take = looped === '1' ? pcm.subarray(from + lap, from + 2 * lap) : trimmed(pcm.subarray(from, from + size * 2));
        if (take.length && !takes.some(old => same(old, take))) takes.push(take);
    }
    const variant = file.split(/[-.]/)[1], event = path.replace('event:/', '') + (path.endsWith('Ambient') ? variant : '');
    if (!takes.length) console.log(`silent: ${path} ${variant}`);
    const name = join(output, event), longest = Math.max(0, ...takes.map(take => take.length / 2 / RATE));
    table.push([event, bus, takes.length, looped, spatial, near, Number(far) || 20, longest.toFixed(2)].join('\t') + '\n');
    mkdirSync(dirname(name), {recursive: true});
    takes.forEach((take, i) => writeFileSync(`${name}~${i}.wav`, wave(take)));
    count += takes.length;
    seconds += takes.reduce((sum, take) => sum + take.length / 2 / RATE, 0);
}
writeFileSync(join(output, 'sounds.txt'), table.sort().join(''));
console.log(`${count} sounds, ${Math.round(seconds)} seconds`);
