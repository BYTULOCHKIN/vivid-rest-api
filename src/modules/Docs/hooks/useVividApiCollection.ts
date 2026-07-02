import { useQuery } from '@tanstack/react-query';
import { VIVID_API_SOURCE_URL } from '../constants';
import { parsePostmanCollection } from '../utils/postmanCollection';

export const VIVID_API_COLLECTION_QUERY_KEY = ['vivid-api-collection'] as const;

export const useVividApiCollection = () => {
    return useQuery({
        queryKey: VIVID_API_COLLECTION_QUERY_KEY,
        async queryFn() {
            const response = await fetch(VIVID_API_SOURCE_URL);

            if (!response.ok) {
                throw new Error(`Failed to load API collection: ${response.status} ${response.statusText}`);
            }

            const collection: unknown = await response.json();

            return parsePostmanCollection(collection, VIVID_API_SOURCE_URL);
        },
        retry: 1,
        staleTime: 5 * 60 * 1000,
        throwOnError: false,
    });
};
