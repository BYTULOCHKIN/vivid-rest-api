import type { ApiDefinition, ApiEndpoint, ApiField, ApiGroup, HttpMethod } from './types';
import { useEffect, useMemo, useState } from 'react';
import bash from 'react-syntax-highlighter/dist/esm/languages/prism/bash';
import javascript from 'react-syntax-highlighter/dist/esm/languages/prism/javascript';
import json from 'react-syntax-highlighter/dist/esm/languages/prism/json';
import php from 'react-syntax-highlighter/dist/esm/languages/prism/php';
import python from 'react-syntax-highlighter/dist/esm/languages/prism/python';
import ruby from 'react-syntax-highlighter/dist/esm/languages/prism/ruby';
import SyntaxHighlighter from 'react-syntax-highlighter/dist/esm/prism-light';
import { Button } from '@/components/Button/Button';
import { DEFAULT_API_DEFINITION, DEFAULT_VIVID_API_BASE_URL } from './constants';
import { useVividApiCollection } from './hooks/useVividApiCollection';
import s from './style.module.css';

type CodeLanguage = 'shell' | 'node' | 'ruby' | 'php' | 'python';
type HighlightLanguage = CodeLanguage | 'json' | 'text';
type ThemeMode = 'light' | 'dark' | 'system';
type ResponseStatusTone = 'neutral' | 'success' | 'warning' | 'error';

type EndpointRequestValues = {
    pathValues: Record<string, string>;
    queryValues: Record<string, string>;
    queryEnabled: Record<string, boolean>;
    bodyText: string;
};

type RequestContext = EndpointRequestValues & {
    baseUrl: string;
    token: string;
};

type RunResult = {
    status?: number;
    statusText?: string;
    durationMs?: number;
    body: string;
    error?: string;
};

type FieldTableProps = {
    title: string;
    fields: ApiField[];
    emptyLabel: string;
    showDefaultColumn?: boolean;
};

type StatusViewProps = {
    title: string;
    description: string;
};

type HighlightedCodeProps = {
    className: string;
    code: string;
    language: HighlightLanguage;
};

type CopyIconButtonProps = {
    copied: boolean;
    label: string;
    onClick: () => void;
};

type DocsProps = {
    apiDefinition?: ApiDefinition;
};

SyntaxHighlighter.registerLanguage('bash', bash);
SyntaxHighlighter.registerLanguage('javascript', javascript);
SyntaxHighlighter.registerLanguage('json', json);
SyntaxHighlighter.registerLanguage('php', php);
SyntaxHighlighter.registerLanguage('python', python);
SyntaxHighlighter.registerLanguage('ruby', ruby);

const CODE_LANGUAGES: { id: CodeLanguage; label: string }[] = [
    { id: 'shell', label: 'Shell' },
    { id: 'node', label: 'Node' },
    { id: 'ruby', label: 'Ruby' },
    { id: 'php', label: 'PHP' },
    { id: 'python', label: 'Python' },
];

const THEME_OPTIONS: { id: ThemeMode; label: string }[] = [
    { id: 'light', label: 'Light' },
    { id: 'dark', label: 'Dark' },
    { id: 'system', label: 'System' },
];

const THEME_STORAGE_KEY = 'vivid-docs-theme';

const METHOD_DESCRIPTIONS: Record<HttpMethod, string> = {
    DELETE: 'Deletes a resource or relationship.',
    GET: 'Retrieves resource data.',
    PATCH: 'Updates part of an existing resource.',
    POST: 'Creates a resource or runs an action.',
    PUT: 'Replaces or updates a resource.',
};

const HIGHLIGHT_LANGUAGE_MAP: Record<HighlightLanguage, string> = {
    json: 'json',
    node: 'javascript',
    php: 'php',
    python: 'python',
    ruby: 'ruby',
    shell: 'bash',
    text: 'text',
};
const API_CATALOG_HREF = import.meta.env.BASE_URL;

const isThemeMode = (value: string | null): value is ThemeMode => {
    return value === 'light' || value === 'dark' || value === 'system';
};

const HighlightedCode: React.FC<HighlightedCodeProps> = ({ className, code, language }) => {
    return (
        <SyntaxHighlighter
            className={`${className} ${s.syntaxHighlighter}`}
            codeTagProps={{ className: s.syntaxCode }}
            customStyle={{}}
            language={HIGHLIGHT_LANGUAGE_MAP[language]}
            showLineNumbers={false}
            useInlineStyles={false}
            wrapLongLines={false}
        >
            {code}
        </SyntaxHighlighter>
    );
};

const CopyIcon: React.FC<{ copied: boolean }> = ({ copied }) => {
    if (copied) {
        return (
            <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                <path d="M20 6 9 17l-5-5" />
            </svg>
        );
    }

    return (
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <rect x="8" y="8" width="10" height="10" rx="2" />
            <path d="M6 16H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
        </svg>
    );
};

const CopyIconButton: React.FC<CopyIconButtonProps> = ({ copied, label, onClick }) => {
    const buttonLabel = copied ? 'Copied' : label;

    return (
        <Button
            type="button"
            variant="icon"
            size="medium"
            isIcon
            className={s.copyIconButton}
            aria-label={buttonLabel}
            title={buttonLabel}
            data-copied={copied ? '' : undefined}
            onClick={onClick}
        >
            <CopyIcon copied={copied} />
        </Button>
    );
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

const formatGeneratedDate = (value: string) => {
    return new Intl.DateTimeFormat('en', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
    }).format(new Date(value));
};

const formatExample = (value: unknown) => {
    if (value === undefined) {
        return '';
    }

    if (typeof value === 'string') {
        return value;
    }

    return JSON.stringify(value);
};

const stringifyBody = (value: unknown) => {
    return JSON.stringify(value, null, 4);
};

const hasRequestBody = (endpoint: ApiEndpoint) => {
    return endpoint.bodyExample !== null && endpoint.method !== 'GET' && endpoint.method !== 'DELETE';
};

const getBodySource = (endpoint: ApiEndpoint) => {
    return hasRequestBody(endpoint) ? stringifyBody(endpoint.bodyExample) : '';
};

const createDefaultEndpointRequestValues = (endpoint: ApiEndpoint): EndpointRequestValues => {
    return {
        pathValues: Object.fromEntries(
            endpoint.pathParams.map((param) => {
                return [param.name, ''];
            })
        ),
        queryValues: Object.fromEntries(
            endpoint.queryParams.map((param) => {
                return [param.name, param.example === undefined ? '' : String(param.example)];
            })
        ),
        queryEnabled: Object.fromEntries(
            endpoint.queryParams.map((param) => {
                return [param.name, Boolean(param.enabledByDefault)];
            })
        ),
        bodyText: getBodySource(endpoint),
    };
};

const normalizeBaseUrl = (baseUrl: string) => {
    const trimmedBaseUrl = baseUrl.trim();

    return trimmedBaseUrl.replace(/\/+$/, '') || DEFAULT_VIVID_API_BASE_URL;
};

const resolvePath = (endpoint: ApiEndpoint, pathValues: Record<string, string>) => {
    return endpoint.path.replace(/\{([^}]+)\}/g, (_, key: string) => {
        const value = pathValues[key]?.trim();

        return value ? encodeURIComponent(value) : `{${key}}`;
    });
};

const getRequestHeaders = (endpoint: ApiEndpoint, token: string) => {
    const headers = new Map<string, string>();

    for (const header of endpoint.headers) {
        headers.set(header.name, String(header.example ?? `{${header.name}}`));
    }

    if (endpoint.authRequired) {
        const trimmedToken = token.trim();
        headers.set('Authorization', trimmedToken ? `Bearer ${trimmedToken}` : 'Bearer {token}');
    }

    if (hasRequestBody(endpoint) && !headers.has('Content-Type')) {
        headers.set('Content-Type', 'application/json');
    }

    return [...headers.entries()].map(([name, value]) => {
        return { name, value };
    });
};

const getRequestUrl = (endpoint: ApiEndpoint, request: RequestContext) => {
    const enabledParams = endpoint.queryParams.filter((param) => {
        const value = request.queryValues[param.name]?.trim() ?? '';

        return request.queryEnabled[param.name] && value.length > 0;
    });
    const baseUrl = normalizeBaseUrl(request.baseUrl);
    const path = resolvePath(endpoint, request.pathValues);

    if (enabledParams.length === 0) {
        return `${baseUrl}${path}`;
    }

    const query = enabledParams
        .map((param) => {
            return `${encodeURIComponent(param.name)}=${encodeURIComponent(request.queryValues[param.name] ?? '')}`;
        })
        .join('&');

    return `${baseUrl}${path}?${query}`;
};

const getBodyText = (endpoint: ApiEndpoint, request: RequestContext) => {
    return hasRequestBody(endpoint) ? request.bodyText.trim() : '';
};

const getJsonObjectSource = (endpoint: ApiEndpoint, request: RequestContext) => {
    const bodyText = getBodyText(endpoint, request);

    if (!bodyText) {
        return '{}';
    }

    try {
        return stringifyBody(JSON.parse(bodyText)).replace(/\n/g, '\n    ');
    } catch {
        return bodyText.replace(/\n/g, '\n    ');
    }
};

const getHeaderObjectSource = (endpoint: ApiEndpoint, request: RequestContext) => {
    const headers = getRequestHeaders(endpoint, request.token);

    if (headers.length === 0) {
        return '{}';
    }

    return `{\n${headers
        .map((header) => {
            return `    "${header.name}": "${header.value}"`;
        })
        .join(',\n')}\n}`;
};

const buildShellSnippet = (endpoint: ApiEndpoint, request: RequestContext) => {
    const lines = [`curl --request ${endpoint.method} '${getRequestUrl(endpoint, request)}'`];

    for (const header of getRequestHeaders(endpoint, request.token)) {
        lines.push(`  --header '${header.name}: ${header.value}'`);
    }

    const body = getBodyText(endpoint, request);

    if (body) {
        lines.push(`  --data '${body}'`);
    }

    return lines.join(' \\\n');
};

const buildNodeSnippet = (endpoint: ApiEndpoint, request: RequestContext) => {
    const body = getBodyText(endpoint, request);
    const bodyLine = body ? `,\n    body: JSON.stringify(${getJsonObjectSource(endpoint, request)})` : '';

    return `const response = await fetch('${getRequestUrl(endpoint, request)}', {
    method: '${endpoint.method}',
    headers: ${getHeaderObjectSource(endpoint, request)}${bodyLine}
});

const data = await response.json();
console.log(data);`;
};

const buildRubySnippet = (endpoint: ApiEndpoint, request: RequestContext) => {
    const methodClass = endpoint.method.charAt(0) + endpoint.method.slice(1).toLowerCase();
    const headerLines = getRequestHeaders(endpoint, request.token)
        .map((header) => {
            return `request['${header.name}'] = '${header.value}'`;
        })
        .join('\n');
    const bodyLine = getBodyText(endpoint, request)
        ? `\nrequest.body = JSON.generate(${getJsonObjectSource(endpoint, request)})`
        : '';

    return `require 'net/http'
require 'json'

uri = URI('${getRequestUrl(endpoint, request)}')
request = Net::HTTP::${methodClass}.new(uri)
${headerLines}${bodyLine}

response = Net::HTTP.start(uri.hostname, uri.port, use_ssl: true) do |http|
    http.request(request)
end

puts response.body`;
};

const buildPhpSnippet = (endpoint: ApiEndpoint, request: RequestContext) => {
    const headerLines = getRequestHeaders(endpoint, request.token)
        .map((header) => {
            return `        '${header.name}: ${header.value}'`;
        })
        .join(',\n');
    const bodyLine = getBodyText(endpoint, request)
        ? `,\n    CURLOPT_POSTFIELDS => json_encode(${getJsonObjectSource(endpoint, request)})`
        : '';

    return `<?php
$ch = curl_init('${getRequestUrl(endpoint, request)}');

curl_setopt_array($ch, [
    CURLOPT_CUSTOMREQUEST => '${endpoint.method}',
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_HTTPHEADER => [
${headerLines}
    ]${bodyLine},
]);

$response = curl_exec($ch);
curl_close($ch);

echo $response;`;
};

const buildPythonSnippet = (endpoint: ApiEndpoint, request: RequestContext) => {
    const bodyLine = getBodyText(endpoint, request) ? `,\n    json=${getJsonObjectSource(endpoint, request)}` : '';

    return `import requests

response = requests.request(
    '${endpoint.method}',
    '${getRequestUrl(endpoint, request)}',
    headers=${getHeaderObjectSource(endpoint, request)}${bodyLine}
)

print(response.json())`;
};

const getSnippet = (endpoint: ApiEndpoint, language: CodeLanguage, request: RequestContext) => {
    switch (language) {
        case 'node':
            return buildNodeSnippet(endpoint, request);
        case 'ruby':
            return buildRubySnippet(endpoint, request);
        case 'php':
            return buildPhpSnippet(endpoint, request);
        case 'python':
            return buildPythonSnippet(endpoint, request);
        case 'shell':
        default:
            return buildShellSnippet(endpoint, request);
    }
};

const getResponseHeaderLabel = (result: RunResult | null) => {
    if (!result) {
        return 'Preview';
    }

    if (result.error) {
        return 'Request failed';
    }

    if (result.status !== undefined) {
        const statusText = result.statusText ? ` ${result.statusText}` : '';

        return `${result.status}${statusText}`;
    }

    return 'Complete';
};

const getResponseStatusTone = (result: RunResult | null): ResponseStatusTone => {
    if (!result) {
        return 'neutral';
    }

    if (result.error) {
        return 'error';
    }

    if (result.status === undefined) {
        return 'neutral';
    }

    if (result.status >= 500) {
        return 'error';
    }

    if (result.status >= 300) {
        return 'warning';
    }

    return 'success';
};

const getResponseCodeLanguage = (value: string): HighlightLanguage => {
    const trimmedValue = value.trim();

    if (trimmedValue.startsWith('{') || trimmedValue.startsWith('[')) {
        return 'json';
    }

    return 'text';
};

const createGroups = (endpoints: ApiEndpoint[]) => {
    const groupMap = new Map<string, ApiGroup>();

    for (const endpoint of endpoints) {
        const current = groupMap.get(endpoint.group);

        if (current) {
            current.endpoints.push(endpoint);
        } else {
            groupMap.set(endpoint.group, {
                key: endpoint.group,
                title: endpoint.groupTitle,
                endpoints: [endpoint],
            });
        }
    }

    return [...groupMap.values()];
};

const getInitialEndpointId = () => {
    if (typeof window !== 'undefined') {
        return window.location.hash.replace(/^#/, '');
    }

    return '';
};

const writeToClipboard = async (value: string) => {
    if (navigator.clipboard) {
        try {
            await navigator.clipboard.writeText(value);
            return;
        } catch {
            // Use the legacy path when Clipboard API is unavailable or blocked.
        }
    }

    const textarea = document.createElement('textarea');
    textarea.value = value;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '-9999px';
    document.body.append(textarea);
    textarea.select();
    document.execCommand('copy');
    textarea.remove();
};

const FieldTable: React.FC<FieldTableProps> = ({ title, fields, emptyLabel, showDefaultColumn = false }) => {
    return (
        <section className={s.section} id={title.toLowerCase().replace(/\s+/g, '-')}>
            <div className={s.sectionHeader}>
                <h2>{title}</h2>
                <span>{fields.length}</span>
            </div>
            {fields.length === 0 ? (
                <p className={s.emptyText}>{emptyLabel}</p>
            ) : (
                <div className={s.tableScroller}>
                    <table className={s.fieldTable}>
                        <thead>
                            <tr>
                                <th>Name</th>
                                <th>Type</th>
                                <th>Required</th>
                                {showDefaultColumn ? <th>Default</th> : null}
                                <th>Description</th>
                            </tr>
                        </thead>
                        <tbody>
                            {fields.map((field) => {
                                return (
                                    <tr key={`${title}-${field.name}`}>
                                        <td>
                                            <code>{field.name}</code>
                                            {field.example !== undefined ? (
                                                <span>{formatExample(field.example)}</span>
                                            ) : null}
                                        </td>
                                        <td>{field.type}</td>
                                        <td>{field.required ? 'Yes' : 'No'}</td>
                                        {showDefaultColumn ? (
                                            <td>{field.enabledByDefault ? 'Included' : 'Optional'}</td>
                                        ) : null}
                                        <td>{field.description}</td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            )}
        </section>
    );
};

const StatusView: React.FC<StatusViewProps> = ({ title, description }) => {
    return (
        <main className={s.statusShell}>
            <section className={s.statusCard}>
                <span className={s.brandMark}>V</span>
                <h1>{title}</h1>
                <p>{description}</p>
            </section>
        </main>
    );
};

const EMPTY_REQUEST_VALUES: EndpointRequestValues = {
    pathValues: {},
    queryValues: {},
    queryEnabled: {},
    bodyText: '',
};

const Docs: React.FC<DocsProps> = ({ apiDefinition = DEFAULT_API_DEFINITION }) => {
    const initialBaseUrl = apiDefinition.defaultBaseUrl ?? DEFAULT_VIVID_API_BASE_URL;
    const [search, setSearch] = useState('');
    const [selectedEndpointId, setSelectedEndpointId] = useState(getInitialEndpointId);
    const [language, setLanguage] = useState<CodeLanguage>('shell');
    const [themeMode, setThemeMode] = useState<ThemeMode>(getInitialThemeMode);
    const [copiedKey, setCopiedKey] = useState<string | null>(null);
    const [baseUrl, setBaseUrl] = useState(initialBaseUrl);
    const [token, setToken] = useState('');
    const [endpointRequestValues, setEndpointRequestValues] = useState<Record<string, EndpointRequestValues>>({});
    const [runResult, setRunResult] = useState<RunResult | null>(null);
    const [isRunning, setIsRunning] = useState(false);
    const [isBaseUrlDirty, setIsBaseUrlDirty] = useState(false);
    const collectionQuery = useVividApiCollection(apiDefinition);
    const apiCollection = collectionQuery.data;
    const endpoints = useMemo(() => {
        return apiCollection?.endpoints ?? [];
    }, [apiCollection?.endpoints]);
    const apiGroups = useMemo(() => {
        return createGroups(endpoints);
    }, [endpoints]);
    const collectionName = apiCollection?.collectionName ?? apiDefinition.title;
    const collectionLoadedAt = apiCollection?.loadedAt ?? new Date().toISOString();
    const collectionBaseUrl = apiCollection?.baseUrl ?? initialBaseUrl;

    const selectedEndpoint = useMemo<ApiEndpoint | null>(() => {
        return (
            endpoints.find((endpoint) => {
                return endpoint.id === selectedEndpointId;
            }) ??
            endpoints[0] ??
            null
        );
    }, [endpoints, selectedEndpointId]);

    const requestValues = useMemo(() => {
        if (!selectedEndpoint) {
            return EMPTY_REQUEST_VALUES;
        }

        return endpointRequestValues[selectedEndpoint.id] ?? createDefaultEndpointRequestValues(selectedEndpoint);
    }, [endpointRequestValues, selectedEndpoint]);

    const requestContext = useMemo<RequestContext>(() => {
        return {
            ...requestValues,
            baseUrl,
            token,
        };
    }, [baseUrl, requestValues, token]);

    const filteredGroups = useMemo(() => {
        const query = search.trim().toLowerCase();

        if (!query) {
            return apiGroups;
        }

        return apiGroups
            .map((group) => {
                return {
                    ...group,
                    endpoints: group.endpoints.filter((endpoint) => {
                        return [endpoint.title, endpoint.path, endpoint.method, endpoint.groupTitle, endpoint.subgroup]
                            .join(' ')
                            .toLowerCase()
                            .includes(query);
                    }),
                };
            })
            .filter((group) => {
                return group.endpoints.length > 0;
            });
    }, [apiGroups, search]);

    const copyValue = async (value: string, key: string) => {
        await writeToClipboard(value);
        setCopiedKey(key);
        window.setTimeout(() => {
            setCopiedKey((current) => {
                return current === key ? null : current;
            });
        }, 1600);
    };

    const selectEndpoint = (endpointId: string) => {
        setSelectedEndpointId(endpointId);
        setRunResult(null);
        window.history.replaceState(null, '', `#${endpointId}`);
    };

    const updateEndpointRequestValues = (updater: (_current: EndpointRequestValues) => EndpointRequestValues) => {
        if (!selectedEndpoint) {
            return;
        }

        setEndpointRequestValues((current) => {
            const currentValues = current[selectedEndpoint.id] ?? createDefaultEndpointRequestValues(selectedEndpoint);

            return {
                ...current,
                [selectedEndpoint.id]: updater(currentValues),
            };
        });
    };

    const updatePathValue = (name: string, value: string) => {
        updateEndpointRequestValues((current) => {
            return {
                ...current,
                pathValues: {
                    ...current.pathValues,
                    [name]: value,
                },
            };
        });
    };

    const updateQueryValue = (name: string, value: string) => {
        updateEndpointRequestValues((current) => {
            return {
                ...current,
                queryValues: {
                    ...current.queryValues,
                    [name]: value,
                },
            };
        });
    };

    const updateQueryEnabled = (name: string, enabled: boolean) => {
        updateEndpointRequestValues((current) => {
            return {
                ...current,
                queryEnabled: {
                    ...current.queryEnabled,
                    [name]: enabled,
                },
            };
        });
    };

    const updateBodyText = (value: string) => {
        updateEndpointRequestValues((current) => {
            return {
                ...current,
                bodyText: value,
            };
        });
    };

    const runRequest = async () => {
        if (!selectedEndpoint) {
            return;
        }

        setIsRunning(true);
        setRunResult(null);

        const startedAt = performance.now();

        try {
            const headers = new Headers();

            for (const header of getRequestHeaders(selectedEndpoint, token)) {
                if (header.value.includes('{token}') || header.value.includes(`{${header.name}}`)) {
                    continue;
                }

                headers.set(header.name, header.value);
            }

            const requestInit: RequestInit = {
                method: selectedEndpoint.method,
                headers,
            };
            const bodyText = getBodyText(selectedEndpoint, requestContext);

            if (bodyText) {
                requestInit.body = bodyText;
            }

            const response = await fetch(getRequestUrl(selectedEndpoint, requestContext), requestInit);
            const responseText = await response.text();
            let formattedBody = responseText;

            try {
                formattedBody = stringifyBody(JSON.parse(responseText));
            } catch {
                formattedBody = responseText || '<empty response>';
            }

            setRunResult({
                status: response.status,
                statusText: response.statusText,
                durationMs: Math.round(performance.now() - startedAt),
                body: formattedBody,
            });
        } catch (error) {
            setRunResult({
                error: error instanceof Error ? error.message : 'Request failed.',
                durationMs: Math.round(performance.now() - startedAt),
                body: '',
            });
        } finally {
            setIsRunning(false);
        }
    };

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

    useEffect(() => {
        setSearch('');
        setSelectedEndpointId(getInitialEndpointId());
        setCopiedKey(null);
        setEndpointRequestValues({});
        setRunResult(null);
        setIsBaseUrlDirty(false);
        setBaseUrl(apiDefinition.defaultBaseUrl ?? DEFAULT_VIVID_API_BASE_URL);
    }, [apiDefinition.defaultBaseUrl, apiDefinition.id]);

    useEffect(() => {
        if (!isBaseUrlDirty && apiCollection?.baseUrl) {
            setBaseUrl(apiCollection.baseUrl);
        }
    }, [apiCollection?.baseUrl, isBaseUrlDirty]);

    useEffect(() => {
        if (!selectedEndpoint) {
            return;
        }

        if (selectedEndpoint.id !== selectedEndpointId) {
            setSelectedEndpointId(selectedEndpoint.id);
            window.history.replaceState(null, '', `#${selectedEndpoint.id}`);
        }
    }, [selectedEndpoint, selectedEndpointId]);

    useEffect(() => {
        const handleHashChange = () => {
            const hashId = window.location.hash.replace(/^#/, '');

            if (
                endpoints.some((endpoint) => {
                    return endpoint.id === hashId;
                })
            ) {
                setSelectedEndpointId(hashId);
            }
        };

        window.addEventListener('hashchange', handleHashChange);

        return () => {
            window.removeEventListener('hashchange', handleHashChange);
        };
    }, [endpoints]);

    if (collectionQuery.isPending) {
        return (
            <StatusView
                title={`Loading ${apiDefinition.title}`}
                description="Fetching the latest collection and preparing the endpoint reference."
            />
        );
    }

    if (collectionQuery.isError) {
        const description =
            collectionQuery.error instanceof Error
                ? collectionQuery.error.message
                : 'The API collection could not be loaded.';

        return <StatusView title={`${apiDefinition.title} unavailable`} description={description} />;
    }

    if (!selectedEndpoint) {
        return (
            <StatusView title="No endpoints found" description="The loaded collection did not contain any requests." />
        );
    }

    const snippet = getSnippet(selectedEndpoint, language, requestContext);
    const requestUrl = getRequestUrl(selectedEndpoint, requestContext);
    const bodySource = getBodyText(selectedEndpoint, requestContext);
    const missingPathParams = selectedEndpoint.pathParams.filter((param) => {
        return !requestValues.pathValues[param.name]?.trim();
    });
    const isTokenMissing = selectedEndpoint.authRequired && !token.trim();
    const canRunRequest = missingPathParams.length === 0 && !isTokenMissing && !isRunning;
    const responseHeaderLabel = getResponseHeaderLabel(runResult);
    const responseStatusTone = getResponseStatusTone(runResult);
    const responseDurationLabel = runResult?.durationMs === undefined ? null : `${runResult.durationMs}ms`;
    let responseOutput = `{
    "status": "ready",
    "message": "Fill params/token and run the request."
}`;

    if (runResult?.error) {
        responseOutput = `${runResult.error}

If this is a browser CORS error, use the generated cURL/Node sample from a server environment.`;
    } else if (runResult) {
        responseOutput = runResult.body;
    }
    const responseCodeLanguage = getResponseCodeLanguage(responseOutput);
    const methodStats = endpoints.reduce<Record<HttpMethod, number>>(
        (acc, endpoint) => {
            acc[endpoint.method] += 1;
            return acc;
        },
        {
            DELETE: 0,
            GET: 0,
            PATCH: 0,
            POST: 0,
            PUT: 0,
        }
    );

    return (
        <main className={s.shell}>
            <header className={s.topbar}>
                <div className={s.brand}>
                    <span className={s.brandMark}>V</span>
                    <div>
                        <strong>Vivid REST API</strong>
                        <span>{collectionName}</span>
                    </div>
                </div>
                <label className={s.search}>
                    <span>Search</span>
                    <input
                        value={search}
                        onChange={(event) => {
                            setSearch(event.target.value);
                        }}
                        placeholder="Endpoint, path, method"
                    />
                </label>
                <nav className={s.headerLinks} aria-label="Reference links">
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
                    <a href={API_CATALOG_HREF} aria-label="Open API catalog">
                        API catalog
                    </a>
                    <a href={apiDefinition.sourceUrl} target="_blank" rel="noreferrer">
                        Source collection
                    </a>
                    <button
                        type="button"
                        onClick={() => {
                            void copyValue(
                                `${window.location.origin}${window.location.pathname}#${selectedEndpoint.id}`,
                                'page'
                            );
                        }}
                    >
                        {copiedKey === 'page' ? 'Copied' : 'Copy page'}
                    </button>
                </nav>
            </header>

            <aside className={s.sidebar}>
                <div className={s.sidebarIntro}>
                    <span>Documentation</span>
                    <strong>{endpoints.length} endpoints</strong>
                </div>
                <div className={s.methodSummary} aria-label="HTTP method counts">
                    {(Object.keys(methodStats) as HttpMethod[]).map((method) => {
                        return (
                            <span key={method} data-method={method}>
                                {method} {methodStats[method]}
                            </span>
                        );
                    })}
                </div>
                <div className={s.navGroups}>
                    {filteredGroups.map((group) => {
                        return (
                            <section key={group.key} className={s.navGroup}>
                                <div className={s.navGroupHeader}>
                                    <span>{group.title}</span>
                                    <span>{group.endpoints.length}</span>
                                </div>
                                <div className={s.navItems}>
                                    {group.endpoints.map((endpoint) => {
                                        const isActive = endpoint.id === selectedEndpoint.id;

                                        return (
                                            <button
                                                key={endpoint.id}
                                                type="button"
                                                className={s.navItem}
                                                data-active={isActive ? '' : undefined}
                                                onClick={() => {
                                                    selectEndpoint(endpoint.id);
                                                }}
                                            >
                                                <span data-method={endpoint.method}>{endpoint.method}</span>
                                                <strong>{endpoint.title}</strong>
                                                <code>{endpoint.path}</code>
                                            </button>
                                        );
                                    })}
                                </div>
                            </section>
                        );
                    })}
                    {filteredGroups.length === 0 ? (
                        <p className={s.emptyText}>No endpoints match the current search.</p>
                    ) : null}
                </div>
            </aside>

            <article className={s.content}>
                <div className={s.endpointHeader}>
                    <div className={s.breadcrumb}>
                        <span>{selectedEndpoint.groupTitle}</span>
                        <span>{selectedEndpoint.subgroup}</span>
                    </div>
                    <div className={s.titleRow}>
                        <h1>{selectedEndpoint.title}</h1>
                        <button
                            type="button"
                            onClick={() => {
                                void copyValue(requestUrl, 'endpoint-url');
                            }}
                        >
                            {copiedKey === 'endpoint-url' ? 'Copied' : 'Copy URL'}
                        </button>
                    </div>
                    <p>{selectedEndpoint.description}</p>
                    <div className={s.requestLine}>
                        <span className={s.method} data-method={selectedEndpoint.method}>
                            {selectedEndpoint.method}
                        </span>
                        <code>{selectedEndpoint.path}</code>
                    </div>
                </div>

                <section className={s.section}>
                    <div className={s.sectionHeader}>
                        <h2>Overview</h2>
                        <span>Loaded {formatGeneratedDate(collectionLoadedAt)}</span>
                    </div>
                    <div className={s.overviewGrid}>
                        <div>
                            <span>Base URL</span>
                            <code>{collectionBaseUrl}</code>
                        </div>
                        <div>
                            <span>Authentication</span>
                            <strong>{selectedEndpoint.authRequired ? 'Bearer token' : 'Public request'}</strong>
                        </div>
                        <div>
                            <span>Behavior</span>
                            <strong>{METHOD_DESCRIPTIONS[selectedEndpoint.method]}</strong>
                        </div>
                    </div>
                </section>

                <FieldTable
                    title="Path Params"
                    fields={selectedEndpoint.pathParams}
                    emptyLabel="This endpoint has no path parameters."
                />
                <FieldTable
                    title="Query Params"
                    fields={selectedEndpoint.queryParams}
                    emptyLabel="This endpoint has no documented query parameters."
                    showDefaultColumn
                />
                <FieldTable
                    title="Headers"
                    fields={selectedEndpoint.headers}
                    emptyLabel="No custom headers are documented."
                />
                <FieldTable
                    title="Request Body"
                    fields={selectedEndpoint.bodyFields}
                    emptyLabel="This request does not define a JSON or form-data body."
                />

                {bodySource ? (
                    <section className={s.section}>
                        <div className={s.sectionHeader}>
                            <h2>Body Example</h2>
                            <CopyIconButton
                                copied={copiedKey === 'body'}
                                label="Copy body example"
                                onClick={() => {
                                    void copyValue(bodySource, 'body');
                                }}
                            />
                        </div>
                        <HighlightedCode className={s.codeBlock} code={bodySource} language="json" />
                    </section>
                ) : null}

                <section className={s.section}>
                    <div className={s.sectionHeader}>
                        <h2>Responses</h2>
                        <span>{selectedEndpoint.responses.length}</span>
                    </div>
                    <div className={s.responses}>
                        {selectedEndpoint.responses.map((response) => {
                            return (
                                <div key={response.status}>
                                    <span>{response.status}</span>
                                    <p>{response.description}</p>
                                </div>
                            );
                        })}
                    </div>
                </section>
            </article>

            <aside className={s.console}>
                <section className={s.consolePanel}>
                    <div className={s.consoleHeader}>
                        <span>Environment</span>
                        <strong>{selectedEndpoint.authRequired ? 'Token required' : 'Public'}</strong>
                    </div>
                    <div className={s.formStack}>
                        <label className={s.formField}>
                            <span>Base URL</span>
                            <input
                                value={baseUrl}
                                onChange={(event) => {
                                    setIsBaseUrlDirty(true);
                                    setBaseUrl(event.target.value);
                                }}
                                spellCheck={false}
                            />
                        </label>
                        <label className={s.formField}>
                            <span>Bearer token</span>
                            <input
                                value={token}
                                onChange={(event) => {
                                    setToken(event.target.value);
                                }}
                                placeholder="Paste access token"
                                spellCheck={false}
                                type="password"
                            />
                        </label>
                    </div>
                </section>

                <section className={s.consolePanel}>
                    <div className={s.consoleHeader}>
                        <span>Try It</span>
                        <button
                            type="button"
                            disabled={!canRunRequest}
                            onClick={() => {
                                void runRequest();
                            }}
                        >
                            {isRunning ? 'Running' : 'Run'}
                        </button>
                    </div>
                    <div className={s.formStack}>
                        {selectedEndpoint.pathParams.length > 0 ? (
                            <div className={s.formGroup}>
                                <span>Path params</span>
                                {selectedEndpoint.pathParams.map((param) => {
                                    return (
                                        <label key={param.name} className={s.formField}>
                                            <span>{param.name}</span>
                                            <input
                                                value={requestValues.pathValues[param.name] ?? ''}
                                                onChange={(event) => {
                                                    updatePathValue(param.name, event.target.value);
                                                }}
                                                placeholder={param.type}
                                                spellCheck={false}
                                            />
                                        </label>
                                    );
                                })}
                            </div>
                        ) : null}

                        {selectedEndpoint.queryParams.length > 0 ? (
                            <div className={s.formGroup}>
                                <span>Query params</span>
                                <div className={s.queryList}>
                                    {selectedEndpoint.queryParams.map((param) => {
                                        return (
                                            <label key={param.name} className={s.queryField}>
                                                <input
                                                    checked={Boolean(requestValues.queryEnabled[param.name])}
                                                    onChange={(event) => {
                                                        updateQueryEnabled(param.name, event.target.checked);
                                                    }}
                                                    type="checkbox"
                                                />
                                                <span>{param.name}</span>
                                                <input
                                                    value={requestValues.queryValues[param.name] ?? ''}
                                                    onChange={(event) => {
                                                        updateQueryValue(param.name, event.target.value);
                                                    }}
                                                    placeholder={param.type}
                                                    spellCheck={false}
                                                />
                                            </label>
                                        );
                                    })}
                                </div>
                            </div>
                        ) : null}

                        {hasRequestBody(selectedEndpoint) ? (
                            <label className={s.formField}>
                                <span>Body</span>
                                <textarea
                                    className={s.codeTextarea}
                                    value={requestValues.bodyText}
                                    onChange={(event) => {
                                        updateBodyText(event.target.value);
                                    }}
                                    spellCheck={false}
                                    wrap="off"
                                />
                            </label>
                        ) : null}

                        {missingPathParams.length > 0 || isTokenMissing ? (
                            <div className={s.validationBox}>
                                {missingPathParams.map((param) => {
                                    return <span key={param.name}>Fill {param.name}</span>;
                                })}
                                {isTokenMissing ? <span>Paste bearer token</span> : null}
                            </div>
                        ) : null}
                    </div>
                </section>

                <section className={s.consolePanel}>
                    <div className={s.consoleHeader}>
                        <span>Request</span>
                        <CopyIconButton
                            copied={copiedKey === 'snippet'}
                            label="Copy request sample"
                            onClick={() => {
                                void copyValue(snippet, 'snippet');
                            }}
                        />
                    </div>
                    <div className={s.languageTabs} role="tablist" aria-label="Code sample language">
                        {CODE_LANGUAGES.map((item) => {
                            return (
                                <button
                                    key={item.id}
                                    type="button"
                                    role="tab"
                                    aria-selected={item.id === language}
                                    onClick={() => {
                                        setLanguage(item.id);
                                    }}
                                >
                                    {item.label}
                                </button>
                            );
                        })}
                    </div>
                    <HighlightedCode className={s.consoleCode} code={snippet} language={language} />
                </section>

                <section className={s.consolePanel}>
                    <div className={s.consoleHeader}>
                        <span>Response</span>
                        <div className={s.responseHeaderActions}>
                            <div className={s.responseMeta}>
                                <span className={s.statusBadge} data-tone={responseStatusTone}>
                                    {responseHeaderLabel}
                                </span>
                                {responseDurationLabel ? <span>{responseDurationLabel}</span> : null}
                            </div>
                            <CopyIconButton
                                copied={copiedKey === 'response'}
                                label="Copy response"
                                onClick={() => {
                                    void copyValue(responseOutput, 'response');
                                }}
                            />
                        </div>
                    </div>
                    <HighlightedCode className={s.consoleCode} code={responseOutput} language={responseCodeLanguage} />
                </section>
            </aside>
        </main>
    );
};

export default Docs;
