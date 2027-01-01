#include <stdio.h>
#include <string.h>
#include <windows.h>

#define MAX_EVENTS 2000
#define BLOCK 1024
#define RATE 48000
#define SPARE 1000

typedef struct { float x, y, z; } Vector;
typedef struct { Vector position, velocity, forward, up; } Attributes;
typedef int (*Function)();

static HMODULE library;
static char paths[MAX_EVENTS][256];
static int takes[MAX_EVENTS], blocks[MAX_EVENTS], lengths[MAX_EVENTS], looped[MAX_EVENTS], streamed[MAX_EVENTS], ambient[MAX_EVENTS];

static Function find(const char *name)
{
	Function found = (Function)GetProcAddress(library, name);
	if (!found) { fprintf(stderr, "%s is missing from fmodstudio.dll\n", name); exit(1); }
	return found;
}

static int call(const char *name, int result)
{
	if (result) { fprintf(stderr, "%s: error %d\n", name, result); exit(1); }
	return result;
}

typedef int (*SetParameter)(void *, const char *, float, int);

#define FMOD(name, ...) call(#name, find("FMOD_" #name)(__VA_ARGS__))

static int clock_of(void *studio)
{
	void *core, *master;
	unsigned long long clock;
	FMOD(Studio_System_GetCoreSystem, studio, &core);
	FMOD(System_GetMasterChannelGroup, core, &master);
	FMOD(ChannelGroup_GetDSPClock, master, &clock, NULL);
	return (int)clock;
}

static void *open_studio(int output, const char *file, int count, char **banks, void **loaded)
{
	void *studio, *core;
	FMOD(Studio_System_Create, &studio, 0x00020111);
	FMOD(Studio_System_GetCoreSystem, studio, &core);
	FMOD(System_SetOutput, core, output);
	FMOD(System_SetSoftwareFormat, core, RATE, 3, 0);
	FMOD(Studio_System_Initialize, studio, 64, 4, 3, (void *)file);
	for (int i = 0; i < count; i++) FMOD(Studio_System_LoadBankFile, studio, banks[i], 0, &loaded[i]);
	return studio;
}

static void print_bus(void *studio, void *instance, void *bank)
{
	void *buses[32], *group, *wanted;
	char path[256];
	int found, size;
	FMOD(Studio_Bank_GetBusList, bank, buses, 32, &found);
	for (int i = 0; i < found; i++) FMOD(Studio_Bus_LockChannelGroup, buses[i]);
	FMOD(Studio_System_FlushCommands, studio);
	for (FMOD(Studio_EventInstance_GetChannelGroup, instance, &group); group; FMOD(ChannelGroup_GetParentGroup, group, &group))
	{
		for (int i = 0; i < found; i++)
		{
			FMOD(Studio_Bus_GetChannelGroup, buses[i], &wanted);
			if (wanted != group) continue;
			FMOD(Studio_Bus_GetPath, buses[i], path, 256, &size);
			printf("\t%s", path);
			return;
		}
	}
}

static void render(const char *path, const char *file, int length, int takes, float ambient, int streamed, int count, char **banks)
{
	void *loaded[16], *studio = open_studio(5, file, count, banks, loaded), *event, *instance;
	Attributes listener = {{0, 0, 0}, {0, 0, 0}, {0, 0, 1}, {0, 1, 0}}, source = listener;
	int started, state, spatial;
	float near_by, far_away;
	FMOD(Studio_System_SetListenerAttributes, studio, 0, &listener, NULL);
	FMOD(Studio_System_GetEvent, studio, path, &event);
	FMOD(Studio_EventDescription_LoadSampleData, event);
	FMOD(Studio_EventDescription_Is3D, event, &spatial);
	FMOD(Studio_EventDescription_GetMinimumDistance, event, &near_by);
	FMOD(Studio_EventDescription_GetMaximumDistance, event, &far_away);
	printf("\t%d\t%g\t%g", spatial, near_by, far_away);
	FMOD(Studio_System_FlushSampleLoading, studio);
	for (int take = 0; take < takes; take++)
	{
		FMOD(Studio_EventDescription_CreateInstance, event, &instance);
		FMOD(Studio_EventInstance_Set3DAttributes, instance, &source);
		if (ambient >= 0) call("Studio_EventInstance_SetParameterByName", ((SetParameter)find("FMOD_Studio_EventInstance_SetParameterByName"))(instance, "Ambient", ambient, 1));
		FMOD(Studio_EventInstance_Start, instance);
		for (int i = 0; i < 2000; i++)
		{
			started = clock_of(studio);
			FMOD(Studio_System_Update, studio);
			FMOD(Studio_EventInstance_GetPlaybackState, instance, &state);
			if (state != 3) break;
			Sleep(1);
		}
		if (!take) print_bus(studio, instance, loaded[0]);
		printf("\t%d", started);
		for (int i = 1; i < length; i++)
		{
			FMOD(Studio_System_Update, studio);
			if (streamed) Sleep(length < 300 ? 20 : 1);
		}
		FMOD(Studio_EventInstance_Stop, instance, 1);
		FMOD(Studio_EventInstance_Release, instance);
	}
	FMOD(Studio_System_Release, studio);
}

int main(int count, char **args)
{
	void *loaded[16], *events[MAX_EVENTS];
	char file[600];
	int total = 0;
	int part = atoi(args[1]), parts = atoi(args[2]);
	library = LoadLibraryA(args[3]);
	if (!library) { fprintf(stderr, "could not load %s\n", args[3]); return 1; }
	void *studio = open_studio(4, NULL, count - 4, args + 4, loaded);
	for (int i = 0; i < count - 4; i++)
	{
		int found = 0, size;
		FMOD(Studio_Bank_GetEventCount, loaded[i], &found);
		FMOD(Studio_Bank_GetEventList, loaded[i], events, MAX_EVENTS, &found);
		for (int k = 0; k < found; k++, total++)
		{
			int length, oneshot, parameters = 0;
			FMOD(Studio_EventDescription_GetPath, events[k], paths[total], 256, &size);
			FMOD(Studio_EventDescription_GetLength, events[k], &length);
			FMOD(Studio_EventDescription_IsOneshot, events[k], &oneshot);
			FMOD(Studio_EventDescription_IsStream, events[k], &streamed[total]);
			FMOD(Studio_EventDescription_GetParameterDescriptionCount, events[k], &parameters);
			ambient[total] = parameters;
			takes[total] = !oneshot || length > 20000 ? 1 : streamed[total] ? 3 : 8;
			blocks[total] = (int)((oneshot ? length + 3000.0 : length * 2.0 + SPARE) / 1000 * RATE / BLOCK) + 1;
			lengths[total] = length;
			looped[total] = !oneshot;
		}
	}
	FMOD(Studio_System_Release, studio);
	for (int i = 0; i < total; i++)
	{
		if (i % parts != part) continue;
		for (int variant = 0; variant < (ambient[i] ? 4 : 1); variant++)
		{
			snprintf(file, sizeof file, "%d-%d.wav", i, variant);
			printf("%s\t%s\t%d\t%d\t%d", paths[i], file, lengths[i], blocks[i] * BLOCK, looped[i]);
			render(paths[i], file, blocks[i], takes[i], ambient[i] ? variant : -1, streamed[i], count - 4, args + 4);
			printf("\n");
		}
	}
	fflush(stdout);
	TerminateProcess(GetCurrentProcess(), 0);
}
