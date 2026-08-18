/**
 * UTF-8 문자열을 base64로 만든다.
 * btoa는 Latin-1만 받으므로 바이트 단위로 풀어서 넘긴다.
 */
export function encodeContent(text: string): string {
  const bytes = new TextEncoder().encode(text)
  let binary = ''
  for (const b of bytes) binary += String.fromCharCode(b)
  return btoa(binary)
}

/**
 * base64를 UTF-8 문자열로 되돌린다.
 * GitHub API는 60자마다 줄바꿈을 넣어 주므로 공백을 먼저 걷어낸다.
 */
export function decodeContent(base64: string): string {
  const binary = atob(base64.replace(/\s/g, ''))
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0))
  return new TextDecoder().decode(bytes)
}
