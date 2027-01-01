mergeInto(LibraryManager.library, {
	$sync: { busy: false, again: false, run: function () {
		if (sync.busy) { sync.again = true; return; }
		sync.busy = true;
		FS.syncfs(false, function (err) {
			sync.busy = false;
			if (err) console.error('could not store saves:', err);
			if (sync.again) { sync.again = false; sync.run(); }
		});
	} },

	SyncFiles__deps: ['$sync'],
	SyncFiles: function () { sync.run(); },

	SoundBlocked__deps: ['$WEBAudio'],
	SoundBlocked: function () { return !WEBAudio.audioContext || WEBAudio.audioContext.state !== 'running'; },

	FullScreen: function () { return !!document.fullscreenElement; },
	SetFullScreen: function (on) {
		if (!on === !document.fullscreenElement) return;
		var change = on ? document.documentElement.requestFullscreen() : document.exitFullscreen();
		change.catch(function (err) { console.warn('could not switch full screen:', err.message); });
	},

	Quit: function () { location.reload(); }
});
