import { type ReaderProps } from '@/features/reader/types';
import CustomSelect from '@/components/custom-select';
import { type OebVariantOptions } from '@open-bible/usfm-parser/oeb';

function PreferenceSelect({
    label,
    value,
    options,
    onChange,
}: {
    label: string;
    value: string;
    options: Array<{ value: string; label: string }>;
    onChange: (value: string) => void;
}) {
    return (
        <div className="grid gap-1.5 text-xs tracking-wide text-stone-500 uppercase">
            <span>{label}</span>
            <CustomSelect
                label={label}
                value={value}
                onChange={onChange}
                options={options}
                triggerClassName="rounded-lg text-sm tracking-normal normal-case"
            />
        </div>
    );
}

interface ReaderEditionPreferencesProps {
    edition: ReaderProps['edition'];
    preferences: OebVariantOptions;
    updatePreference: <Key extends keyof OebVariantOptions>(
        key: Key,
        value: OebVariantOptions[Key],
    ) => void;
}

export default function ReaderEditionPreferences({
    edition,
    preferences,
    updatePreference,
}: ReaderEditionPreferencesProps) {
    return (
        <section className="absolute top-10 right-0 z-50 w-[min(22rem,calc(100vw-2rem))] rounded-2xl border border-stone-200 bg-[#fffdf9] p-5 text-stone-900 shadow-[0_20px_60px_rgba(41,37,36,0.2)]">
            <div className="mb-5">
                <p className="font-serif text-xl font-semibold">
                    {edition.abbreviation} preferences
                </p>
                <p className="mt-1 text-xs text-stone-500">
                    Options supplied by {edition.name}
                </p>
            </div>
            <div className="grid gap-4">
                <PreferenceSelect
                    label="Spelling"
                    value={preferences.spelling ?? 'us'}
                    options={[
                        {
                            value: 'cth',
                            label: 'Commonwealth',
                        },
                        {
                            value: 'us',
                            label: 'American',
                        },
                    ]}
                    onChange={(value) =>
                        updatePreference('spelling', value as 'cth' | 'us')
                    }
                />
                <PreferenceSelect
                    label="Gender language"
                    value={preferences.gender ?? 'neut'}
                    options={[
                        {
                            value: 'neut',
                            label: 'Gender neutral',
                        },
                        {
                            value: 'masc',
                            label: 'Traditional masculine',
                        },
                    ]}
                    onChange={(value) =>
                        updatePreference('gender', value as 'neut' | 'masc')
                    }
                />
                <PreferenceSelect
                    label="Versification"
                    value={preferences.versification ?? 'nrsv'}
                    options={[
                        {
                            value: 'nrsv',
                            label: 'NRSV',
                        },
                        {
                            value: 'jps',
                            label: 'JPS',
                        },
                    ]}
                    onChange={(value) =>
                        updatePreference(
                            'versification',
                            value as 'nrsv' | 'jps',
                        )
                    }
                />
                <PreferenceSelect
                    label="Gehenna"
                    value={preferences.gehenna ?? 'gehenna'}
                    options={[
                        {
                            value: 'gehenna',
                            label: 'Gehenna',
                        },
                        {
                            value: 'pit',
                            label: 'The Pit',
                        },
                    ]}
                    onChange={(value) =>
                        updatePreference('gehenna', value as 'gehenna' | 'pit')
                    }
                />
                <PreferenceSelect
                    label="Ioudaioi"
                    value={preferences.ioudaioi ?? 'ioudaioi'}
                    options={[
                        {
                            value: 'ioudaioi',
                            label: 'Contextual',
                        },
                        {
                            value: 'jew',
                            label: 'The Jews',
                        },
                    ]}
                    onChange={(value) =>
                        updatePreference(
                            'ioudaioi',
                            value as 'ioudaioi' | 'jew',
                        )
                    }
                />
            </div>
        </section>
    );
}
