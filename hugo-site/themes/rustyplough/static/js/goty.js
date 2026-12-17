// Goal of the Year: watch each goal, then vote. The tally stays private.
(function () {
  const API = '/api/2026goty';
  const $ = (id) => document.getElementById(id);
  const form = $('goty-form');
  const cards = [...form.querySelectorAll('.goty-card')];
  const back = $('goty-back');
  const next = $('goty-next');
  const submit = $('goty-submit');
  const intro = $('goty-intro-text');
  const message = $('goty-message');
  const thanks = $('goty-thanks');
  let step = 0; // cards.length means the ballot

  async function api(options) {
    const res = await fetch(API, options);
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Request failed');
    return data;
  }

  function showStep() {
    const ballot = step === cards.length;
    form.classList.toggle('goty-ballot', ballot);
    cards.forEach((card, i) => {
      card.querySelector('video').pause();
      card.hidden = !ballot && i !== step;
      card.querySelector('.goty-pick').hidden = !ballot;
    });
    back.hidden = ballot;
    next.hidden = ballot;
    submit.hidden = !ballot;
    back.disabled = step === 0;
    next.textContent = step === cards.length - 1 ? 'Go vote' : 'Next goal';
    intro.textContent = ballot
      ? 'Pick your favorite. You can rewatch any goal first. Your vote is final.'
      : `Goal ${step + 1} of ${cards.length}. Watch them all, then vote for your favorite.`;
  }

  function goTo(newStep) {
    step = newStep;
    showStep();
    $('goty').scrollIntoView({ block: 'start' });
  }

  function showThanks(status) {
    form.hidden = true;
    cards.forEach((card) => card.querySelector('video').pause());
    const mine = cards.find((card) => card.dataset.goal === status.mine);
    $('goty-mine').textContent = mine ? mine.dataset.title : '';
    intro.textContent = '';
    thanks.hidden = false;
  }

  back.addEventListener('click', () => goTo(step - 1));
  next.addEventListener('click', () => goTo(step + 1));
  form.addEventListener('change', () => { submit.disabled = false; });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const goal = new FormData(form).get('goal');
    if (step !== cards.length || !goal) return;
    submit.disabled = true;
    message.textContent = '';
    try {
      showThanks(await api({
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ goal }),
      }));
      $('goty').scrollIntoView({ block: 'start' });
    } catch (err) {
      message.textContent = err instanceof SyntaxError || err instanceof TypeError
        ? 'Your vote could not be saved. Please try again.'
        : err.message;
      submit.disabled = false;
    }
  });

  api()
    .then((status) => {
      if (status.voted) return showThanks(status);
      if (status.closed) {
        intro.textContent = 'Voting is closed. Thanks to everyone who voted!';
        return;
      }
      form.hidden = false;
      showStep();
    })
    .catch(() => { intro.textContent = 'Voting is not available right now. Please try again in a few minutes.'; });
})();
