export class SimpleTag {
  public label: string = '';
  public value: string = '';

  public static encode(value: string): string {
    return value.replace(/['"]/g, (char) => `&#${char.charCodeAt(0)};`);
  }
}
