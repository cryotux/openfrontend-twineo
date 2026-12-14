import { createSignal } from 'solid-js';

/* Everything here lives in localStorage only: nothing is sent to the server. */

export function read<T>(key: string, fallback: T): T {
    try {
        const raw = localStorage.getItem(key);
        return raw === null ? fallback : (JSON.parse(raw) as T);
    } catch {
        return fallback;
    }
}

export function write(key: string, value: unknown) {
    try {
        localStorage.setItem(key, JSON.stringify(value));
    } catch {
        /* private mode / quota: preferences just won't persist */
    }
}

/** persisted signal of any JSON value */
export function persisted<T>(key: string, initial: T) {
    const [value, setValue] = createSignal<T>(read(key, initial));
    return [
        value,
        (next: T) => {
            setValue(() => next);
            write(key, next);
        },
    ] as const;
}
