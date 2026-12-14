import { Component, For } from 'solid-js';
import { FiType } from 'solid-icons/fi';
import {
    ChatFont,
    ChatWidth,
    chatFont,
    chatWidth,
    setChatFont,
    setChatWidth,
} from '../utils/settings';

const seg = (active: boolean) =>
    `flex-1 px-2 py-1 text-xs rounded-lg transition-colors ${
        active
            ? 'bg-primary text-primary-content'
            : 'bg-base-200 hover:bg-neutral'
    }`;

const ChatOptions: Component = () => (
    <div class="dropdown dropdown-end">
        <label
            tabindex="0"
            class="btn btn-ghost btn-xs btn-square"
            title="Chat text size and width"
        >
            <FiType size={15} />
        </label>
        <div
            tabindex="0"
            class="dropdown-content z-20 mt-1 w-56 p-3 rounded-xl bg-base-100 border border-base-content/10 shadow-xl space-y-3"
        >
            <div>
                <div class="text-xs text-base-content/60 mb-1">Text size</div>
                <div class="flex gap-1">
                    <For
                        each={
                            [
                                ['sm', 'Small'],
                                ['md', 'Medium'],
                                ['lg', 'Large'],
                            ] as [ChatFont, string][]
                        }
                    >
                        {([v, label]) => (
                            <button
                                class={seg(chatFont() === v)}
                                onClick={() => setChatFont(v)}
                            >
                                {label}
                            </button>
                        )}
                    </For>
                </div>
            </div>
            <div>
                <div class="text-xs text-base-content/60 mb-1">Width</div>
                <div class="flex gap-1">
                    <For
                        each={
                            [
                                ['narrow', 'Narrow'],
                                ['normal', 'Normal'],
                                ['wide', 'Wide'],
                            ] as [ChatWidth, string][]
                        }
                    >
                        {([v, label]) => (
                            <button
                                class={seg(chatWidth() === v)}
                                onClick={() => setChatWidth(v)}
                            >
                                {label}
                            </button>
                        )}
                    </For>
                </div>
            </div>
        </div>
    </div>
);

export default ChatOptions;
