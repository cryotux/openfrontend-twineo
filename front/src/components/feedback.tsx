import { Component, Show } from 'solid-js';
import {
    FiCheck,
    FiExternalLink,
    FiFastForward,
    FiHeadphones,
    FiMessageSquare,
    FiPause,
    FiPlay,
    FiRadio,
    FiRewind,
    FiSettings,
    FiVideo,
    FiVolume2,
    FiVolumeX,
} from 'solid-icons/fi';
import { FeedbackIcon, feedback } from '../utils/playerControls';

const icons: Record<FeedbackIcon, Component<{ size?: number }>> = {
    play: FiPlay,
    pause: FiPause,
    volume: FiVolume2,
    mute: FiVolumeX,
    back: FiRewind,
    forward: FiFastForward,
    live: FiRadio,
    audio: FiHeadphones,
    video: FiVideo,
    chat: FiMessageSquare,
    theater: FiCheck,
    pip: FiExternalLink,
    quality: FiSettings,
    info: FiCheck,
};

/** brief confirmation in the middle of the player; it plays once per action */
const Feedback: Component = () => (
    // "Paused" is already shown by the big play button in the middle, so a
    // second shape on top of it would just double up
    <Show when={feedback()?.icon !== 'pause' && feedback()} keyed>
        {(f) => {
            const Icon = icons[f.icon];
            return (
                <div class="absolute inset-0 flex items-center justify-center pointer-events-none z-20">
                    <div class="feedback-pop flex items-center gap-3 px-5 py-3 rounded-2xl bg-black/65 text-white backdrop-blur-sm">
                        <Icon size={26} />
                        <span class="text-lg font-medium">{f.msg}</span>
                    </div>
                </div>
            );
        }}
    </Show>
);

export default Feedback;
