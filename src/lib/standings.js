import { standings } from '../content/standings.js';

const view = document.querySelector('#standings');
const find = selector => view.querySelector(selector);
const regionFilter = find('select');
function filterRows() {
  const rows = Array.from(find('tbody').rows);
  for (const row of rows) row.hidden = Boolean(regionFilter.value && row.dataset.region !== regionFilter.value);
  find('.empty').hidden = rows.some(row => !row.hidden);
}
regionFilter.addEventListener('change', filterRows);

export function renderStandings(track, text) {
  const vip = track === 'b';
  const key = vip ? 'vip' : 'ip';
  const rows = standings[key];
  const problems = vip ? 1 : 3;
  const heading = text.rankHeading.replace('{track}', key.toUpperCase());
  view.classList.toggle('vip', vip);
  find('.reactor').src = './src/assets/images/' + key + '-reactor.svg';
  find('h1').textContent = find('caption').textContent = heading;
  find('.stats span').textContent = text.rankCount.replace('{n}', rows.length);
  find('.stats span:last-child').textContent = vip ? text.rankOne : text.rankProblems.replace('{n}', problems);
  find('.note').textContent = vip ? text.rankVIPNote : text.rankIPNote;
  const problemLabels = Array.from({length:problems}, (_, i) => text.rankProblem.replace('{n}', i + 1));
  const header = find('thead tr');
  header.replaceChildren();
  for (const label of [text.rank, text.rankName, text.rankRegion, ...problemLabels, text.rankTotal]) {
    const th = document.createElement('th');
    th.scope = 'col';
    th.textContent = label;
    header.append(th);
  }
  const body = find('tbody');
  body.replaceChildren();
  for (const [rank, name, region, ...scores] of rows) {
    const row = body.insertRow();
    row.className = 'place-' + rank;
    row.dataset.region = region;
    const place = row.insertCell();
    place.className = 'rank';
    const number = document.createElement('b');
    number.textContent = String(rank).padStart(2, '0');
    place.append(number);
    if (rank <= 3) {
      const medal = document.createElement('span');
      medal.textContent = [text.rankGold, text.rankSilver, text.rankBronze][rank - 1];
      place.append(medal);
    }
    const participant = document.createElement('th');
    participant.scope = 'row';
    participant.textContent = name;
    row.append(participant);
    const campus = row.insertCell();
    campus.className = 'region';
    campus.textContent = text[region];
    scores.forEach((score, index) => {
      const cell = row.insertCell();
      const total = index === problems;
      cell.className = total ? 'total' : 'score';
      const label = document.createElement('small');
      label.textContent = total ? text.rankTotal : 'P' + (index + 1);
      cell.append(label, score);
    });
  }
  filterRows();
}
