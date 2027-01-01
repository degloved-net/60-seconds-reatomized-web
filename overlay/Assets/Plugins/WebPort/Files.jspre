Module['preRun'] = Module['preRun'] || [];
Module['preRun'].push(function () {
	var AHEAD = 1 << 18, recent = [];

	function ahead(file, position, end) {
		var i = recent.findIndex(function (part) { return part.file === file && part.start <= position && end <= part.start + part.bytes.length; });
		var part = i < 0 ? { file: file, start: position, bytes: recent.length === 8 ? recent.pop().bytes : new Uint8Array(AHEAD) } : recent.splice(i, 1)[0];
		if (i < 0) gameFiles.read(file, position, Math.min(position + AHEAD, file.size), part.bytes, 0);
		recent.unshift(part);
		return part;
	}

	function mount(path, file) {
		FS.mkdirTree(path.slice(0, path.lastIndexOf('/')));
		FS.writeFile(path, new Uint8Array(0));
		var node = FS.lookupPath(path).node, size = file.size;
		node.usedBytes = size;
		Object.defineProperty(node, 'contents', { get: function () { return gameFiles.read(file, 0, size, new Uint8Array(size), 0); }, set: function () { } });
		node.stream_ops = Object.assign({}, node.stream_ops, {
			read: function (stream, buffer, offset, length, position) {
				length = Math.min(length, size - position);
				if (length <= 0) return 0;
				if (length >= AHEAD) {
					gameFiles.read(file, position, position + length, buffer, offset);
				} else {
					var part = ahead(file, position, position + length);
					buffer.set(part.bytes.subarray(position - part.start, position - part.start + length), offset);
				}
				return length;
			}
		});
	}

	addRunDependency('files');
	gameFiles.all.then(function (files) {
		files.forEach(function (file) { mount(file[0], file[1]); });
		removeRunDependency('files');
	});
});
