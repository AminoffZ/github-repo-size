<script lang="ts">
  import { createEventDispatcher, onMount } from 'svelte';
  import { getToken } from '../shared';

  const dispatch = createEventDispatcher();
  let remaining = '...';

  async function testToken() {
    try {
      const token = await getToken();
      const res = await fetch('https://api.github.com/rate_limit', {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) {
        remaining = res.status === 401 ? 'Invalid token' : 'Unavailable';
        return;
      }
      remaining = String((await res.json()).rate.remaining);
      dispatch('tokenStatus', Boolean(token));
    } catch {
      remaining = 'Unavailable';
    }
  }

  async function signInWithGithub() {
    chrome.runtime.sendMessage({
      action: 'grs-authenticate',
      data: 'https://pyamttwvpgnenxtwmire.supabase.co/auth/v1/authorize?provider=github&redirect_to=https%3A%2F%2Faminoffz.github.io%2Fgithub-repo-size%2Fauth',
    });
  }

  onMount(() => { void testToken(); });
</script>

<div class="pb-1 flex justify-center items-center">
  <button
    on:click={signInWithGithub}
    class="rounded px-3 py-1 font-extrabold text-xl bg-ctp-crust"
    >Authenticate</button
  >
</div>
<div class="pb-3 text-center">Calls remaining: {remaining}</div>
