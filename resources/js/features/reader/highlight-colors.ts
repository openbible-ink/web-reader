import type { HighlightColor } from './types';

export const highlightColors: Array<{
    value: HighlightColor;
    label: string;
    className: string;
}> = [
    { value: 'yellow', label: 'Golden yellow', className: 'bg-[#e8c968]' },
    { value: 'green', label: 'Sage green', className: 'bg-[#9fbd92]' },
    { value: 'blue', label: 'Soft blue', className: 'bg-[#91b8cb]' },
    { value: 'rose', label: 'Dusty rose', className: 'bg-[#d8a0a0]' },
];
