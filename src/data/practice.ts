import type { QuizQuestion } from '../types';

// Topic practice, independent of the plot of a particular episode.
type Entry = [string, string, string, string];
const words: Entry[] = [
  ['rabbit', '兔子', '狐狸', '小猫'], ['garden', '花园', '学校', '湖泊'],
  ['carrot', '胡萝卜', '苹果', '牛奶'], ['tree', '树', '云', '小溪'],
  ['run', '跑', '坐', '睡觉'], ['home', '家', '河流', '月亮'],
  ['little', '小的', '长的', '高的'], ['friend', '朋友', '玩具', '果汁'],
  ['jump', '跳', '听', '画画'], ['forest', '森林', '石头', '沙滩'],
  ['happy', '开心的', '生气的', '难过的'], ['flower', '花', '书', '小鸟'],
];
const drawing: Entry[] = [
  ['先画草稿，怎样更方便修改？', '轻轻下笔', '用力描黑', '直接涂满'],
  ['想画雨丝，可以重复画什么？', '短斜线', '大圆圈', '五角星'],
  ['画一棵树，哪一部分连着树枝和树根？', '树干', '花瓣', '果实'],
  ['画近处和远处一样大的花盆，哪个看起来更小？', '远处的', '近处的', '一样大'],
  ['想让水彩的颜色变浅，可以试着加一点什么？', '清水', '黑颜料', '沙子'],
  ['画圆圆的车轮，先画什么形状？', '圆形', '三角形', '正方形'],
  ['哪种线适合画海浪？', '波浪线', '竖直线', '水平直线'],
  ['用红色和黄色颜料混合，通常会得到什么颜色？', '橙色', '蓝色', '紫色'],
  ['画小狗的毛，用哪种笔画更像？', '短短的细线', '一个方块', '一个大圆'],
  ['画房子时，什么形状适合做尖屋顶？', '三角形', '圆形', '椭圆形'],
  ['想画出柔软的云朵，可以用什么线？', '连续的弧线', '一条直线', '一排尖角'],
  ['阳光从左边照来，球的影子通常在哪边？', '右边', '左边', '正上方'],
];
const finnish: Entry[] = [
  ['punainen', '红色', '黄色', '绿色'], ['sininen', '蓝色', '红色', '白色'],
  ['vihreä', '绿色', '黄色', '蓝色'], ['keltainen', '黄色', '白色', '紫色'],
  ['valkoinen', '白色', '黑色', '红色'], ['musta', '黑色', '橙色', '黄色'],
  ['kissa', '猫', '小鸟', '兔子'], ['koira', '狗', '猫', '鱼'],
  ['puu', '树', '海', '天空'], ['kukka', '花', '叶子', '雪'],
  ['aurinko', '太阳', '月亮', '星星'], ['tähti', '星星', '雨', '风'],
];

export function practice(course: string, index: number, categoryId: string): QuizQuestion[] {
  const english = categoryId === 'english';
  const offset = course === 'course-cutiemelon' ? 8 : 0;
  return [english ? words : drawing, finnish, english ? words : drawing].map((bank, i) => {
    const n = (index + offset + (i === 2 ? 5 + Math.floor(index / bank.length) % 5 : 0)) % bank.length;
    const [key, answer, a, b] = bank[n]!;
    const language = bank === words ? '英语' : bank === finnish ? '芬兰语' : '';
    const options = [a, b];
    const answerIndex = (index * 2 + i + Math.floor(index / 3)) % 3;
    options.splice(answerIndex, 0, answer);
    return {
      id: `${course}-${index}-${i}-${n}`, type: 'single',
      prompt: language ? `${language}里的「${key}」是什么意思？` : key,
      options, answerIndex, explanation: language ? `${key} 的意思是「${answer}」。` : `画一画试试：${answer}。`,
    };
  });
}
