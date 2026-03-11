<script>
	import * as RadioGroup from '$lib/components/ui/radio-group/index.ts';
	import * as Select from '$lib/components/ui/select/index.ts';
	import * as Dialog from '$lib/components/ui/dialog/index.js';
	import { m } from '$lib/paraglide/messages.js';
	import { Progress } from '$lib/components/ui/progress/index.ts';
	import { Field, Control, FieldErrors, Description } from 'formsnap';
	import { superForm } from 'sveltekit-superforms';
	import { zodClient } from 'sveltekit-superforms/adapters';
	import { formSchema, genders, occupations, deviceTypes, moreQuestions } from '$lib/schemas/form';
	import Button from '$lib/components/ui/button/button.svelte';
	import IconCheck from '@lucide/svelte/icons/check';
	import IconRotateCcw from '@lucide/svelte/icons/rotate-ccw';
	import Label from '$lib/components/ui/label/label.svelte';
	import Input from '$lib/components/ui/input/input.svelte';
	import Checkbox from '$lib/components/ui/checkbox/checkbox.svelte';
	import jsPDF from 'jspdf';
	import html2canvas from 'html2canvas-pro';
	import initForm from '$lib/data/init.json';

	let { data } = $props();
	// let cacheForm = $state({}); //缓存form数据
	let tmpMoreQuestionArr = new Set(); // 已选复选框存储器
	let openReviewDialog = $state(false); //模态框状态
	let elementToConvert; // PDF转换对象

	const form = superForm(initForm, {
		validators: zodClient(formSchema),
		SPA: true,
		resetForm: false
	});
	const { form: formData, errors, validateForm, enhance } = form;
	const { username, gender, occupation, deviceType, hasUsed, moreQuestion } = $formData;

	const selectedGenderLabel = $derived(
		$formData.gender ? genders[$formData.gender] : m.genderEmpty()
	);
	const selectedOccupationLabel = $derived(
		$formData.occupation ? occupations[$formData.occupation] : m.occupationEmpty()
	);
	const selectedDeviceTypeLabel = $derived(
		$formData.deviceType ? deviceTypes[$formData.deviceType] : m.deviceTypeEmpty()
	);
	// const setCacheForm = function (formData = {}) {
	// 	cacheForm = formData;
	// };

	// 必答题（5个必答：姓名、性别、职业、设备类型、是否有一些软件的使用经验）
	const baseQuestionCount = 5;

	// 额外题：根据感兴趣选中的模块动态计算
	const extraQuestionCount = $derived.by(() => {
		let count = 0;
		$formData.moreQuestion?.forEach((moduleKey) => {
			if (moreQuestions[moduleKey]?.questions) {
				count += moreQuestions[moduleKey].questions.length;
			}
		});
		return count;
	});

	// 总题数 = 必答题 + 额外题
	const progressTotal = $derived(baseQuestionCount + extraQuestionCount);

	// 已答题：实时统计已答的题目
	const progressCurrent = $derived.by(() => {
		let count = 0;

		if ($formData.username?.trim()) count++;
		if ($formData.gender?.trim()) count++;
		if ($formData.occupation?.trim()) count++;
		if ($formData.deviceType?.trim()) count++;
		if ($formData.hasUsed !== undefined && $formData.hasUsed !== '') count++;

		// 额外题已答数量
		$formData.moreQuestion?.forEach((moduleKey) => {
			if (moreQuestions[moduleKey]?.questions) {
				moreQuestions[moduleKey].questions.forEach((qitem, qKey) => {
					const fieldName = `${moduleKey}_${qKey + 1}`;
					if ($formData[fieldName]?.trim()) count++;
				});
			}
		});
		return count;
	});

	// 进度百分比
	const progressPercent = $derived(
		progressTotal > 0 ? Math.round((progressCurrent / progressTotal) * 100) : 0
	);
	// 处理复选框
	const handleCheckbox = function (moduleKey, checked) {
		checked && tmpMoreQuestionArr.add(moduleKey);
		!checked && tmpMoreQuestionArr.delete(moduleKey);
		if (!checked) {
			$formData[moduleKey + '_1'] = '';
			$formData[moduleKey + '_2'] = '';
			$formData[moduleKey + '_3'] = '';
		}
		let tmpQuestionArray = [...tmpMoreQuestionArr];
		let orginQuestionArray = Object.keys(moreQuestions);
		// 根据原数组，对已选项进行排序, 防止生成的题目位置错乱
		tmpQuestionArray.sort((a, b) => orginQuestionArray.indexOf(a) - orginQuestionArray.indexOf(b));
		$formData.moreQuestion = tmpQuestionArray;
	};

	// submit时处理表单交互
	async function handleFormData() {
		const result = await validateForm($formData);

		if (result.valid) {
			console.log($formData);
			// setCacheForm($formData);
			setDialogOpen(true);
		}
	}

	// 获取模态框开关状态
	function getDialogOpen() {
		return openReviewDialog;
	}

	// 设置模态框开关状态
	function setDialogOpen(newOpen = false) {
		openReviewDialog = newOpen;
	}

	// 处理Review的时候对额外题进行回显
	function handlemoreQuestionReview() {
		let reviewHtml = '';
		const { moreQuestion: selectedModules } = $formData;

		if (!Array.isArray(selectedModules) || selectedModules.length === 0) {
			return reviewHtml;
		}

		selectedModules.forEach((moduleKey) => {
			const moduleData = moreQuestions[moduleKey];

			if (!moduleData) return;
			// 模块标题
			reviewHtml += `<dt class="bg-gray-200 p-1">${moduleData.name}</dt>`;
			// 标记是否有答案
			let hasValidAnswer = false;

			moduleData.questions.forEach((question, questionIndex) => {
				const questionNumber = questionIndex + 1;
				// 答案
				const answerKey = `${moduleKey}_${questionNumber}`;
				const answer = $formData[answerKey];

				if (!answer || answer.length === 0) return;
				hasValidAnswer = true;
				reviewHtml += `<dd class="mt-2 ml-2">
                    <p>·${question.title}</p>
                    <p class="ml-6">${question.answerList[answer] || '未答'}</p>
                </dd>`;
			});

			// 如果当前模块没有选择答案，显示空
			if (!hasValidAnswer) reviewHtml += `<dd class="mt-2 ml-2">${m.empty()}</dd>`;
		});

		return reviewHtml;
	}

	// 生成PDF
	async function generatPDF() {
		if (!elementToConvert) {
			alert(m.UnableFindContentToExport());
			return;
		}

		try {
			// 将Review框的内容转换为canvas
			const canvas = await html2canvas(elementToConvert, {
				scale: 2,
				useCORS: true,
				logging: false
			});
			// 创建PDF
			const pdf = new jsPDF({
				orientation: 'portrait',
				unit: 'mm',
				format: 'a4'
			});

			const pageWidth = 210; // A4宽度(mm)
			const pageHeight = 297; // A4高度(mm)
			const margin = 0;
			const imgWidth = pageWidth - margin * 2;
			const imgHeight = (canvas.height * imgWidth) / canvas.width;
			const imgData = canvas.toDataURL('image/png'); // 获取canvas图片数据

			// 可分页数
			let totalPages = Math.ceil(imgHeight / (pageHeight - margin * 2));
			let currentHeight = 0;

			// 分页添加图片到PDF
			for (let i = 0; i < totalPages; i++) {
				if (i > 0) {
					pdf.addPage();
				}
				const yOffset = -((pageHeight - margin * 2) * i);
				// 添加图片到当前页
				pdf.addImage(imgData, 'PNG', margin, margin + yOffset, imgWidth, imgHeight);
			}

			pdf.save(`${m.title()}_${m.report()}_${$formData.username || m.anonymous()}.pdf`);
			// 重置moreQuestion
			$formData.moreQuestion = [];
			// 重置表单
			form.reset();
			// 成功生成，隐藏模态框
			setDialogOpen(false);
		} catch (error) {
			console.error(m.generatPDF_Fail(), error);
			alert(m.generatPDF_Fail());
		}
	}
</script>

<div class="mb-1">
	<div class="w-full">
		<Progress value={progressPercent} max={100} class="h-1 w-full rounded-none" />
	</div>
	<div class="mt-1 flex w-full items-baseline justify-end">
		<div class="mr-2 text-xs text-gray-600">
			{m.unanswered()}
			<span class="font-bold">{progressTotal - progressCurrent}</span>
			{m.answered()}{progressCurrent}{m.total()}{progressTotal}
		</div>
		<!-- 百分比 -->
		<!-- <div class="text-xs text-gray-500">
			{progressPercent}%
		</div> -->
	</div>
</div>
<form method="POST" use:enhance={{ resetForm: false }} class="flex-grow overflow-y-auto p-4 md:p-6">
	<p>{m.salutation()}</p>
	<p style="text-indent:32px">
		{m.preface()}
	</p>
	<!--名字 Input-->
	<Field {form} name="username">
		<Control>
			{#snippet children({ props })}
				<Label class="pt-6 pb-2">{m.username()}<span class="text-red-600">*</span></Label>
				<Input type="text" class="max-w-xs" {...props} bind:value={$formData.username} />
			{/snippet}
		</Control>
		<FieldErrors />
	</Field>
	<!--性别 Select-->
	<Label class="pt-6 pb-2">{m.gender()}<span class="text-red-600">*</span></Label>
	<Field {form} name="gender">
		<Control>
			{#snippet children({ props })}
				<Select.Root type="single" bind:value={$formData.gender} name={props.name}>
					<Select.Trigger class="w-auto min-w-[100px]" {...props}>
						{selectedGenderLabel}
					</Select.Trigger>
					<Select.Content>
						<Select.Group>
							{#each Object.entries(genders) as [value, label]}
								<Select.Item {value}>
									{label}
								</Select.Item>
							{/each}
						</Select.Group>
					</Select.Content>
				</Select.Root>
			{/snippet}
		</Control>
		<FieldErrors />
	</Field>
	<!--职业 Select-->
	<Label class="pt-6 pb-2">{m.occupationLabel()}<span class="text-red-600">*</span></Label>
	<Field {form} name="occupation">
		<Control>
			{#snippet children({ props })}
				<Select.Root type="single" bind:value={$formData.occupation} name={props.name}>
					<Select.Trigger class="w-auto min-w-[180px]" {...props}>
						{selectedOccupationLabel}
					</Select.Trigger>
					<Select.Content>
						<Select.Group>
							{#each Object.entries(occupations) as [value, label]}
								<Select.Item {value}>
									{label}
								</Select.Item>
							{/each}
						</Select.Group>
					</Select.Content>
				</Select.Root>
			{/snippet}
		</Control>
		<FieldErrors style="color:red" />
	</Field>
	<!--设备类型 Select-->
	<Label class="pt-6 pb-2">{m.deviceTypeLabel()}<span class="text-red-600">*</span></Label>
	<Field {form} name="deviceType">
		<Control>
			{#snippet children({ props })}
				<Select.Root type="single" bind:value={$formData.deviceType} name={props.name}>
					<Select.Trigger class="w-auto min-w-[180px]" {...props}>
						{selectedDeviceTypeLabel}
					</Select.Trigger>
					<Select.Content>
						<Select.Group>
							{#each Object.entries(deviceTypes) as [value, label]}
								<Select.Item {value}>
									{label}
								</Select.Item>
							{/each}
						</Select.Group>
					</Select.Content>
				</Select.Root>
			{/snippet}
		</Control>
		<FieldErrors />
	</Field>
	<!--是否有一些软件的使用经验 Radio-->
	<Field {form} name="hasUsed">
		<Control>
			{#snippet children({ props })}
				<Label class="pt-6 pb-2">{m.usingSoftwareLabel()}<span class="text-red-600">*</span></Label>
				<RadioGroup.Root
					class="flex"
					bind:value={$formData.hasUsed}
					onclick={(target) => {
						target.stopPropagation();
						//重置moreQuestion
						$formData.moreQuestion = [];
					}}
				>
					<div class="flex items-center space-x-2">
						<RadioGroup.Item value={true} id="yesUsed" />
						<Label for="yesUsed">{m.yes()}</Label>
					</div>
					<div class="flex items-center space-x-2">
						<RadioGroup.Item value={false} id="noUsed" />
						<Label for="noUsed">{m.no()}</Label>
					</div>
				</RadioGroup.Root>
			{/snippet}
		</Control>
		<FieldErrors />
	</Field>
	<!--额外题 Checkbox-->
	{#if $formData.hasUsed}
		<Field {form} name="moreQuestion">
			<!-- {#snippet error(errorProps)} -->
			<Control>
				<Label class="pt-6 pb-2">{m.moduleLabel()}<span class="text-red-600">*</span></Label>
				<div class="flex flex-col gap-6">
					{#each Object.entries(moreQuestions) as [value, label]}
						<div class="flex items-center gap-3">
							<Checkbox
								id={value}
								// class={errorProps.error ? 'text-red-600' : ''}
								onCheckedChange={(checked) => {
									handleCheckbox(value, checked);
								}}
							/>
							<Label for={value}>{label.name}</Label>
						</div>
					{/each}
				</div>
			</Control>
			<!-- {/snippet} -->
			<FieldErrors class="moreQuestion" />
		</Field>
	{/if}
	<!--已选额外题 Radio-->
	{#if $formData.moreQuestion.length > 0}
		{#each $formData.moreQuestion as moduleItem, moduleKey}
			<div class="mt-2 rounded-lg bg-gray-50 p-6">
				<Label class="pt-3 pb-2">
					{moduleKey + 1}. {moreQuestions[moduleItem].name}
				</Label>
				{#each moreQuestions[moduleItem].questions as item, key}
					<Label class="pt-6 pb-2 pl-6">
						{moduleKey + 1}-{key + 1}. {item.title}
					</Label>
					<RadioGroup.Root class="flex pl-12" bind:value={$formData[moduleItem + '_' + (key + 1)]}>
						{#each Object.entries(item.answerList) as [value, label], k}
							<div class="flex items-center space-x-2 pr-6">
								<RadioGroup.Item
									{value}
									id={moduleItem + (moduleKey + 1) + '-' + (key + 1) + '-' + (k + 1)}
								/>
								<Label for={moduleItem + (moduleKey + 1) + '-' + (key + 1) + '-' + (k + 1)}>
									{label}
								</Label>
							</div>
						{/each}
					</RadioGroup.Root>
				{/each}
			</div>
		{/each}
	{/if}
	<!--按钮-->
	<div class="pt-10 text-center">
		<Button variant="outline" onclick={form.reset}><IconRotateCcw />Reset</Button>
		<Button type="submit" onclick={handleFormData}><IconCheck />Submit</Button>
	</div>
</form>
<!--模态框-->
<Dialog.Root bind:open={getDialogOpen, setDialogOpen}>
	<Dialog.Content>
		<Dialog.Header>
			<Dialog.Title>{m.report()}</Dialog.Title>
			<Dialog.Description>
				<div bind:this={elementToConvert} class="mt-4 rounded-lg bg-white p-4">
					<div class="space-y-4">
						<div class="flex justify-between">
							<span class="font-medium">{m.username()}:</span>
							<span>{$formData.username || m.notFilled()}</span>
						</div>
						<div class="flex justify-between">
							<span class="font-medium">{m.gender()}:</span>
							<span>{$formData.gender ? genders[$formData.gender] : m.notSelect()}</span>
						</div>
						<div class="flex justify-between">
							<span class="font-medium">{m.occupationLabel()}:</span>
							<span>{$formData.occupation ? occupations[$formData.occupation] : m.notSelect()}</span
							>
						</div>
						<div class="flex justify-between">
							<span class="font-medium">{m.deviceTypeLabel()}:</span>
							<span>{$formData.deviceType ? deviceTypes[$formData.deviceType] : m.notSelect()}</span
							>
						</div>
						<div class="flex justify-between">
							<span class="font-medium">{m.usingSoftwareLabel()}</span>
							<span
								>{$formData.hasUsed === true
									? m.yes()
									: $formData.hasUsed === false
										? m.no()
										: m.notSelect()}</span
							>
						</div>
						{#if $formData.moreQuestion.length > 0}
							<div>
								<span class="mb-2 block font-medium">{m.moreContentAnswered()}</span>
								<dl class="list-disc pl-2">
									{@html handlemoreQuestionReview()}
								</dl>
							</div>
						{/if}
					</div>
				</div>
			</Dialog.Description>
		</Dialog.Header>
		<Dialog.Footer class="items-center sm:justify-start">
			<Button type="submit" onclick={generatPDF}>{m.generatPDF()}</Button>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>
