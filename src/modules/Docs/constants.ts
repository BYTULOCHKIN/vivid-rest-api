import type { ApiDefinition, ApiProduct } from './types';

const REPOSITORY_URL = 'https://github.com/Elementals-technical/backend-collections';
const RAW_REPOSITORY_URL = 'https://raw.githubusercontent.com/Elementals-technical/backend-collections';

export const DEFAULT_VIVID_API_BASE_URL = 'https://api.vivid3d.tech';
export const DEFAULT_VIVID_API_COLLECTION_NAME = 'Vivid REST API';

export const API_PRODUCTS: ApiProduct[] = [
    {
        id: 'vivid-manage',
        title: 'Vivid Manage',
        description: 'Management APIs for users, organizations, projects, assets, tasks, tags, and notifications.',
    },
    {
        id: 'vivid-build',
        title: 'Vivid Build',
        description: 'Build-time services for rendering, simulation, compositing, admin tools, and orchestration.',
    },
    {
        id: 'ai-toolkit',
        title: 'AI Toolkit',
        description: 'AI services for generation, remesh workflows, containers, jobs, and related file operations.',
    },
];

const createApiDefinition = (
    productId: ApiDefinition['productId'],
    branch: string,
    fileName: string,
    title: string,
    description: string,
    defaultBaseUrl?: string
): ApiDefinition => {
    const id = fileName.replace(/\.ya?ml$/i, '');

    return {
        id,
        productId,
        title,
        description,
        branch,
        fileName,
        rawUrl: `${RAW_REPOSITORY_URL}/${branch}/${fileName}`,
        sourceUrl: `${REPOSITORY_URL}/blob/${branch}/${fileName}`,
        defaultBaseUrl,
    };
};

export const API_DEFINITIONS: ApiDefinition[] = [
    createApiDefinition(
        'vivid-manage',
        'vivid-manage',
        'vivid-manage.yaml',
        'Vivid Manage',
        'Core Vivid management API collection.'
    ),
    createApiDefinition(
        'vivid-build',
        'vivid-build',
        '2d-render-api.yaml',
        '2D Render API',
        '2D rendering service endpoints for build pipelines.'
    ),
    createApiDefinition(
        'vivid-build',
        'vivid-build',
        '3d-render-api.yaml',
        '3D Render API',
        '3D rendering service endpoints and render job workflows.'
    ),
    createApiDefinition(
        'vivid-build',
        'vivid-build',
        'admin-panel.yaml',
        'Admin Panel API',
        'Administrative build service endpoints.'
    ),
    createApiDefinition(
        'vivid-build',
        'vivid-build',
        'ai-agent-orchestrator.yaml',
        'AI Agent Orchestrator',
        'Agent inference and orchestration endpoints.'
    ),
    createApiDefinition(
        'vivid-build',
        'vivid-build',
        'compositor.yaml',
        'Compositor API',
        'Compositing service endpoints.'
    ),
    createApiDefinition(
        'vivid-build',
        'vivid-build',
        'manual-dataset-api.yaml',
        'Manual Dataset API',
        'Manual dataset management endpoints.'
    ),
    createApiDefinition(
        'vivid-build',
        'vivid-build',
        'modular-api.yaml',
        'Modular API',
        'Modular build service endpoints.'
    ),
    createApiDefinition(
        'vivid-build',
        'vivid-build',
        'simulation-api.yaml',
        'Simulation API',
        'Simulation service endpoints and job workflows.'
    ),
    createApiDefinition(
        'ai-toolkit',
        'ai-toolkit',
        'ai-toolkit.yaml',
        'AI Toolkit',
        'AI Toolkit endpoints for containers, jobs, and files.'
    ),
    createApiDefinition(
        'ai-toolkit',
        'ai-toolkit',
        'remesh-api-interface.yaml',
        'Remesh API Interface',
        'Remesh interface endpoints for AI Toolkit workflows.'
    ),
];

export const DEFAULT_API_DEFINITION = API_DEFINITIONS[0];

export const getApiDefinitionById = (apiId: string | undefined) => {
    return API_DEFINITIONS.find((api) => {
        return api.id === apiId;
    });
};

export const getApiProductById = (productId: ApiProduct['id']) => {
    return API_PRODUCTS.find((product) => {
        return product.id === productId;
    });
};
