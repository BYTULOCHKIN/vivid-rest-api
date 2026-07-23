import { useEffect, useState } from 'react';
import { API_DEFINITIONS, API_PRODUCTS } from './constants';
import s from './style.module.css';

type ThemeMode = 'light' | 'dark' | 'system';

const THEME_OPTIONS: { id: ThemeMode; label: string }[] = [
    { id: 'light', label: 'Light' },
    { id: 'dark', label: 'Dark' },
    { id: 'system', label: 'System' },
];

const THEME_STORAGE_KEY = 'vivid-docs-theme';
const APP_BASE_PATH = import.meta.env.BASE_URL.replace(/\/$/, '');

const getAppHref = (path: string) => {
    return `${APP_BASE_PATH}${path}`;
};

const isThemeMode = (value: string | null): value is ThemeMode => {
    return value === 'light' || value === 'dark' || value === 'system';
};

const getInitialThemeMode = (): ThemeMode => {
    if (typeof window === 'undefined') {
        return 'system';
    }

    const storedThemeMode = window.localStorage.getItem(THEME_STORAGE_KEY);

    return isThemeMode(storedThemeMode) ? storedThemeMode : 'system';
};

const getResolvedThemeMode = (themeMode: ThemeMode) => {
    if (themeMode !== 'system') {
        return themeMode;
    }

    if (typeof window === 'undefined') {
        return 'light';
    }

    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
};

const applyThemeMode = (themeMode: ThemeMode) => {
    const resolvedThemeMode = getResolvedThemeMode(themeMode);
    const root = document.documentElement;
    const themeColor = resolvedThemeMode === 'dark' ? '#0a0a0a' : '#ffffff';

    root.dataset.theme = resolvedThemeMode;

    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', themeColor);
};

const ApiCatalog: React.FC = () => {
    const [themeMode, setThemeMode] = useState<ThemeMode>(getInitialThemeMode);

    useEffect(() => {
        applyThemeMode(themeMode);
        window.localStorage.setItem(THEME_STORAGE_KEY, themeMode);

        if (themeMode !== 'system') {
            return;
        }

        const media = window.matchMedia('(prefers-color-scheme: dark)');
        const handlePreferenceChange = () => {
            applyThemeMode(themeMode);
        };

        media.addEventListener('change', handlePreferenceChange);

        return () => {
            media.removeEventListener('change', handlePreferenceChange);
        };
    }, [themeMode]);

    return (
        <main className={s.catalogShell}>
            <header className={s.catalogTopbar}>
                <div className={s.brand}>
                    <span className={s.brandMark}>V</span>
                    <div>
                        <strong>Vivid REST API</strong>
                        <span>API catalog</span>
                    </div>
                </div>
                <nav className={s.headerLinks} aria-label="Catalog links">
                    <div className={s.themeSwitch} aria-label="Theme mode">
                        {THEME_OPTIONS.map((option) => {
                            return (
                                <button
                                    key={option.id}
                                    type="button"
                                    aria-pressed={themeMode === option.id}
                                    data-active={themeMode === option.id ? '' : undefined}
                                    onClick={() => {
                                        setThemeMode(option.id);
                                    }}
                                >
                                    {option.label}
                                </button>
                            );
                        })}
                    </div>
                    <a
                        href="https://github.com/Elementals-technical/backend-collections"
                        target="_blank"
                        rel="noreferrer"
                    >
                        Source repo
                    </a>
                </nav>
            </header>

            <section className={s.catalogHero}>
                <span>Reference</span>
                <h1>REST API</h1>
                <p>
                    Select a Vivid API collection to inspect endpoints, prepare request samples, fill parameters, and
                    run browser requests where the target service allows it.
                </p>
            </section>

            <section className={s.catalogSection} aria-labelledby="available-apis">
                <div className={s.catalogSectionHeader}>
                    <h2 id="available-apis">Available APIs</h2>
                    <span>{API_DEFINITIONS.length} collections</span>
                </div>

                <div className={s.catalogGroups}>
                    {API_PRODUCTS.map((product) => {
                        const apiDefinitions = API_DEFINITIONS.filter((api) => {
                            return api.productId === product.id;
                        });

                        return (
                            <section key={product.id} className={s.catalogGroup}>
                                <div className={s.catalogGroupHeader}>
                                    <div>
                                        <h3>{product.title}</h3>
                                        <p>{product.description}</p>
                                    </div>
                                    <span>{apiDefinitions.length}</span>
                                </div>

                                <div className={s.catalogApiList}>
                                    {apiDefinitions.map((api) => {
                                        return (
                                            <a
                                                key={api.id}
                                                className={s.catalogApiCard}
                                                href={getAppHref(`/api/${api.id}`)}
                                            >
                                                <span>{api.branch}</span>
                                                <strong>{api.title}</strong>
                                                <p>{api.description}</p>
                                                <code>{api.fileName}</code>
                                            </a>
                                        );
                                    })}
                                </div>
                            </section>
                        );
                    })}
                </div>
            </section>
        </main>
    );
};

export default ApiCatalog;
