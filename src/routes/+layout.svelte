<script lang="ts">
	import { page } from '$app/state';
	//Paraglide是SvelteKit中一个现代化的国际化(i18n)解决方案，是SvelteKit官方推荐的i18n集成
	import {
		baseLocale,
		locales,
		localizeHref,
		setLocale,
		getLocale,
		extractLocaleFromNavigator
	} from '$lib/paraglide/runtime';
	import { m } from '$lib/paraglide/messages.js';
	import './layout.css';

	const { children } = $props();
	const currentLanguage = getLocale();
</script>

<header class="flex h-16 shrink-0 items-center justify-center bg-white">
	<div class="title flex-auto text-center text-2xl">{m.title()}</div>
	<div class="lang w-15 flex-none pr-5 text-sm">
		{#if baseLocale === 'zh' || currentLanguage === 'zh'}
			<a
				href="about:blank"
				onclick={(event) => {
					setLocale('en');
					event.preventDefault();
				}}
				class="float-right">EN</a
			>
		{:else if baseLocale === 'en' || currentLanguage === 'en'}
			<a
				href="about:blank"
				onclick={(event) => {
					setLocale('zh');
					event.preventDefault();
				}}
				class="float-right">中文</a
			>
		{/if}
	</div>
</header>
{@render children()}
<footer class="flex h-10 shrink-0 items-center justify-center text-xs">© 2026 Yixian Bin</footer>
