export class SimpleTag {
  public label: string = '';
  public value: string = '';

  public static parse(value: string): SimpleTag {
    const json = JSON.parse(value);

    if (json.label === undefined || json.value === undefined) {
      throw new TypeError(`Invalid tag: ${value}. Expected {label: string, value: string}`);
    }

    return {
      label: json.label,
      value: json.value,
    };
  }

  public static encode(value: string): string {
    return value.replace(/['"]/g, (char) => `&#${char.charCodeAt(0)};`);
  }
}
