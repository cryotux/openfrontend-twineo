import { Component, createSignal } from 'solid-js';
import { FiHeart } from 'solid-icons/fi';

const favBtn: Component<{ username: string }> = ({ username }) => {
    const [favChs, setFavChs] = createSignal<string[]>([]);

    function getFavs(): string[] {
        const items = localStorage.getItem('favorites');
        if (items == null) return [];
        return JSON.parse(items);
    }

    function addOrRemoveFav(ch: string) {
        let chList = getFavs();

        if (chList.includes(ch)) {
            const chIndex = chList.indexOf(ch);
            if (chIndex !== -1) {
                chList.splice(chIndex, 1);
            }
        } else {
            chList.push(ch);
        }

        localStorage.setItem('favorites', JSON.stringify(chList));
        window.dispatchEvent(new Event('favorites-changed'));

        setFavChs(getFavs());
    }

    setFavChs(getFavs());
    return (
        <>
            <button
                class={`btn btn-circle btn-sm ${
                    favChs().includes(username.toLowerCase())
                        ? 'btn-primary'
                        : 'btn-ghost bg-base-300'
                }`}
                title="Favorite"
                onclick={() => addOrRemoveFav(username.toLowerCase())}
            >
                {favChs().includes(username.toLowerCase()) ? (
                    <FiHeart style={{ fill: 'currentColor' }} />
                ) : (
                    <FiHeart />
                )}
            </button>
        </>
    );
};

export default favBtn;
