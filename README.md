## 60 seconds reatomized web port

![](screenshot.png)

you need your own windows copy of [60 seconds! reatomized](https://store.steampowered.com/app/1012880/) and [unity](https://unity.com/releases/editor/archive) 2021.3.45f2 with webgl build support

`recover.sh` takes your game folder. it puts the project in `work/project` and converts it for the web. the sounds are played once through the game's own sound library with wine to record them

`build.sh` makes `build/web` and `build/web-lite`, which is the same game without sound, with smaller textures and fewer effects. it also makes both as single html files, `build/60-seconds.html` and `build/60-seconds-lite.html`

```bash
bash scripts/recover.sh "/path/to/60 Seconds! Reatomized"
bash scripts/build.sh
```

if unity isn't in `~/Unity/Hub/Editor`, put `UNITY=/path/to/Unity` before the first command. paths are saved in gitignored `work`

when the game updates, run both again. save your changes as a patch first (see below), `recover.sh` starts over

if the build hangs, run `bash scripts/fix-unity-hang.sh` and build again

needs `curl tar xz unzip node git dpkg-deb wine` and `x86_64-w64-mingw32-gcc`

## changes

make changes in `work/project`, then run

```bash
bash scripts/add-patch.sh some-name
```

to add the patch
