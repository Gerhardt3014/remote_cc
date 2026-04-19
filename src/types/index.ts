export interface UserRow {
  id: string;
  username: string;
  password: string;
  api_key_enc: string | null;
  api_key_iv: string | null;
  api_key_tag: string | null;
  api_url: string | null;
  has_api_key: number;
  created_at: string;
}
