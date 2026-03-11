import { z } from "zod";
import { m } from '$lib/paraglide/messages.js';

/**
 * 生成子问题列表
 * @param mNumer 模块key，默认1
 * @param qTolal 问题总数，默认3
 * @param oTolal 选项总数，默认5
 * @returns 
 */
const generatSubQuestionList = function (mNumer = 1, qTolal = 3, oTolal = 5) {
    let arr = [];
    for (let key = 1; key <= qTolal; key++) {
        let temp = { title: m[`module${mNumer}_${key}_name`]() };
        let answerList = {}; let keyNumber = 5;
        for (let k = 1; k <= oTolal; k++) {
            answerList[`Level${keyNumber}`] = m[`module${mNumer}_${key}_${k}_label${keyNumber}`]();
            keyNumber--;
        }
        temp.answerList = { ...answerList };
        arr.push(temp);
    }
    return arr;
}

//性别 
export const genders = {
    male: m.male(),
    female: m.female(),
    secret: m.secret()
} as const;

//职业
export const occupations = {
    student: m.student(),
    teacher: m.teacher(),
    employee: m.employee(),
    other: m.other()
} as const;

//设备类型
export const deviceTypes = {
    pc: m.pc(),
    mobilePhone: m.mobilePhone(),
    tablet: m.tablet()
} as const;

//可选问题
export const moreQuestions = {
    functionalRequirements: {
        name: m.module1(),
        questions: generatSubQuestionList()
    },
    userExperienceAndInterface: {
        name: m.module2(),
        questions: generatSubQuestionList(2)
    },
    securityAndPrivacy: {
        name: m.module3(),
        questions: generatSubQuestionList(3)
    },
    paymentWillingnessAndBusinessModel: {
        name: m.module4(),
        questions: generatSubQuestionList(4)
    },
    competitorSoftwareUsage: {
        name: m.module5(),
        questions: generatSubQuestionList(5)
    },
    others: {
        name: m.module6(),
        questions: generatSubQuestionList(6)
    }

} as const;

type Gender = keyof typeof genders;
type Occupation = keyof typeof occupations;
type DeviceType = keyof typeof deviceTypes;
type MoreQuestion = keyof typeof moreQuestions;

export const formSchema = z.object({
    username: z.string().min(1, m.nameStrMin()).max(20, m.nameStrMax()),
    gender: z.string().nonempty({ message: m.genderEmpty() }),
    occupation: z.string().nonempty({ message: m.occupationEmpty() }),
    deviceType: z.string().nonempty({ message: m.deviceTypeEmpty() }),
    hasUsed: z.boolean({ message: m.usingSoftwareEmpty() }),
    moreQuestion: z.array(z.string())
}).refine(
    (data) => {
        // 如果勾选"是否有一些软件的使用经验"，则 moreQuestion 必须有值
        if (data.hasUsed) {
            return !!data.moreQuestion && data.moreQuestion.length > 0;
        }
        // 如果未勾选，校验通过
        return true;
    },
    {
        message: m.moduleEmpty(),
        path: ["moreQuestion"],
    }
);

export type FormSchema = typeof formSchema;