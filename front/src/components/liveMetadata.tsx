import { Component } from 'solid-js';
import FavBtn from './favCh';
import { FiEye } from 'solid-icons/fi';

const liveMetadata: Component<{
    title: string;
    views: number;
    game: string;
    avatar: string;
    username: string;
}> = ({ title, views, game, avatar, username }) => {
    return (
        <div class="mt-4 flex flex-wrap items-center gap-x-4 gap-y-3">
            <img
                class="w-12 h-12 rounded-full object-cover ring-2 ring-primary"
                src={avatar}
                alt=""
            />
            <div class="flex-1 min-w-0">
                <h1 class="text-lg font-semibold leading-tight break-words">
                    {title}
                </h1>
                <div class="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                    <span class="text-base-content/80">{username}</span>
                    <span class="px-2 py-0.5 rounded-lg bg-primary/15 text-accent text-xs font-medium">
                        {game}
                    </span>
                    <span class="inline-flex items-center gap-1.5 text-base-content/60">
                        <FiEye /> {views}
                    </span>
                </div>
            </div>
            <FavBtn username={username} />
        </div>
    );
};

export default liveMetadata;
