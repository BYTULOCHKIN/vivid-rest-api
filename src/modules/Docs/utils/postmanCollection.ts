import type { ApiEndpoint, ApiField, HttpMethod } from '../types';
import { DEFAULT_VIVID_API_BASE_URL, DEFAULT_VIVID_API_COLLECTION_NAME } from '../constants';

export type ParsedApiCollection = {
    sourceUrl: string;
    baseUrl: string;
    collectionName: string;
    loadedAt: string;
    endpoints: ApiEndpoint[];
};

type UnknownRecord = Record<string, unknown>;

type BodyData = {
    example: unknown | null;
    fields: ApiField[];
};

const RESOURCE_PARAM_NAMES = new Map([
    ['assets', 'assetId'],
    ['comments', 'commentId'],
    ['folders', 'folderId'],
    ['notifications', 'notificationId'],
    ['organizations', 'organizationId'],
    ['projects', 'projectId'],
    ['tags', 'tagId'],
    ['tasks', 'taskId'],
    ['teams', 'teamId'],
    ['users', 'userId'],
]);

const SECRET_KEYS = new Set(['authorization', 'password', 'refreshToken', 'token', 'accessToken', 'jwt', 'email']);

const METHOD_SUCCESS_STATUS: Partial<Record<HttpMethod, string>> = {
    DELETE: '204',
    PATCH: '200',
    POST: '201',
    PUT: '200',
};

const METHOD_ORDER = new Map<HttpMethod, number>([
    ['GET', 0],
    ['POST', 1],
    ['PUT', 2],
    ['PATCH', 3],
    ['DELETE', 4],
]);

const HTTP_METHODS = new Set<HttpMethod>(['GET', 'POST', 'PUT', 'PATCH', 'DELETE']);

const isRecord = (value: unknown): value is UnknownRecord => {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
};

const getString = (record: UnknownRecord, key: string, fallback = '') => {
    const value = record[key];

    return typeof value === 'string' ? value : fallback;
};

const getBoolean = (record: UnknownRecord, key: string) => {
    return record[key] === true;
};

const getArray = (record: UnknownRecord, key: string) => {
    const value = record[key];

    return Array.isArray(value) ? value : [];
};

const getRecord = (record: UnknownRecord, key: string) => {
    const value = record[key];

    return isRecord(value) ? value : null;
};

const normalizeHttpMethod = (value: string): HttpMethod => {
    const method = value.toUpperCase();

    return HTTP_METHODS.has(method as HttpMethod) ? (method as HttpMethod) : 'GET';
};

const safeIdPart = (value: string) => {
    return value
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');
};

const toTitleCase = (value: string) => {
    return value
        .replace(/[-_/]+/g, ' ')
        .replace(/([a-z])([A-Z])/g, '$1 $2')
        .replace(/\s+/g, ' ')
        .trim()
        .replace(/\b\w/g, (char) => {
            return char.toUpperCase();
        });
};

const getParamName = (segments: string[], index: number) => {
    const previous = segments[index - 1];

    if (previous && RESOURCE_PARAM_NAMES.has(previous)) {
        return RESOURCE_PARAM_NAMES.get(previous) ?? 'id';
    }

    if (segments.includes('acceptInvite')) {
        return index > segments.indexOf('acceptInvite') + 1 ? 'userToken' : 'inviteToken';
    }

    return 'id';
};

const isLikelyIdentifier = (segment: string) => {
    return /^[a-f0-9]{24}$/i.test(segment) || /^[a-f0-9]{40,}$/i.test(segment) || /^[0-9]{6,}$/.test(segment);
};

const normalizePath = (segments: string[]) => {
    const usedParams = new Map<string, number>();
    const params: ApiField[] = [];

    const normalized = segments.map((segment, index) => {
        if (!isLikelyIdentifier(segment)) {
            return segment;
        }

        const baseName = getParamName(segments, index);
        const usedCount = usedParams.get(baseName) ?? 0;
        usedParams.set(baseName, usedCount + 1);
        const name = usedCount === 0 ? baseName : `${baseName}${usedCount + 1}`;

        params.push({
            name,
            type: 'string',
            required: true,
            description: `${toTitleCase(name)} path parameter.`,
        });

        return `{${name}}`;
    });

    return {
        path: `/${normalized.join('/')}`,
        params,
    };
};

const inferScalarType = (value: unknown) => {
    if (value === null || value === undefined || value === '') {
        return 'string';
    }

    if (typeof value === 'boolean') {
        return 'boolean';
    }

    if (typeof value === 'number') {
        return 'number';
    }

    const stringValue = String(value);

    if (/^(true|false)$/i.test(stringValue)) {
        return 'boolean';
    }

    if (/^-?\d+(\.\d+)?$/.test(stringValue)) {
        return 'number';
    }

    return 'string';
};

const placeholderForKey = (key: string, value: unknown) => {
    const normalizedKey = key.toLowerCase();

    if (SECRET_KEYS.has(normalizedKey) || normalizedKey.includes('password')) {
        return normalizedKey.includes('email') ? 'user@example.com' : `{${key}}`;
    }

    if (normalizedKey.endsWith('id') || normalizedKey === 'id' || isLikelyIdentifier(String(value))) {
        return `{${key}}`;
    }

    if (normalizedKey.includes('date')) {
        return '2026-01-01T00:00:00.000Z';
    }

    if (normalizedKey.includes('color')) {
        return '#3366ff';
    }

    const type = inferScalarType(value);

    if (Array.isArray(value)) {
        return [];
    }

    if (type === 'boolean') {
        return true;
    }

    if (type === 'number') {
        return 1;
    }

    return `{${key}}`;
};

const sanitizeValue = (key: string, value: unknown): unknown => {
    if (Array.isArray(value)) {
        return value.length > 0 ? [sanitizeValue(key, value[0])] : [];
    }

    if (isRecord(value)) {
        return Object.fromEntries(
            Object.entries(value).map(([nestedKey, nestedValue]) => {
                return [nestedKey, sanitizeValue(nestedKey, nestedValue)];
            })
        );
    }

    return placeholderForKey(key, value);
};

const getValueType = (value: unknown): string => {
    if (Array.isArray(value)) {
        if (value.length === 0) {
            return 'array';
        }

        return `${getValueType(value[0])}[]`;
    }

    if (value === null) {
        return 'null';
    }

    if (typeof value === 'object') {
        return 'object';
    }

    return inferScalarType(value);
};

const collectBodyFields = (body: unknown): ApiField[] => {
    if (!isRecord(body)) {
        return [];
    }

    return Object.entries(body).map(([key, value]) => {
        return {
            name: key,
            type: getValueType(value),
            required: false,
            description: `${toTitleCase(key)} request field.`,
        };
    });
};

const parseRawBody = (rawBody: string): BodyData => {
    if (!rawBody.trim()) {
        return {
            example: null,
            fields: [],
        };
    }

    try {
        const parsed: unknown = JSON.parse(rawBody);
        const example = sanitizeValue('body', parsed);

        return {
            example,
            fields: collectBodyFields(parsed),
        };
    } catch {
        return {
            example: null,
            fields: [],
        };
    }
};

const parseFormData = (items: unknown[]): BodyData => {
    const fields = items
        .filter(isRecord)
        .map((item) => {
            const name = getString(item, 'key');
            const type = getString(item, 'type') === 'file' ? 'file' : inferScalarType(item.value);

            return {
                name,
                type,
                required: !getBoolean(item, 'disabled'),
                description: getString(item, 'description') || `${toTitleCase(name)} form field.`,
            };
        })
        .filter((field) => {
            return field.name.length > 0;
        });

    const example = Object.fromEntries(
        fields.map((field) => {
            return [field.name, field.type === 'file' ? '<file>' : `{${field.name}}`];
        })
    );

    return {
        example,
        fields,
    };
};

const sanitizeHeaderValue = (key: string, value: string) => {
    if (key.toLowerCase() === 'authorization') {
        return 'Bearer {token}';
    }

    return value || `{${key}}`;
};

const parseQueryParams = (query: unknown[]): ApiField[] => {
    const params = new Map<string, ApiField>();

    for (const item of query) {
        if (!isRecord(item)) {
            continue;
        }

        const name = getString(item, 'key');

        if (!name) {
            continue;
        }

        const disabled = getBoolean(item, 'disabled');
        const current = params.get(name);
        const next: ApiField = {
            name,
            type: name.endsWith('[]') ? 'string[]' : inferScalarType(item.value),
            required: false,
            enabledByDefault: !disabled,
            description: getString(item, 'description') || `${toTitleCase(name.replace(/\[\]$/, ''))} query parameter.`,
            example: disabled ? undefined : placeholderForKey(name, item.value),
        };

        if (!current || next.enabledByDefault) {
            params.set(name, next);
        }
    }

    return [...params.values()];
};

const parseHeaders = (headers: unknown[]): ApiField[] => {
    const params = new Map<string, ApiField>();

    for (const item of headers) {
        if (!isRecord(item)) {
            continue;
        }

        const name = getString(item, 'key');

        if (!name) {
            continue;
        }

        params.set(name.toLowerCase(), {
            name,
            type: 'string',
            required: !getBoolean(item, 'disabled'),
            description:
                name.toLowerCase() === 'authorization'
                    ? 'Bearer token used to authorize the request.'
                    : `${toTitleCase(name)} header.`,
            example: sanitizeHeaderValue(name, getString(item, 'value')),
        });
    }

    return [...params.values()];
};

const getUrlSegments = (url: unknown) => {
    if (!isRecord(url)) {
        return [];
    }

    const path = getArray(url, 'path');

    if (path.length > 0) {
        return path.map((segment) => {
            return String(segment);
        });
    }

    const raw = getString(url, 'raw');

    if (!raw) {
        return [];
    }

    const [, pathPart = ''] = raw.split('}}');

    return pathPart
        .split('?')[0]
        .split('/')
        .map((segment) => {
            return segment.trim();
        })
        .filter(Boolean);
};

const getRawPath = (url: unknown, segments: string[]) => {
    if (isRecord(url) && getArray(url, 'path').length > 0) {
        return `/${segments.join('/')}`;
    }

    if (!isRecord(url)) {
        return '/';
    }

    return getString(url, 'raw').replace('{{domain}}', '').split('?')[0] || '/';
};

const parseBodyData = (bodyMode: string, body: UnknownRecord | null): BodyData => {
    if (bodyMode === 'raw') {
        return parseRawBody(body ? getString(body, 'raw') : '');
    }

    if (bodyMode === 'formdata') {
        return parseFormData(body ? getArray(body, 'formdata') : []);
    }

    return {
        example: null,
        fields: [],
    };
};

const successStatusFor = (method: HttpMethod) => {
    return METHOD_SUCCESS_STATUS[method] ?? '200';
};

const createResponses = (method: HttpMethod, hasPathParams: boolean) => {
    const responses = [
        {
            status: successStatusFor(method),
            description: `${method === 'DELETE' ? 'Delete' : 'Successful'} request.`,
        },
        {
            status: '400',
            description: 'Invalid request payload or query parameters.',
        },
        {
            status: '401',
            description: 'Missing or invalid bearer token.',
        },
    ];

    if (hasPathParams) {
        responses.push({
            status: '404',
            description: 'Requested resource was not found.',
        });
    }

    if (method !== 'GET' && method !== 'DELETE') {
        responses.push({
            status: '422',
            description: 'Validation failed.',
        });
    }

    return responses;
};

const walkItems = (items: unknown[], groups: string[] = [], endpoints: ApiEndpoint[] = []) => {
    for (const item of items) {
        if (!isRecord(item)) {
            continue;
        }

        const request = getRecord(item, 'request');

        if (request) {
            const method = normalizeHttpMethod(getString(request, 'method', 'GET'));
            const url = request.url;
            const segments = getUrlSegments(url);
            const { path: normalizedPath, params } = normalizePath(segments);
            const body = getRecord(request, 'body');
            const bodyMode = body ? getString(body, 'mode', 'none') : 'none';
            const bodyData = parseBodyData(bodyMode, body);
            const headers = parseHeaders(getArray(request, 'header'));
            const queryParams = parseQueryParams(isRecord(url) ? getArray(url, 'query') : []);
            const group = groups[0] ?? 'general';
            const subgroup = groups.slice(1).join(' / ') || toTitleCase(group);
            const name = getString(item, 'name') || `${method} ${normalizedPath}`;
            const id = `${safeIdPart(group)}-${safeIdPart(method)}-${safeIdPart(normalizedPath)}-${safeIdPart(name)}`;

            endpoints.push({
                id,
                name,
                title: toTitleCase(name),
                group,
                groupTitle: toTitleCase(group),
                subgroup,
                method,
                path: normalizedPath,
                rawPath: getRawPath(url, segments),
                description: `${toTitleCase(name)} request from the Vivid Manage Postman collection.`,
                authRequired: headers.some((header) => {
                    return header.name.toLowerCase() === 'authorization';
                }),
                pathParams: params,
                queryParams,
                headers,
                bodyMode,
                bodyFields: bodyData.fields,
                bodyExample: bodyData.example,
                responses: createResponses(method, params.length > 0),
            });
        }

        const childItems = getArray(item, 'item');

        if (childItems.length > 0) {
            walkItems(childItems, [...groups, getString(item, 'name')], endpoints);
        }
    }

    return endpoints;
};

const sortEndpoints = (endpoints: ApiEndpoint[]) => {
    return [...endpoints].sort((a, b) => {
        const groupCompare = a.group.localeCompare(b.group);

        if (groupCompare !== 0) {
            return groupCompare;
        }

        const pathCompare = a.path.localeCompare(b.path);

        if (pathCompare !== 0) {
            return pathCompare;
        }

        return (METHOD_ORDER.get(a.method) ?? 99) - (METHOD_ORDER.get(b.method) ?? 99);
    });
};

const normalizeBaseUrl = (value: string) => {
    if (!value) {
        return DEFAULT_VIVID_API_BASE_URL;
    }

    if (/^https?:\/\//i.test(value)) {
        return value.replace(/\/+$/, '');
    }

    return `https://${value.replace(/\/+$/, '')}`;
};

const getCollectionVariable = (collection: UnknownRecord, key: string) => {
    const variables = getArray(collection, 'variable');
    const variable = variables.find((item) => {
        return isRecord(item) && getString(item, 'key') === key;
    });

    return isRecord(variable) ? getString(variable, 'value') : '';
};

export const parsePostmanCollection = (collection: unknown, sourceUrl: string): ParsedApiCollection => {
    if (!isRecord(collection)) {
        throw new Error('Collection response is not a Postman collection object.');
    }

    const info = getRecord(collection, 'info');
    const collectionName = info
        ? getString(info, 'name', DEFAULT_VIVID_API_COLLECTION_NAME)
        : DEFAULT_VIVID_API_COLLECTION_NAME;
    const baseUrl = normalizeBaseUrl(getCollectionVariable(collection, 'domain'));
    const endpoints = sortEndpoints(walkItems(getArray(collection, 'item')));

    if (endpoints.length === 0) {
        throw new Error('Collection did not contain any API requests.');
    }

    return {
        sourceUrl,
        baseUrl,
        collectionName,
        loadedAt: new Date().toISOString(),
        endpoints,
    };
};
