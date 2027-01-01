import {readFileSync, readdirSync} from 'node:fs';
import {join} from 'node:path';

const LAYOUTS = {
    Pointer: 'int m_FileID, long m_PathID',
    Vector2: 'float x, float y',
    Vector4: 'float x, float y, float z, float w',
    Rect: 'float x, float y, float width, float height',
    SecondaryTexture: 'Pointer texture, string name',
    SubMesh: 'uint firstByte, uint indexCount, int topology, uint baseVertex, uint firstVertex, uint vertexCount, Vector4 bounds, Vector2 boundsEnd',
    VertexData: 'uint m_VertexCount, uint[] m_Channels, byte[] m_Data',
    Matrix: 'Vector4 a, Vector4 b, Vector4 c, Vector4 d',
    Sprite: 'string m_Name, Rect m_Rect, Vector2 m_Offset, Vector4 m_Border, float m_PixelsToUnits, Vector2 m_Pivot, uint m_Extrude, '
        + 'bool! m_IsPolygon, Hash128 guid, long id, string[] m_AtlasTags, Pointer m_SpriteAtlas, Pointer texture, Pointer alphaTexture, '
        + 'SecondaryTexture[] secondaryTextures, SubMesh[] m_SubMeshes, byte[] m_IndexBuffer, VertexData m_VertexData, Matrix[] m_Bindpose, '
        + 'Rect textureRect, Vector2 textureRectOffset',
    SpriteAtlas: 'string m_Name, Pointer[] m_PackedSprites, string[] m_PackedSpriteNamesToIndex',
    TextureProperty: 'string m_DefaultName, int m_TexDim',
    Property: 'string m_Name, string m_Description, string[] m_Attributes, int m_Type, uint m_Flags, float m_DefValue[0], '
        + 'float m_DefValue[1], float m_DefValue[2], float m_DefValue[3], TextureProperty m_DefTexture',
    Properties: 'Property[] m_Props',
    Hash128: 'ulong low, ulong high',
    PairStringInt: 'string first, int second',
    ShaderFloatValue: 'float val, string name',
    ShaderRTBlendState: 'ShaderFloatValue srcBlend, ShaderFloatValue destBlend, ShaderFloatValue srcBlendAlpha, '
        + 'ShaderFloatValue destBlendAlpha, ShaderFloatValue blendOp, ShaderFloatValue blendOpAlpha, '
        + 'ShaderFloatValue colMask',
    StencilOp: 'ShaderFloatValue pass, ShaderFloatValue fail, ShaderFloatValue zFail, ShaderFloatValue comp',
    ShaderVectorValue: 'ShaderFloatValue x, ShaderFloatValue y, ShaderFloatValue z, ShaderFloatValue w, string name',
    PairStringString: 'string first, string second',
    TagMap: 'PairStringString[] tags',
    ShaderState: 'string m_Name, ShaderRTBlendState rtBlend0, ShaderRTBlendState rtBlend1, ShaderRTBlendState rtBlend2, '
        + 'ShaderRTBlendState rtBlend3, ShaderRTBlendState rtBlend4, ShaderRTBlendState rtBlend5, ShaderRTBlendState rtBlend6, '
        + 'ShaderRTBlendState rtBlend7, bool! rtSeparateBlend, ShaderFloatValue zClip, ShaderFloatValue zTest, '
        + 'ShaderFloatValue zWrite, ShaderFloatValue culling, ShaderFloatValue conservative, ShaderFloatValue offsetFactor, '
        + 'ShaderFloatValue offsetUnits, ShaderFloatValue alphaToMask, StencilOp stencilOp, StencilOp stencilOpFront, '
        + 'StencilOp stencilOpBack, ShaderFloatValue stencilReadMask, ShaderFloatValue stencilWriteMask, '
        + 'ShaderFloatValue stencilRef, ShaderFloatValue fogStart, ShaderFloatValue fogEnd, ShaderFloatValue fogDensity, '
        + 'ShaderVectorValue fogColor, int fogMode, int gpuProgramID, TagMap m_Tags, int m_LOD, bool! lighting',
    ShaderBindChannel: 'sbyte source, sbyte target',
    ParserBindChannels: 'ShaderBindChannel[] m_Channels, int m_SourceMap',
    VectorParameter: 'int m_NameIndex, int m_Index, int m_ArraySize, sbyte m_Type, sbyte! m_Dim',
    MatrixParameter: 'int m_NameIndex, int m_Index, int m_ArraySize, sbyte m_Type, sbyte! m_RowCount',
    TextureParameter: 'int m_NameIndex, int m_Index, int m_SamplerIndex, bool m_MultiSampled, sbyte! m_Dim',
    BufferBinding: 'int m_NameIndex, int m_Index, int m_ArraySize',
    StructParameter: 'int m_NameIndex, int m_Index, int m_ArraySize, int m_StructSize, VectorParameter[] m_VectorMembers, '
        + 'MatrixParameter[] m_MatrixMembers',
    ConstantBuffer: 'int m_NameIndex, MatrixParameter[] m_MatrixParams, VectorParameter[] m_VectorParams, '
        + 'StructParameter[] m_StructParams, int m_Size, bool! m_IsPartialCB',
    UAVParameter: 'int m_NameIndex, int m_Index, int m_OriginalIndex',
    SamplerParameter: 'uint sampler, int bindPoint',
    ProgramParameters: 'VectorParameter[] m_VectorParams, MatrixParameter[] m_MatrixParams, TextureParameter[] m_TextureParams, '
        + 'BufferBinding[] m_BufferParams, ConstantBuffer[] m_ConstantBuffers, BufferBinding[] m_ConstantBufferBindings, '
        + 'UAVParameter[] m_UAVParams, SamplerParameter[] m_Samplers',
    SubProgram: 'uint m_BlobIndex, ParserBindChannels m_Channels, ushort[] m_GlobalKeywordIndices, ushort[] m_LocalKeywordIndices, '
        + 'sbyte m_ShaderHardwareTier, sbyte! m_GpuProgramType, ProgramParameters m_Parameters, int m_ShaderRequirements',
    Program: 'SubProgram[] m_SubPrograms, ProgramParameters m_CommonParameters',
    Pass: 'Hash128[] m_EditorDataHash, byte[] m_Platforms, ushort[] m_LocalKeywordMask, ushort[] m_GlobalKeywordMask, '
        + 'PairStringInt[] m_NameIndices, int m_Type, ShaderState m_State, uint m_ProgramMask, Program progVertex, '
        + 'Program progFragment, Program progGeometry, Program progHull, Program progDomain, Program progRayTracing, '
        + 'bool m_HasInstancingVariant, bool! m_HasProceduralInstancingVariant, string m_UseName, string m_Name, '
        + 'string m_TextureName, TagMap m_Tags',
    SubShader: 'Pass[] m_Passes, TagMap m_Tags, int m_LOD',
    ShaderDependency: 'string from, string to',
    ParsedShader: 'Properties m_PropInfo, SubShader[] m_SubShaders, string m_Name, string m_CustomEditorName, string m_FallbackName, '
        + 'ShaderDependency[] m_Dependencies, bool! m_DisableNoSubshadersMessage',
    Shader: 'string m_Name, ParsedShader m_ParsedForm, uint[] platforms, uint[][] offsets, uint[][] compressedLengths, '
        + 'uint[][] decompressedLengths, byte[] compressedBlob',
};
const CLASSES = {Shader: 48, Sprite: 213, SpriteAtlas: 687078895};
const PRIMITIVES = {
    int: ['readInt32LE', 4], uint: ['readUInt32LE', 4], ushort: ['readUInt16LE', 2], float: ['readFloatLE', 4],
    sbyte: ['readInt8', 1], byte: ['readUInt8', 1], long: ['readBigInt64LE', 8], ulong: ['readBigUInt64LE', 8],
};

export class Reader {
    constructor(data, at = 0) {
        Object.assign(this, {data, at, start: at});
    }

    align() {
        this.at += -(this.at - this.start) & 3;
    }

    bytes() {
        const size = this.read('int'), found = this.data.subarray(this.at, this.at + size);
        this.at += size;
        this.align();
        return found;
    }

    read(type) {
        if (type.endsWith('!')) {
            const value = this.read(type.slice(0, -1));
            this.align();
            return value;
        }
        if (type === 'byte[]') return this.bytes();
        if (type === 'string') return this.bytes().toString();
        if (type === 'bool') return !!this.read('byte');
        if (type.endsWith('[]')) {
            const found = [];
            for (let left = this.read('int'); left > 0; left--) found.push(this.read(type.slice(0, -2)));
            this.align();
            return found;
        }
        if (type in PRIMITIVES) {
            const [method, size] = PRIMITIVES[type], value = this.data[method](this.at);
            this.at += size;
            return value;
        }
        return Object.fromEntries(LAYOUTS[type].split(', ').map(field => {
            const space = field.indexOf(' ');
            return [field.slice(space + 1), this.read(field.slice(0, space))];
        }));
    }
}

function objectsIn(data, name) {
    const version = data.readUInt32BE(8);
    if (version < 22) throw Error(`serialized file version ${version}`);
    const base = Number(data.readBigInt64BE(32)), r = new Reader(data, data.indexOf(0, 48) + 1), types = [], found = [];
    r.start = 0;
    r.read('int');
    if (r.read('bool')) throw Error('type trees');
    for (let left = r.read('int'); left > 0; left--) {
        const type = r.read('int');
        r.at += 3 + (type === 114 ? 32 : 16);
        types.push(type);
    }
    for (let left = r.read('int'); left > 0; left--) {
        r.align();
        r.read('long');
        const at = base + Number(r.read('long'));
        r.read('uint');
        if (types[r.read('int')] === CLASSES[name]) found.push(new Reader(data, at).read(name));
    }
    return found;
}

export function* gameObjects(folder, type) {
    const names = readdirSync(folder).filter(name => name.endsWith('.assets') || /^level\d+$/.test(name)).sort();
    for (const name of names) yield* objectsIn(readFileSync(join(folder, name)), type);
}

export function lz4(data, size) {
    const out = Buffer.alloc(size);
    let at = 0, to = 0;
    const length = short => {
        let total = short;
        if (short === 15) {
            for (let byte = 255; byte === 255; total += byte) byte = data[at++];
        }
        return total;
    };
    while (at < data.length) {
        const token = data[at++], literals = length(token >> 4);
        data.copy(out, to, at, at + literals);
        at += literals;
        to += literals;
        if (at >= data.length) break;
        const from = to - data.readUInt16LE(at);
        at += 2;
        const copied = length(token & 15) + 4;
        for (let i = 0; i < copied; i++) out[to + i] = out[from + i];
        to += copied;
    }
    if (to !== size) throw Error(`${to} bytes of ${size}`);
    return out;
}
