import Link from '../../components/default/LocalizedLink';
import { useI18n } from '../../context/ContentContext';
import { blogText } from '../../blog/copy';

/** Shown in place of a page the CMS has hidden. */
export function MissingPage() { const { t, language, content } = useI18n(); return <div className="blog-page blog-status"><h1>{blogText(language, 'missing', {}, content)}</h1><Link to="/">{t('common.home')}</Link></div>; }
