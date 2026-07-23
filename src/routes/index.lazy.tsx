import { createLazyFileRoute } from '@tanstack/react-router';
import ApiCatalog from '@/modules/Docs/ApiCatalog';

export const Route = createLazyFileRoute('/')({
    component: ApiCatalog,
});
