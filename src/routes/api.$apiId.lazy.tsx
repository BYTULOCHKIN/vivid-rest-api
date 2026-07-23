import { createLazyFileRoute } from '@tanstack/react-router';
import Docs from '@/modules/Docs';
import { getApiDefinitionById } from '@/modules/Docs/constants';
import s from '@/modules/Docs/style.module.css';

const API_CATALOG_HREF = import.meta.env.BASE_URL;

const ApiDocsRoute: React.FC = () => {
    const { apiId } = Route.useParams();
    const apiDefinition = getApiDefinitionById(apiId);

    if (!apiDefinition) {
        return (
            <main className={s.statusShell}>
                <section className={s.statusCard}>
                    <span className={s.brandMark}>V</span>
                    <h1>API collection not found</h1>
                    <p>The requested API collection is not configured in this documentation app.</p>
                    <a href={API_CATALOG_HREF}>Open API catalog</a>
                </section>
            </main>
        );
    }

    return <Docs apiDefinition={apiDefinition} />;
};

export const Route = createLazyFileRoute('/api/$apiId')({
    component: ApiDocsRoute,
});
