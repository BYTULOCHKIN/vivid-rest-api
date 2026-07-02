import { createLazyFileRoute } from '@tanstack/react-router';
import Docs from '@/modules/Docs';

export const Route = createLazyFileRoute('/')({
    component: Docs,
});
