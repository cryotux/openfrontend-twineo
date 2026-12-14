/** @type {import('tailwindcss').Config} */
const shared = {
    'primary-content': '#2e3440',
    'secondary-content': '#2e3440',
    'accent-content': '#2e3440',
    'error-content': '#eceff4',
    info: '#81a1c1',
    success: '#a3be8c',
    warning: '#ebcb8b',
    error: '#bf616a',
    '--rounded-box': '0.9rem',
    '--rounded-btn': '0.65rem',
    '--rounded-badge': '0.65rem',
    '--tab-radius': '0.65rem',
};

module.exports = {
    content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
    plugins: [require('daisyui')],
    daisyui: {
        themes: [
            {
                // Nord "Polar Night" + "Snow Storm" + "Frost"
                'nord-dark': {
                    ...shared,
                    primary: '#88c0d0',
                    secondary: '#81a1c1',
                    accent: '#8fbcbb',
                    neutral: '#434c5e',
                    'neutral-content': '#eceff4',
                    'base-100': '#2e3440',
                    'base-200': '#3b4252',
                    'base-300': '#262b35',
                    'base-content': '#e5e9f0',
                    'color-scheme': 'dark',
                },
                // Nord "Snow Storm" backgrounds with "Frost" accents
                'nord-light': {
                    ...shared,
                    primary: '#5e81ac',
                    'primary-content': '#eceff4',
                    secondary: '#81a1c1',
                    accent: '#5e81ac',
                    'accent-content': '#eceff4',
                    neutral: '#d8dee9',
                    'neutral-content': '#2e3440',
                    'base-100': '#eceff4',
                    'base-200': '#fafbfd',
                    'base-300': '#d8dee9',
                    'base-content': '#2e3440',
                    'color-scheme': 'light',
                },
            },
        ],
        darkTheme: 'nord-dark',
    },
};
