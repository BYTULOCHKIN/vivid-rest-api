export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export type ApiProductId = 'ai-toolkit' | 'vivid-build' | 'vivid-manage';

export type ApiProduct = {
    id: ApiProductId;
    title: string;
    description: string;
};

export type ApiDefinition = {
    id: string;
    productId: ApiProductId;
    title: string;
    description: string;
    branch: string;
    fileName: string;
    rawUrl: string;
    sourceUrl: string;
    defaultBaseUrl?: string;
};

export type ApiField = {
    name: string;
    type: string;
    required: boolean;
    description: string;
    enabledByDefault?: boolean;
    example?: unknown;
};

export type ApiResponse = {
    status: string;
    description: string;
};

export type ApiEndpoint = {
    id: string;
    name: string;
    title: string;
    group: string;
    groupTitle: string;
    subgroup: string;
    method: HttpMethod;
    path: string;
    rawPath: string;
    description: string;
    authRequired: boolean;
    pathParams: ApiField[];
    queryParams: ApiField[];
    headers: ApiField[];
    bodyMode: string;
    bodyFields: ApiField[];
    bodyExample: unknown | null;
    responses: ApiResponse[];
};

export type ApiGroup = {
    key: string;
    title: string;
    endpoints: ApiEndpoint[];
};
