import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render } from 'vitest-browser-svelte'
import { userEvent } from '@testing-library/user-event'
import { tick } from 'svelte';
import Page from './+page.svelte';
import initForm from '$lib/data/init.json';
import { zodClient } from 'sveltekit-superforms/adapters';
import * as superforms from 'sveltekit-superforms';
import * as formsnap from 'formsnap';

const validateForm = (formData) => {
	const errors = {};

	if (!formData.username.trim()) {
		errors.username = '姓名不能为空';
	}

	if (!formData.gender.trim()) {
		errors.gender = '请选择性别';
	}

	if (!formData.occupation.trim()) {
		errors.occupation = '请选择您的职业';
	}

	if (!formData.deviceType.trim()) {
		errors.deviceType = '请选择您常用的设备类型';
	}

	if (formData.hasUsed === 'true' && formData.moreQuestion.length === 0) {
		errors.moreQuestion = '是否有一些软件的使用经验';
	}

	return errors;
};

const getSelectedModules = (formData, moreQuestions) => {
	if (!formData.moreQuestion.length) return [];
	return formData.moreQuestion.map(item => moreQuestions[item]?.name).filter(Boolean);
};

// Mock moreQuestions
const mockMoreQuestions = {
	functionalRequirements: {
		name: '功能需求',
		questions: []
	},
	userExperienceAndInterface: {
		name: '用户体验与界面',
		questions: []
	}
};

// 模拟superForms
vi.mock('sveltekit-superforms', () => ({
	superForm: vi.fn(() => ({
		form: {
			subscribe: vi.fn((callback) => {
				callback({
					username: '',
					gender: '',
					occupation: '',
					deviceType: '',
					hasUsed: undefined,
					moreQuestion: [],
				});
				return { unsubscribe: vi.fn() };
			}),
		},
		errors: { subscribe: vi.fn(() => ({ unsubscribe: vi.fn() })) },
		validateForm: vi.fn(() => ({ valid: true })),
		enhance: vi.fn(() => () => ({ update: vi.fn() })),
		reset: vi.fn(),
	})),
	zodClient: vi.fn(),
}));

// Mock formsnap
vi.mock('formsnap', () => ({
	Field: vi.fn(({ children }) => ({ children })),
	Control: vi.fn(({ children }) => ({ children })),
	FieldErrors: vi.fn(() => ({})),
	Description: vi.fn(() => ({})),
}));

// Mock 表单
vi.mock('$lib/schemas/form', () => ({
	formSchema: {
		parse: vi.fn((data) => data),
		safeParse: vi.fn((data) => ({ success: true, data }))
	},
	genders: {
		male: '男性',
		female: '女性',
		secret: '保密'
	},
	occupations: {
		student: '学生',
		teacher: '教师',
		employee: '企业员工',
		other: '其他'
	},
	deviceTypes: {
		pc: 'PC',
		mobilePhone: '手机',
		tablet: '平板'
	},
	moreQuestions: {
		functionalRequirements: {
			name: '功能需求',
			questions: [
				{
					title: '您最关注哪个功能？',
					answerList: {
						a: '功能A',
						b: '功能B',
						c: '功能C'
					}
				}
			]
		}
	}
}));

// Mock UI组件
vi.mock('$lib/components/ui/input/index.js', () => ({}));
vi.mock('$lib/components/ui/radio-group/index.js', () => ({}));
vi.mock('$lib/components/ui/select/index.js', () => ({}));
// vi.mock('$lib/components/ui/progress/index.js', () => ({}));
vi.mock('$lib/components/ui/checkbox/index.js', () => ({}));
vi.mock('$lib/components/ui/label/index.js', () => ({}));
vi.mock('$lib/components/ui/button/index.js', () => ({}));
vi.mock('$lib/components/ui/dialog/index.js', () => ({}));

// Mock PDF库
vi.mock('jspdf', () => ({
	default: vi.fn().mockImplementation(() => ({
		text: vi.fn(),
		addImage: vi.fn(),
		save: vi.fn()
	}))
}));

vi.mock('html2canvas-pro', () => ({
	default: vi.fn().mockResolvedValue({
		toDataURL: () => 'data:image/png;base64,...'
	})
}));

// Mock 消息模块
vi.mock('$lib/paraglide/messages.js', () => ({
	m: {
		genderEmpty: () => '请选择性别',
		occupationEmpty: () => '请选择职业',
		deviceTypeEmpty: () => '请选择设备类型',
		unanswered: () => '未答:',
		answered: () => '已答:',
		total: () => '/总:',
		username: () => '姓名',
		gender: () => '性别',
		occupationLabel: () => '职业',
		deviceTypeLabel: () => '设备类型',
		usingSoftwareLabel: () => '是否使用过相关软件',
		yes: () => '是',
		no: () => '否',
		moduleLabel: () => '感兴趣的模块',
		empty: () => '无',
		UnableFindContentToExport: () => '无法找到要导出的内容',
		generatPDF_Fail: () => 'PDF生成失败',
		title: () => '表单',
		report: () => '报告',
		anonymous: () => '匿名',
		notFilled: () => '未填写',
		notSelect: () => '未选择',
		moreContentAnswered: () => '额外答题内容',
		salutation: () => '你好',
		preface: () => '请填写以下表单',
		generatPDF: () => '生成PDF',
	},
}));

describe('表单业务逻辑', () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	it('返回正确的初始表单数据', () => {
		const formData = initForm;

		expect(formData).toHaveProperty('username', '');
		expect(formData).toHaveProperty('gender', '');
		expect(formData).toHaveProperty('occupation', '');
		expect(formData).toHaveProperty('deviceType', '');
		expect(formData).toHaveProperty('hasUsed', '');
		expect(Array.isArray(formData.moreQuestion)).toBe(true);
		expect(formData.moreQuestion.length).toBe(0);
	});

	it('验证必填字段', () => {
		const formData = initForm;
		const errors = validateForm(formData);

		expect(errors).toHaveProperty('username');
		expect(errors).toHaveProperty('gender');
		expect(errors).toHaveProperty('occupation');
		expect(errors).toHaveProperty('deviceType');
	});

	it('当使用过软件但未选择模块时应该报错', () => {
		const formData = {
			...initForm,
			username: '李四',
			gender: 'male',
			occupation: 'employee',
			deviceType: 'mobilePhone',
			hasUsed: 'true',
			moreQuestion: []
		};

		const errors = validateForm(formData);
		expect(errors).toHaveProperty('moreQuestion');
	});

	it('有效表单返回空错误对象', () => {
		const formData = {
			...initForm,
			username: '张三',
			gender: 'male',
			occupation: 'employee',
			deviceType: 'PC',
			hasUsed: 'false'
		};

		const errors = validateForm(formData);
		expect(Object.keys(errors).length).toBe(0);
	});
});
describe('页面组件', () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	it('组件正常渲染', () => {
		const { component, getByText } = render(Page);
		// 验证基础组件存在
		expect(getByText('姓名')).toBeTruthy();
		expect(getByText('性别')).toBeTruthy();
		expect(getByText('职业')).toBeTruthy();
		expect(getByText('设备类型')).toBeTruthy();
		expect(getByText('是否有软件使用经验')).toBeTruthy();
		expect(getByText('Reset')).toBeTruthy();
		expect(getByText('Submit')).toBeTruthy();

	});

	it('Input：输入姓名', async () => {
		const { getByLabelText } = render(Page);
		const nameInput = getByLabelText(/姓名/i);
		const user = userEvent.setup({ delay: 10 });
		await user.type(nameInput, '张三');
	});

	it('Select下拉：性别选择', async () => {
		const { getByText } = render(Page);
		await expect(getByText('性别*')).toBeTruthy();
	});

	it('Select下拉：选择职业', async () => {
		const { getByText } = render(Page);
		const user = userEvent.setup({ delay: 10 });
		const occupationTrigger = getByText('请选择职业');
		await user.click(occupationTrigger);
		const studentOption = getByText('学生');
		await user.click(studentOption);
	});
});
describe('复选框：请选择您感兴趣的内容', () => {
	it('返回已选择的模块名称', () => {
		const formData = {
			moreQuestion: ['functionalRequirements', 'userExperienceAndInterface']
		};

		const modules = getSelectedModules(formData, mockMoreQuestions);
		expect(modules).toEqual(['功能需求', '用户体验与界面']);
	});

	it('当没有选择模块时返回空数组', () => {
		const formData = { moreQuestion: [] };
		const modules = getSelectedModules(formData, mockMoreQuestions);
		expect(modules).toEqual([]);
	});
});