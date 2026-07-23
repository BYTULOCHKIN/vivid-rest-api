import type { ApiDefinition } from '../types';
import { useQuery } from '@tanstack/react-query';
import { parse as parseYaml } from 'yaml';
import { parseApiCollection } from '../utils/postmanCollection';

export const VIVID_API_COLLECTION_QUERY_KEY = ['vivid-api-collection'] as const;

const parseCollectionDocument = (source: string, sourceUrl: string): unknown => {
    try {
        return JSON.parse(source);
    } catch {
        try {
            return parseYaml(source);
        } catch (error) {
            const message = error instanceof Error ? error.message : 'Unknown parser error.';

            throw new Error(`Failed to parse API collection from ${sourceUrl}: ${message}`);
        }
    }
};

export const useVividApiCollection = (apiDefinition: ApiDefinition) => {
    return useQuery({
        queryKey: [...VIVID_API_COLLECTION_QUERY_KEY, apiDefinition],
        async queryFn() {
            const response = await fetch(apiDefinition.rawUrl);

            if (!response.ok) {
                throw new Error(`Failed to load API collection: ${response.status} ${response.statusText}`);
            }

            const collection = parseCollectionDocument(await response.text(), apiDefinition.rawUrl);

            return parseApiCollection(collection, apiDefinition);
        },
        retry: 1,
        staleTime: 5 * 60 * 1000,
        throwOnError: false,
    });
};
