import { createLazyFileRoute, Link } from '@tanstack/react-router';
import Docs from '@/modules/Docs';
import { getApiDefinitionById } from '@/modules/Docs/constants';
import s from '@/modules/Docs/style.module.css';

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
                    <Link to="/">Open API catalog</Link>
                </section>
            </main>
        );
    }

    return <Docs apiDefinition={apiDefinition} />;
};

export const Route = createLazyFileRoute('/api/$apiId')({
    component: ApiDocsRoute,
});
