<script lang="ts">
  import Authenticator from './Authenticator.svelte';
  import Expander from './Expander.svelte';
  import PopupTitle from './PopupTitle.svelte';
  import TokenInput from './TokenInput.svelte';
  import TokenStatus from './TokenStatus.svelte';

  $: expanded = false;
  let tokenValid = false;
  let revision = 0;

  function toggleExpanded() {
    expanded = !expanded;
  }
</script>

<PopupTitle />
<TokenStatus {tokenValid} />
{#key revision}
  <Authenticator on:tokenStatus={(event) => (tokenValid = event.detail)} />
{/key}
<TokenInput {expanded} on:change={() => { tokenValid = false; revision++; }} />
<Expander {expanded} on:toggle={toggleExpanded} />
