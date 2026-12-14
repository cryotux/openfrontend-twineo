import { Component, Show } from 'solid-js';
import { FiChevronsLeft, FiChevronsRight } from 'solid-icons/fi';
import { chatHidden, setChatHidden } from '../utils/playerPrefs';

/** collapse arrow, lives in the chat header (like Twitch) */
export const CollapseChat: Component = () => (
    <button
        class="btn btn-ghost btn-xs btn-square"
        onClick={() => setChatHidden(true)}
        title="Collapse chat (C)"
        aria-label="Collapse chat"
    >
        <FiChevronsRight size={16} />
    </button>
);

/** shown at the player's right edge while the chat is collapsed */
export const ExpandChat: Component = () => (
    <Show when={chatHidden()}>
        <button
            class="absolute right-3 top-3 z-10 btn btn-sm btn-square rounded-xl bg-base-200/85 backdrop-blur border-0 hover:bg-base-200"
            onClick={() => setChatHidden(false)}
            title="Expand chat (C)"
            aria-label="Expand chat"
        >
            <FiChevronsLeft size={18} />
        </button>
    </Show>
);
