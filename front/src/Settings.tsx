import { Component, For, JSX } from 'solid-js';
import {
    ChatFont,
    ChatWidth,
    Density,
    ACCENTS,
    SURFACES,
    Surface,
    ThemePref,
    accent,
    audioOnlyEnabled,
    autoHideControls,
    chatFont,
    chatOverlayEnabled,
    feedbackEnabled,
    pipEnabled,
    rememberVodPosition,
    rememberVolume,
    rewindEnabled,
    setAccent,
    setAudioOnlyEnabled,
    setAutoHideControls,
    setChatOverlayEnabled,
    setFeedbackEnabled,
    setPipEnabled,
    setRememberVodPosition,
    setRememberVolume,
    setRewindEnabled,
    setShortcutsEnabled,
    setSkeletonsEnabled,
    setStartUnmuted,
    setSurface,
    shortcutsEnabled,
    skeletonsEnabled,
    startUnmuted,
    surface,
    resolvedTheme,
    chatWidth,
    density,
    hideOffline,
    resetPreferences,
    setChatFont,
    setChatWidth,
    setDensity,
    setHideOffline,
    setThemePref,
    themePref,
} from './utils/settings';
import { SHORTCUTS } from './utils/playerControls';

function Choice<T extends string>(props: {
    value: T;
    onChange: (v: T) => void;
    options: [T, string][];
}) {
    return (
        <div class="inline-flex p-1 rounded-xl bg-base-300 gap-1">
            <For each={props.options}>
                {([v, label]) => (
                    <button
                        class={`px-3 py-1.5 rounded-lg text-sm transition-colors ${
                            props.value === v
                                ? 'bg-primary text-primary-content'
                                : 'hover:bg-base-200'
                        }`}
                        onClick={() => props.onChange(v)}
                    >
                        {label}
                    </button>
                )}
            </For>
        </div>
    );
}

const Row: Component<{
    title: string;
    hint?: string;
    children: JSX.Element;
}> = (props) => (
    <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-4 border-b border-base-content/10 last:border-0">
        <div>
            <div class="font-medium">{props.title}</div>
            {props.hint && (
                <div class="text-sm text-base-content/60">{props.hint}</div>
            )}
        </div>
        {props.children}
    </div>
);

const Switch: Component<{
    title: string;
    hint?: string;
    value: boolean;
    onChange: (v: boolean) => void;
}> = (props) => (
    <Row title={props.title} hint={props.hint}>
        <input
            type="checkbox"
            class="toggle toggle-primary"
            checked={props.value}
            onChange={(e) => props.onChange(e.currentTarget.checked)}
        />
    </Row>
);

const Settings: Component = () => (
    <>
        <title>Twineo - Settings</title>
        <div class="max-w-3xl mx-auto p-4 lg:p-6">
            <h1 class="text-2xl font-bold">Settings</h1>
            <p class="text-sm text-base-content/60 mt-1">
                Saved in this browser only. Nothing is sent to the server.
            </p>

            <h2 class="mt-6 mb-1 text-sm uppercase tracking-wider text-base-content/50">
                Appearance
            </h2>
            <div class="rounded-2xl bg-base-200 px-5">
                <Row title="Theme" hint="Nord, dark or light.">
                    <Choice<ThemePref>
                        value={themePref()}
                        onChange={setThemePref}
                        options={[
                            ['dark', 'Dark'],
                            ['light', 'Light'],
                            ['system', 'System'],
                        ]}
                    />
                </Row>
                <Row
                    title="Accent color"
                    hint="Buttons, progress bar and highlights."
                >
                    <div class="flex flex-wrap gap-2">
                        <For each={ACCENTS}>
                            {(a) => (
                                <button
                                    class={`w-8 h-8 rounded-full border-2 transition-transform hover:scale-110 ${
                                        accent() === a.id
                                            ? 'border-base-content'
                                            : 'border-transparent'
                                    } ${a.hex ? '' : 'bg-primary'}`}
                                    style={a.hex ? { background: a.hex } : {}}
                                    title={a.label}
                                    aria-label={`Accent: ${a.label}`}
                                    aria-pressed={accent() === a.id}
                                    onClick={() => setAccent(a.id)}
                                />
                            )}
                        </For>
                    </div>
                </Row>
                <Row
                    title="Dark background"
                    hint={
                        resolvedTheme() === 'dark'
                            ? 'How dark the dark theme is.'
                            : 'Only used by the dark theme.'
                    }
                >
                    <Choice<Surface>
                        value={surface()}
                        onChange={setSurface}
                        options={SURFACES.map(
                            (x) => [x.id, x.label] as [Surface, string]
                        )}
                    />
                </Row>
                <Switch
                    title="Loading placeholders"
                    hint="Grey placeholder cards while lists load (otherwise a spinner)."
                    value={skeletonsEnabled()}
                    onChange={setSkeletonsEnabled}
                />
                <Row
                    title="Card size"
                    hint="Compact fits more streams on screen."
                >
                    <Choice<Density>
                        value={density()}
                        onChange={setDensity}
                        options={[
                            ['comfortable', 'Comfortable'],
                            ['compact', 'Compact'],
                        ]}
                    />
                </Row>
                <Row
                    title="Hide offline followed channels"
                    hint="Only show live channels in the sidebar."
                >
                    <input
                        type="checkbox"
                        class="toggle toggle-primary"
                        checked={hideOffline()}
                        onChange={(e) =>
                            setHideOffline(e.currentTarget.checked)
                        }
                    />
                </Row>
            </div>

            <h2 class="mt-8 mb-1 text-sm uppercase tracking-wider text-base-content/50">
                Player features
            </h2>
            <div class="rounded-2xl bg-base-200 px-5">
                <Switch
                    title="Keyboard shortcuts"
                    hint="Space, M, F, T, C, arrows and the rest (list below)."
                    value={shortcutsEnabled()}
                    onChange={setShortcutsEnabled}
                />
                <Switch
                    title="Action feedback"
                    hint="Short pop-up in the video: Paused, Volume 80%, +5s."
                    value={feedbackEnabled()}
                    onChange={setFeedbackEnabled}
                />
                <Switch
                    title="Hide controls while playing"
                    hint="The bar fades out after a moment without mouse movement."
                    value={autoHideControls()}
                    onChange={setAutoHideControls}
                />
                <Switch
                    title="Audio-only button"
                    value={audioOnlyEnabled()}
                    onChange={setAudioOnlyEnabled}
                />
                <Switch
                    title="Picture-in-picture button"
                    value={pipEnabled()}
                    onChange={setPipEnabled}
                />
                <Switch
                    title="Back 30 s button on live streams"
                    value={rewindEnabled()}
                    onChange={setRewindEnabled}
                />
                <Switch
                    title="Chat overlay in fullscreen"
                    hint="Show the chat on top of the video when fullscreen."
                    value={chatOverlayEnabled()}
                    onChange={setChatOverlayEnabled}
                />
                <Switch
                    title="Remember volume"
                    value={rememberVolume()}
                    onChange={setRememberVolume}
                />
                <Switch
                    title="Always start with sound"
                    hint="Ignores a saved mute, so a stray M can't silence every stream."
                    value={startUnmuted()}
                    onChange={setStartUnmuted}
                />
                <Switch
                    title="Resume VODs where you left off"
                    value={rememberVodPosition()}
                    onChange={setRememberVodPosition}
                />
            </div>

            <h2 class="mt-8 mb-1 text-sm uppercase tracking-wider text-base-content/50">
                Chat
            </h2>
            <div class="rounded-2xl bg-base-200 px-5">
                <Row title="Text size">
                    <Choice<ChatFont>
                        value={chatFont()}
                        onChange={setChatFont}
                        options={[
                            ['sm', 'Small'],
                            ['md', 'Medium'],
                            ['lg', 'Large'],
                        ]}
                    />
                </Row>
                <Row title="Width" hint="Chat panel next to the player.">
                    <Choice<ChatWidth>
                        value={chatWidth()}
                        onChange={setChatWidth}
                        options={[
                            ['narrow', 'Narrow'],
                            ['normal', 'Normal'],
                            ['wide', 'Wide'],
                        ]}
                    />
                </Row>
            </div>

            <h2 class="mt-8 mb-1 text-sm uppercase tracking-wider text-base-content/50">
                Keyboard shortcuts
            </h2>
            <div class="rounded-2xl bg-base-200 px-5 py-2">
                <For each={SHORTCUTS}>
                    {(s) => (
                        <div class="flex items-center gap-4 py-2 text-sm border-b border-base-content/10 last:border-0">
                            <kbd class="kbd kbd-sm shrink-0 min-w-[6rem] justify-center">
                                {s.keys}
                            </kbd>
                            <span class="flex-1">{s.what}</span>
                            <span class="text-xs text-base-content/50">
                                {s.where}
                            </span>
                        </div>
                    )}
                </For>
            </div>

            <div class="mt-8">
                <button
                    class="btn btn-sm btn-ghost bg-base-200 rounded-xl"
                    onClick={resetPreferences}
                >
                    Reset all settings
                </button>
                <span class="ml-3 text-xs text-base-content/50">
                    Your followed channels are kept.
                </span>
            </div>
        </div>
    </>
);

export default Settings;
