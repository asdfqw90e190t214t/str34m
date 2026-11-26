export class RefreshPostEvent extends Event {
  constructor(
    public readonly top: number,
    public readonly behavior: ScrollBehavior,
  ) {
    super('refreshpost');
  }
}
