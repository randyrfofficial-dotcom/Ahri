// Adaptador para Supabase Edge Functions.
// No conectar ni desplegar hasta que Randy autorice usar Supabase.
// Los secretos se configuran en Supabase: SEA_LION_API_KEY,
// LANGSEARCH_API_KEY, AHRI_ACCESS_TOKEN y ALLOWED_ORIGINS.
// @ts-ignore: módulo JS compartido con Deno Deploy.
import { handleRequest } from '../../../backend/main.mjs';

Deno.serve(handleRequest);
