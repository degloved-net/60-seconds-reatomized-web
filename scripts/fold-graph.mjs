import {createHash} from 'node:crypto';
import {readdirSync, rmSync} from 'node:fs';
import {join} from 'node:path';
import {guid, read, write} from './shrink.mjs';

const FRAMEWORK = 'Assets/Plugins/Assembly-CSharp-firstpass/NodeEditorFramework', MAIN = 11400000;
const KEPT = ['IConnectionTypeDeclaration', 'NodeAttribute', 'NodeCanvas', 'NodeCanvasTypeAttribute', 'NodeSide'];
const KNOBS = ['NodeInput', 'NodeMultiInput', 'NodeOutput'];

const field = (text, name) => text.match(new RegExp(`^  ${name}: (.*)`, 'm'))?.[1] ?? '';
const list = (text, name) => text.match(new RegExp(`^  ${name}:((?:\\n  - .*)*)`, 'm'))?.[1].split('\n').slice(1) ?? [];
const target = reference => reference.match(/guid: (\w+)/)?.[1];
const strings = (name, values) => `  ${name}:${values.length ? values.map(value => `\n  - ${value}`).join('') : ' []'}\n`;
const bytes = values => Buffer.from(values).toString('hex');

export function foldGraph(ripped, overlay, objects) {
    const script = name => guid(join(ripped, FRAMEWORK, `${name}.cs.meta`)), types = new Map(KNOBS.map(name => [script(name), name]));
    const state = script('NodeEditorState'), namesScript = guid(join(overlay, 'Assets/Plugins/WebPort/KnobNames.cs.meta'));
    const knobs = new Map(), nodes = [], places = new Map(), shapes = new Map(), states = [];
    for (const [id, text] of objects) {
        const type = text.match(/m_Script: \{fileID: -?\d+, guid: (\w+)/)?.[1];
        if (types.has(type)) knobs.set(id, {type: types.get(type), text});
        else if (type === state) states.push(id);
        else if (/^  nodeKnobs:/m.test(text)) {
            const inputs = list(text, 'Inputs').map(target), outputs = list(text, 'Outputs').map(target);
            nodes.push({id, text, inputs, outputs});
            [inputs, outputs].forEach(side => side.forEach((knob, i) => places.set(knob, i)));
        }
    }
    const reference = id => id ? `{fileID: ${MAIN}, guid: ${id}, type: 2}` : '{fileID: 0}';
    for (const {id, text, inputs, outputs} of nodes) {
        const own = [...inputs, ...outputs].map(knob => knobs.get(knob)), linked = [], links = [];
        for (const knob of own) {
            const other = target(knob.type === 'NodeInput' ? field(knob.text, 'connection') : list(knob.text, 'connections')[0] ?? '');
            const at = knob.type === 'NodeInput' && other ? places.get(other) : 0;
            if (!(at < 128)) throw Error(`a connection of ${field(text, 'm_Name')} leads nowhere`);
            linked.push(reference(other && target(field(knobs.get(other).text, 'body'))));
            links.push(at << 1 | Number(field(knob.text, 'isConnected')));
        }
        const shape = `  inputs: ${inputs.length}\n${strings('names', own.map(knob => field(knob.text, 'm_Name')))}`
            + `${strings('types', own.map(knob => field(knob.text, 'typeID')))}  multi: ${bytes(own.map(knob => knob.type === 'NodeMultiInput'))}\n`;
        if (!shapes.has(shape)) shapes.set(shape, createHash('md5').update(`knobs ${shape}`).digest('hex'));
        objects.set(id, text.replace(/^  (?:rect|nodeKnobs|Inputs|Outputs|NodeVersion|_recreationLog):.*\n(?:  (?:- | ).*\n)*/gm, '')
            .replace(/^(  m_EditorClassIdentifier:.*\n)/m, `$1  _knobNames: ${reference(shapes.get(shape))}\n${strings('_linked', linked)}  _links: ${bytes(links)}\n`));
    }
    for (const id of [...knobs.keys(), ...states]) objects.delete(id);
    for (const [id, text] of objects) if (/^  editorStates:/m.test(text)) objects.set(id, text.replace(/^  editorStates:.*\n(?:  - .*\n)*/m, ''));
    for (const [shape, id] of shapes) {
        objects.set(id, `--- !u!114 &${MAIN}
MonoBehaviour:
  m_ObjectHideFlags: 0
  m_CorrespondingSourceObject: {fileID: 0}
  m_PrefabInstance: {fileID: 0}
  m_PrefabAsset: {fileID: 0}
  m_GameObject: {fileID: 0}
  m_Enabled: 1
  m_EditorHideFlags: 0
  m_Script: {fileID: 11500000, guid: ${namesScript}, type: 3}
  m_Name: knobs
  m_EditorClassIdentifier: 
${shape}`);
    }
    const gone = new Set([...knobs.keys(), ...states]);
    for (const text of objects.values()) for (const [, id] of text.matchAll(/guid: (\w{32}), type: 2/g)) if (gone.has(id)) throw Error(`${field(text, 'm_Name')} still uses a folded object`);
    console.log(`${knobs.size} connection points folded into ${nodes.length} story nodes, ${shapes.size} kinds`);
    return gone;
}

export function dropNodeEditor(project) {
    const folder = join(project, FRAMEWORK);
    for (const name of readdirSync(folder)) {
        if (!KEPT.includes(name.split('.')[0])) rmSync(join(folder, name), {recursive: true});
    }
    const canvas = join(folder, 'NodeCanvas.cs');
    write(canvas, read(canvas).replace(/^\t\tpublic NodeEditorState\[\] editorStates = .*\n\n/m, '').replace(/^(\t+)public void Validate\(\)\n\1\{\n[^]*?\n\1\}\n\n/m, ''));
}
