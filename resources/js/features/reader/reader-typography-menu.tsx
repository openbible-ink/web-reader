import { TypographyChoice } from '@/features/reader/reader-ui';
import { type TypographyPreferences } from '@/features/reader/types';

interface ReaderTypographyMenuProps {
    typography: TypographyPreferences;
    updateTypography: <Key extends keyof TypographyPreferences>(
        key: Key,
        value: TypographyPreferences[Key],
    ) => void;
}

export default function ReaderTypographyMenu({
    typography,
    updateTypography,
}: ReaderTypographyMenuProps) {
    return (
        <section className="absolute top-full right-0 z-50 w-[min(20rem,calc(100vw-2rem))] rounded-2xl border border-stone-200 bg-[#fffdf9] p-5 font-sans text-stone-900 shadow-[0_20px_60px_rgba(41,37,36,0.2)] sm:top-12">
            <p className="sr-only">Reading appearance</p>
            <div className="grid gap-5">
                <TypographyChoice
                    label="Text size"
                    value={typography.fontSize}
                    options={[
                        {
                            value: 'small',
                            label: 'Small',
                        },
                        {
                            value: 'medium',
                            label: 'Medium',
                        },
                        {
                            value: 'large',
                            label: 'Large',
                        },
                    ]}
                    onChange={(value) => updateTypography('fontSize', value)}
                />
                <TypographyChoice
                    label="Line spacing"
                    value={typography.lineSpacing}
                    options={[
                        {
                            value: 'compact',
                            label: 'Compact',
                        },
                        {
                            value: 'comfortable',
                            label: 'Comfortable',
                        },
                        {
                            value: 'relaxed',
                            label: 'Relaxed',
                        },
                    ]}
                    onChange={(value) => updateTypography('lineSpacing', value)}
                />
            </div>
        </section>
    );
}
