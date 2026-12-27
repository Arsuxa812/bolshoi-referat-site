'use strict';
const $ = selector => document.querySelector(selector);
const theme = $('#theme');
function setTheme(dark) {
  document.documentElement.classList.toggle('dark', dark);
  theme.setAttribute('aria-pressed', String(dark));
}
setTheme(matchMedia('(prefers-color-scheme: dark)').matches);
theme.onclick = () => setTheme(!document.documentElement.classList.contains('dark'));

let order;
function calculate() {
  const item = $('input[name=type]:checked');
  const extra = $('#extra').checked;
  const price = Number(item.value) + (extra ? 390 : 0);
  const title = item.nextElementSibling.firstChild.textContent;
  const total = (item.value === '1499' ? 'от ' : '') +
    String(price).replace(/(\d)(\d{3})$/, '$1 $2') + ' ₽';
  $('#total').textContent = total;
  order = 'Здравствуйте! Мой заказ: ' + title +
    (extra ? ', презентация и речь на защиту' : '') + '. Итого ' + total + '.';
  $('#send').href = 'https://t.me/Projectreferat174_bot?text=' + encodeURIComponent(order);
  $('#status').textContent = '';
}
$('#order').onchange = calculate;
calculate();
$('#copy').onclick = async () => {
  try {
    await navigator.clipboard.writeText(order);
    $('#status').textContent = 'Расчёт скопирован';
  } catch {
    $('#status').textContent = order;
  }
};

const sections = [
  ['Введение', /введение/],
  ['Цель', /(?:основная |главная |основной |главной )?(?:целью|цель|цели)/],
  ['Задачи', /(?:основные |следующие )?(?:задачи|задачами|задача)/],
  ['Заключение', /заключение|выводы/],
  ['Список литературы', /список (?:использованн(?:ой|ых) )?(?:литературы|источников)|библиографический список/]
];
const draft = $('#draft');
function check() {
  const raw = draft.value;
  const input = raw.toLowerCase().replace(/ё/g, 'е');
  const length = Array.from(raw).length;
  $('#count').textContent = length.toLocaleString('ru') + ' зн.';
  $('#pages').textContent = '≈ ' + (length / 1800).toLocaleString('ru', {
    minimumFractionDigits: 1, maximumFractionDigits: 2
  }) + ' стр. А4';
  let score = 0;
  const lines = input.split(/[\n.!?;]+/).map(s =>
    s.trim().replace(/^[\d\s)•*-]+/,'').replace(/\s+/g,' '));
  $('#results').replaceChildren();
  for (const [label,pattern] of sections) {
    const re = new RegExp('^(?:' + pattern.source + ')(?![а-яa-z])');
    const found = lines.some(line => re.test(line));
    if (found) score += 16;
    const li = document.createElement('li');
    const status = document.createElement('span');
    status.textContent = found ? '✓ Есть' : 'Не найдено';
    if (found) li.className = 'found';
    li.append(label, status);
    $('#results').append(li);
  }
  const words = input.match(/[а-яa-z]+/g) || [];
  let note = 'Для оценки воды и повторов нужно хотя бы 30 слов.';
  if (words.length >= 30) {
    const counts = new Map();
    for (const word of words) {
      if (word.length >= 3 && !/^(это|что|как|или|для|при|под|над|без|его|она|они|так|все|уже|был|быть|чтобы|если)$/.test(word)) counts.set(word, (counts.get(word) || 0) + 1);
    }
    const repeats = [...counts].filter(([,n]) => n >= 3 && n / words.length >= .03)
      .sort((a,b) => b[1] - a[1]).slice(0,3)
      .map(([word,n]) => word.slice(0,35) + ' × ' + n);
    const filler = input.match(/(?<![а-я])(?:на сегодняшний день|в настоящее время|следует отметить|как известно|в целом|по сути|так сказать|в общем и целом)(?![а-я])/g) || [];
    if (!repeats.length) score += 10;
    if (!filler.length) score += 10;
    note = 'Вода: ' + (filler.length ? [...new Set(filler)].join(', ') : 'штампов не найдено') +
      '. Повторы: ' + (repeats.join(', ') || 'частых слов нет') + '.';
  }
  $('#style').textContent = note;
  $('#score').textContent = score + '/100';
  $('meter').value = score;
}
draft.oninput = check;
$('#sample').onclick = () => {
  draft.value = 'Введение\nКак известно, школьный двор летом сильно нагревается. В проекте мы выясним, где лучше поставить скамейки для отдыха.\nЦель работы: найти самые прохладные места у школы.\nЗадачи: измерить температуру в тени и на солнце, сравнить результаты утром и днём.';
  check();
};
$('#clear').onclick = () => { draft.value = ''; check(); draft.focus(); };
check();