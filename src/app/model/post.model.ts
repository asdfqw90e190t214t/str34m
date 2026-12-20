export type PostRating = 'explicit' | 'questionable';

export type TagInfo = { count: number; type: string; tag: string };

// noinspection JSUnusedGlobalSymbols
export class Post {
  private static readonly domParser = new DOMParser();
  private static readonly decoder = document.createElement('textarea');

  private static decodeText(str: string) {
    return Post.domParser.parseFromString(str, 'text/html').documentElement.textContent;
  }

  public preview_url: string = '';
  public sample_url: string = '';
  public file_url: string = '';
  public change: number = 0;
  public id: number = 0;
  public owner: string = '';
  public rating: PostRating = 'explicit';
  public sample_height: number = 0;
  public sample_width: number = 0;
  public tags: string = '';
  public width: number = 0;
  public height: number = 0;
  public tag_info: TagInfo[] = [];

  public get calculatedDimensions() {
    const maxWidth =
      (window.innerWidth -
        parseFloat(
          getComputedStyle(document.documentElement).getPropertyValue('--sidebar-width'),
        )) *
      0.6;

    const maxHeight = window.innerHeight * 0.6;
    const scale = Math.min(1, maxWidth / this.width, maxHeight / this.height);

    return {
      width: this.width * scale,
      height: this.height * scale,
    };
  }

  public get isTall() {
    return this.width * 3.5 < this.height;
  }

  public static from(obj: unknown): Post {
    const post = Object.assign(new Post(), obj);
    post.tag_info.sort((a, b) => a.tag.localeCompare(b.tag));
    post.tag_info.sort((a, b) => a.type.localeCompare(b.type));
    post.tag_info = post.tag_info.map((tag) => {
      tag.tag = Post.decode(tag.tag);
      return tag;
    });
    return post;
  }

  public static decode(value: string): string {
    this.decoder.innerHTML = value;
    return this.decoder.value;
  }
}
