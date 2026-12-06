const saoPauloDateTimeFormat = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23'
});

const localDateTimePattern = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2}):(\d{2})$/;
const localDatePattern = /^\d{4}-\d{2}-\d{2}$/;

const getDateTimeParts = (date: Date): Record<string, string> =>
    Object.fromEntries(
        saoPauloDateTimeFormat
            .formatToParts(date)
            .filter(part => part.type !== 'literal')
            .map(part => [part.type, part.value])
    );

export function formatSaoPauloDateTime(value: Date | string): string;
export function formatSaoPauloDateTime(value: null | undefined): null;
export function formatSaoPauloDateTime(value: Date | string | null | undefined): string | null;
export function formatSaoPauloDateTime(
    value: Date | string | null | undefined
): string | null {
    if (value === null || value === undefined)
        return null;

    if (typeof value === 'string'
        && (localDateTimePattern.test(value) || localDatePattern.test(value))) {
        return value;
    }

    const date = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(date.getTime()))
        throw new Error(`Invalid date value: ${value}`);

    const parts = getDateTimeParts(date);
    return `${parts.year}-${parts.month}-${parts.day} ${parts.hour}:${parts.minute}:${parts.second}`;
}

export function parseSaoPauloDateTime(value: Date | string): Date;
export function parseSaoPauloDateTime(value: null | undefined): null;
export function parseSaoPauloDateTime(value: Date | string | null | undefined): Date | null;
export function parseSaoPauloDateTime(value: Date | string | null | undefined): Date | null {
    if (value === null || value === undefined)
        return null;
    if (value instanceof Date)
        return value;

    const match = localDateTimePattern.exec(value);
    if (!match) {
        const date = new Date(value);
        if (Number.isNaN(date.getTime()))
            throw new Error(`Invalid date value: ${value}`);
        return date;
    }

    const [, year, month, day, hour, minute, second] = match;
    const desiredLocalTime = Date.UTC(
        Number(year),
        Number(month) - 1,
        Number(day),
        Number(hour),
        Number(minute),
        Number(second)
    );

    let timestamp = desiredLocalTime;
    for (let attempt = 0; attempt < 3; attempt++) {
        const parts = getDateTimeParts(new Date(timestamp));
        const actualLocalTime = Date.UTC(
            Number(parts.year),
            Number(parts.month) - 1,
            Number(parts.day),
            Number(parts.hour),
            Number(parts.minute),
            Number(parts.second)
        );
        const adjustment = desiredLocalTime - actualLocalTime;
        timestamp += adjustment;
        if (adjustment === 0)
            break;
    }

    return new Date(timestamp);
}
