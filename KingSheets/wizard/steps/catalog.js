import {
  evaluateMeritPrerequisites,
  meritRatingToText,
  selectedMeritPoints,
} from '../logic.js';

export function renderMeritsStep(state, root, rerender) {
  const catalogEl = root.querySelector('#guided-merits-catalog');
  const selectedEl = root.querySelector('#guided-merits-selected');
  const totalEl = root.querySelector('#guided-merit-total');
  const searchEl = root.querySelector('#guided-merit-search');

  if (!catalogEl || !selectedEl || !totalEl || !searchEl) {
    return;
  }

  searchEl.value = state.meritSearch;
  searchEl.oninput = (event) => {
    state.meritSearch = String(event.target.value || '').toLowerCase();
    renderMeritsStep(state, root, rerender);
  };

  const spentPoints = selectedMeritPoints(state);
  const remainingPoints = 7 - spentPoints;
  totalEl.textContent = `Merit points spent: ${spentPoints} / 7 (remaining ${remainingPoints})`;
  totalEl.classList.toggle('is-capped', spentPoints === 7);
  totalEl.classList.toggle('is-invalid', spentPoints !== 7);

  const filteredCatalog = state.meritsCatalog.filter((merit) => {
    const haystack = `${merit.name} ${merit.description} ${merit.prerequisitesText} ${merit.book}`.toLowerCase();
    return !state.meritSearch || haystack.includes(state.meritSearch);
  });

  catalogEl.innerHTML = '';
  if (!state.meritsLoaded) {
    catalogEl.innerHTML = '<div class="guided-merits-empty">Loading merits…</div>';
  } else if (!filteredCatalog.length) {
    catalogEl.innerHTML = '<div class="guided-merits-empty">No merits match your search.</div>';
  } else {
    const table = document.createElement('table');
    table.className = 'guided-merits-table';
    table.innerHTML = `
      <thead>
        <tr>
          <th>Merit</th>
          <th>Rating</th>
          <th>Details</th>
          <th>Adjust</th>
        </tr>
      </thead>
    `;
    const body = document.createElement('tbody');

    filteredCatalog.forEach((merit) => {
      const ratingOptions = merit.ratingOptions;
      const minimumRating = ratingOptions[0] || 1;
      const selectedMerit = state.selectedMerits.find((selected) => selected.name === merit.name);
      const selectedRating = selectedMerit ? Number(selectedMerit.rating || minimumRating) : 0;
      const prerequisites = evaluateMeritPrerequisites(state, merit.prerequisites, merit.prerequisitesText);
      const ratingIndex = ratingOptions.indexOf(selectedRating);
      const hasSelection = Boolean(selectedMerit);
      const nextRating = !hasSelection
        ? minimumRating
        : (ratingIndex >= 0 && ratingIndex < ratingOptions.length - 1 ? ratingOptions[ratingIndex + 1] : null);
      const previousRating = hasSelection
        ? (ratingIndex > 0 ? ratingOptions[ratingIndex - 1] : 0)
        : null;
      const canAddOrIncrease = nextRating !== null && prerequisites.met;

      const row = document.createElement('tr');
      row.classList.toggle('is-unavailable', !prerequisites.met && !hasSelection);
      if (!prerequisites.met && !hasSelection) {
        row.title = prerequisites.reason;
      }

      const nameCell = document.createElement('td');
      nameCell.className = 'guided-merit-title-cell';
      const desktopName = document.createElement('span');
      desktopName.className = 'guided-merit-name-desktop';
      desktopName.textContent = merit.name;
      nameCell.appendChild(desktopName);

      const mobileToggle = document.createElement('button');
      mobileToggle.type = 'button';
      mobileToggle.className = 'guided-merit-mobile-toggle';
      mobileToggle.setAttribute('aria-expanded', 'false');
      mobileToggle.setAttribute('aria-label', `Show details for ${merit.name}`);
      mobileToggle.innerHTML = `<span>${merit.name} (${meritRatingToText(ratingOptions)})</span>`;

      const mobileExtra = document.createElement('div');
      mobileExtra.className = 'guided-merit-mobile-extra';
      if (merit.prerequisitesText) {
        const prereq = document.createElement('div');
        prereq.className = 'guided-merit-meta';
        prereq.textContent = `Prerequisites: ${merit.prerequisitesText}`;
        mobileExtra.appendChild(prereq);
      }
      if (merit.description) {
        const mobileDescription = document.createElement('p');
        mobileDescription.textContent = merit.description;
        mobileExtra.appendChild(mobileDescription);
      }
      mobileToggle.addEventListener('click', () => {
        const isOpen = mobileExtra.classList.toggle('is-open');
        mobileToggle.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
      });

      nameCell.appendChild(mobileToggle);
      nameCell.appendChild(mobileExtra);
      if (!prerequisites.met && !hasSelection) {
        nameCell.title = prerequisites.reason;
      }

      const ratingCell = document.createElement('td');
      ratingCell.textContent = meritRatingToText(ratingOptions);
      if (!prerequisites.met && !hasSelection) {
        ratingCell.title = prerequisites.reason;
      }

      const detailsCell = document.createElement('td');
      if (!prerequisites.met && !hasSelection) {
        detailsCell.title = prerequisites.reason;
      }
      if (merit.prerequisitesText) {
        const prereq = document.createElement('div');
        prereq.className = 'guided-merit-meta';
        prereq.textContent = `Prerequisites: ${merit.prerequisitesText}${prerequisites.enforceable === false ? ' (informational)' : ''}`;
        detailsCell.appendChild(prereq);
      }
      if (merit.description) {
        const description = document.createElement('p');
        description.className = 'guided-merit-description is-collapsed';
        description.textContent = merit.description;
        const expandButton = document.createElement('button');
        expandButton.type = 'button';
        expandButton.className = 'guided-merit-expand';
        expandButton.textContent = 'More';
        expandButton.hidden = true;
        expandButton.addEventListener('click', () => {
          const nowCollapsed = description.classList.toggle('is-collapsed');
          expandButton.textContent = nowCollapsed ? 'More' : 'Less';
        });
        detailsCell.appendChild(description);
        detailsCell.appendChild(expandButton);
      } else {
        detailsCell.textContent = '-';
      }

      const actionCell = document.createElement('td');
      const adjustWrap = document.createElement('div');
      adjustWrap.className = 'guided-merit-adjust';

      const removeButton = document.createElement('button');
      removeButton.type = 'button';
      removeButton.className = 'secondary guided-merit-step-button';
      removeButton.innerHTML = '<i class="fa-solid fa-minus" aria-hidden="true"></i>';
      removeButton.setAttribute('aria-label', hasSelection ? `Reduce or remove merit ${merit.name}` : `Merit ${merit.name} not selected`);
      removeButton.disabled = !hasSelection;
      removeButton.title = hasSelection && previousRating === 0
        ? 'Remove merit'
        : 'Lower merit rating';

      const currentRating = document.createElement('span');
      currentRating.className = 'guided-merit-current';
      currentRating.textContent = hasSelection ? String(selectedRating) : '-';

      const addButton = document.createElement('button');
      addButton.type = 'button';
      addButton.className = 'guided-merit-step-button';
      addButton.innerHTML = '<i class="fa-solid fa-plus" aria-hidden="true"></i>';
      addButton.setAttribute('aria-label', hasSelection ? `Increase merit ${merit.name}` : `Add merit ${merit.name}`);
      addButton.disabled = !canAddOrIncrease;
      addButton.title = hasSelection
        ? (nextRating === null ? 'Already at maximum rating' : 'Raise merit rating')
        : 'Add merit';
      if (!prerequisites.met) {
        addButton.title = prerequisites.reason;
      }

      removeButton.addEventListener('click', () => {
        const entryIndex = state.selectedMerits.findIndex((selected) => selected.name === merit.name);
        if (entryIndex < 0) {
          return;
        }
        const entry = state.selectedMerits[entryIndex];
        const current = Number(entry.rating || minimumRating);
        const currentIndex = ratingOptions.indexOf(current);
        if (currentIndex <= 0) {
          state.selectedMerits.splice(entryIndex, 1);
        } else {
          entry.rating = ratingOptions[currentIndex - 1];
        }
        rerender();
      });

      addButton.addEventListener('click', () => {
        if (!prerequisites.met) {
          return;
        }
        const entry = state.selectedMerits.find((selected) => selected.name === merit.name);
        if (!entry) {
          state.selectedMerits.push({
            name: merit.name,
            rating: minimumRating,
            ratingOptions,
            description: merit.description,
          });
          rerender();
          return;
        }

        const current = Number(entry.rating || minimumRating);
        const currentIndex = ratingOptions.indexOf(current);
        if (currentIndex < 0 || currentIndex >= ratingOptions.length - 1) {
          return;
        }
        const upgraded = ratingOptions[currentIndex + 1];
        entry.rating = upgraded;
        rerender();
      });

      adjustWrap.appendChild(removeButton);
      adjustWrap.appendChild(currentRating);
      adjustWrap.appendChild(addButton);
      actionCell.appendChild(adjustWrap);
      row.appendChild(nameCell);
      row.appendChild(ratingCell);
      row.appendChild(detailsCell);
      row.appendChild(actionCell);
      body.appendChild(row);
    });

    table.appendChild(body);
    catalogEl.appendChild(table);
    requestAnimationFrame(() => {
      table.querySelectorAll('.guided-merit-description').forEach((description) => {
        const expandButton = description.nextElementSibling;
        if (!expandButton || !expandButton.classList.contains('guided-merit-expand')) {
          return;
        }
        const isOverflowing = description.scrollHeight > description.clientHeight + 1;
        if (isOverflowing) {
          expandButton.hidden = false;
          description.classList.add('is-collapsed');
          expandButton.textContent = 'More';
        } else {
          expandButton.hidden = true;
          description.classList.remove('is-collapsed');
        }
      });
    });
  }

  selectedEl.innerHTML = '';
  if (!state.selectedMerits.length) {
    selectedEl.innerHTML = '<div class="guided-merit-card">No merits selected yet.</div>';
  } else {
    state.selectedMerits.forEach((selectedMerit, index) => {
      const ratingOptions = Array.isArray(selectedMerit.ratingOptions) && selectedMerit.ratingOptions.length
        ? selectedMerit.ratingOptions
        : [Number(selectedMerit.rating || 1)];
      const currentRating = Number(selectedMerit.rating || ratingOptions[0] || 1);
      const meritMeta = state.meritsCatalog.find((merit) => merit.name === selectedMerit.name);
      const meritDescription = selectedMerit.description || meritMeta?.description || '';

      const card = document.createElement('article');
      card.className = 'guided-merit-card';
      const body = document.createElement('div');
      body.className = 'guided-selected-merit-body';
      const leftColumn = document.createElement('div');
      leftColumn.className = 'guided-selected-merit-main';
      const topRow = document.createElement('div');
      topRow.className = 'guided-selected-merit-top';
      const title = document.createElement('h5');
      title.textContent = selectedMerit.name;
      const ratingValue = document.createElement('span');
      ratingValue.className = 'guided-selected-merit-rating';
      ratingValue.textContent = `Rating: ${currentRating}`;
      topRow.appendChild(title);
      topRow.appendChild(ratingValue);
      leftColumn.appendChild(topRow);
      if (meritDescription) {
        const description = document.createElement('p');
        description.textContent = meritDescription;
        leftColumn.appendChild(description);
      }
      const rightColumn = document.createElement('div');
      rightColumn.className = 'guided-selected-merit-trash-col';
      const removeButton = document.createElement('button');
      removeButton.type = 'button';
      removeButton.className = 'secondary guided-selected-merit-remove';
      removeButton.innerHTML = '<i class="fa-solid fa-trash" aria-hidden="true"></i>';
      removeButton.setAttribute('aria-label', `Remove merit ${selectedMerit.name}`);
      removeButton.addEventListener('click', () => {
        state.selectedMerits.splice(index, 1);
        rerender();
      });
      rightColumn.appendChild(removeButton);
      body.appendChild(leftColumn);
      body.appendChild(rightColumn);
      card.appendChild(body);
      selectedEl.appendChild(card);
    });
  }
}

export function renderFlawsStep(state, root, rerender) {
  const catalogEl = root.querySelector('#guided-flaws-catalog');
  const selectedEl = root.querySelector('#guided-flaws-selected');
  const totalEl = root.querySelector('#guided-flaw-total');
  const searchEl = root.querySelector('#guided-flaw-search');
  const customInputEl = root.querySelector('#guided-custom-flaw');
  const customAddButtonEl = root.querySelector('#guided-custom-flaw-add');

  if (!catalogEl || !selectedEl || !totalEl || !searchEl || !customInputEl || !customAddButtonEl) {
    return;
  }

  searchEl.value = state.flawSearch;
  searchEl.oninput = (event) => {
    state.flawSearch = String(event.target.value || '').toLowerCase();
    renderFlawsStep(state, root, rerender);
  };
  customInputEl.value = state.customFlawName;
  customInputEl.oninput = (event) => {
    state.customFlawName = String(event.target.value || '');
  };
  customAddButtonEl.onclick = () => {
    const customName = state.customFlawName.trim();
    if (!customName) {
      return;
    }
    const alreadyExists = state.selectedFlaws.some((selected) => String(selected.name || '').trim().toLowerCase() === customName.toLowerCase());
    if (alreadyExists) {
      return;
    }
    state.selectedFlaws.push({
      name: customName,
      category: 'Custom',
      description: '',
      source: 'Custom',
      is_custom: true,
    });
    state.customFlawName = '';
    rerender();
  };

  totalEl.textContent = `Flaws selected: ${state.selectedFlaws.length}`;

  const filteredCatalog = state.flawsCatalog.filter((flaw) => {
    const haystack = `${flaw.name} ${flaw.category} ${flaw.description} ${flaw.source} ${flaw.prerequisitesText}`.toLowerCase();
    return !state.flawSearch || haystack.includes(state.flawSearch);
  });

  catalogEl.innerHTML = '';
  if (!state.flawsLoaded) {
    catalogEl.innerHTML = '<div class="guided-merits-empty">Loading flaws…</div>';
  } else if (!filteredCatalog.length) {
    catalogEl.innerHTML = '<div class="guided-merits-empty">No flaws match your search.</div>';
  } else {
    const table = document.createElement('table');
    table.className = 'guided-merits-table';
    table.innerHTML = `
      <thead>
        <tr>
          <th>Flaw</th>
          <th>Category</th>
          <th>Details</th>
          <th>Adjust</th>
        </tr>
      </thead>
    `;
    const body = document.createElement('tbody');

    filteredCatalog.forEach((flaw) => {
      const alreadySelected = state.selectedFlaws.some((selected) => selected.name === flaw.name);
      const row = document.createElement('tr');
      row.classList.toggle('is-unavailable', alreadySelected);

      const nameCell = document.createElement('td');
      nameCell.className = 'guided-merit-title-cell';
      const nameText = document.createElement('span');
      nameText.className = 'guided-merit-name-desktop';
      nameText.textContent = flaw.name;
      nameCell.appendChild(nameText);

      const mobileToggle = document.createElement('button');
      mobileToggle.type = 'button';
      mobileToggle.className = 'guided-merit-mobile-toggle';
      mobileToggle.setAttribute('aria-expanded', 'false');
      mobileToggle.setAttribute('aria-label', `Show details for ${flaw.name}`);
      mobileToggle.innerHTML = `<span>${flaw.name}</span>`;

      const mobileExtra = document.createElement('div');
      mobileExtra.className = 'guided-merit-mobile-extra';
      if (flaw.description) {
        const mobileDescription = document.createElement('p');
        mobileDescription.textContent = flaw.description;
        mobileExtra.appendChild(mobileDescription);
      }
      mobileToggle.addEventListener('click', () => {
        const isOpen = mobileExtra.classList.toggle('is-open');
        mobileToggle.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
      });

      nameCell.appendChild(mobileToggle);
      nameCell.appendChild(mobileExtra);

      const categoryCell = document.createElement('td');
      categoryCell.textContent = flaw.category || '-';

      const detailsCell = document.createElement('td');
      if (flaw.description) {
        const description = document.createElement('p');
        description.className = 'guided-merit-description is-collapsed';
        description.textContent = flaw.description;
        detailsCell.appendChild(description);
      } else {
        detailsCell.textContent = '-';
      }

      const actionCell = document.createElement('td');
      const actionWrap = document.createElement('div');
      actionWrap.className = 'guided-merit-adjust';

      const addButton = document.createElement('button');
      addButton.type = 'button';
      addButton.className = 'guided-merit-step-button';
      addButton.innerHTML = '<i class="fa-solid fa-plus" aria-hidden="true"></i>';
      addButton.setAttribute('aria-label', `Add flaw ${flaw.name}`);
      addButton.disabled = alreadySelected;
      addButton.title = alreadySelected ? 'Already selected' : 'Add flaw';
      addButton.addEventListener('click', () => {
        if (alreadySelected) {
          return;
        }
        state.selectedFlaws.push({
          name: flaw.name,
          category: flaw.category,
          description: flaw.description,
          source: flaw.source,
        });
        rerender();
      });

      const removeButton = document.createElement('button');
      removeButton.type = 'button';
      removeButton.className = 'secondary guided-merit-step-button';
      removeButton.innerHTML = '<i class="fa-solid fa-minus" aria-hidden="true"></i>';
      removeButton.setAttribute('aria-label', `Remove flaw ${flaw.name}`);
      removeButton.disabled = !alreadySelected;
      removeButton.title = alreadySelected ? 'Remove flaw' : 'Not selected';
      removeButton.addEventListener('click', () => {
        const index = state.selectedFlaws.findIndex((selected) => selected.name === flaw.name);
        if (index >= 0) {
          state.selectedFlaws.splice(index, 1);
          rerender();
        }
      });

      actionWrap.appendChild(removeButton);
      actionWrap.appendChild(addButton);
      actionCell.appendChild(actionWrap);
      row.appendChild(nameCell);
      row.appendChild(categoryCell);
      row.appendChild(detailsCell);
      row.appendChild(actionCell);
      body.appendChild(row);
    });

    table.appendChild(body);
    catalogEl.appendChild(table);
  }

  selectedEl.innerHTML = '';
  if (!state.selectedFlaws.length) {
    selectedEl.innerHTML = '<div class="guided-merit-card">No flaws selected yet.</div>';
  } else {
    state.selectedFlaws.forEach((selectedFlaw, index) => {
      const card = document.createElement('article');
      card.className = 'guided-merit-card';
      const body = document.createElement('div');
      body.className = 'guided-selected-merit-body';
      const leftColumn = document.createElement('div');
      leftColumn.className = 'guided-selected-merit-main';
      const title = document.createElement('h5');
      title.textContent = selectedFlaw.name;
      leftColumn.appendChild(title);
      if (selectedFlaw.description) {
        const description = document.createElement('p');
        description.textContent = selectedFlaw.description;
        leftColumn.appendChild(description);
      }
      const rightColumn = document.createElement('div');
      rightColumn.className = 'guided-selected-merit-trash-col';
      const removeButton = document.createElement('button');
      removeButton.type = 'button';
      removeButton.className = 'secondary guided-selected-merit-remove';
      removeButton.innerHTML = '<i class="fa-solid fa-trash" aria-hidden="true"></i>';
      removeButton.setAttribute('aria-label', `Remove flaw ${selectedFlaw.name}`);
      removeButton.addEventListener('click', () => {
        state.selectedFlaws.splice(index, 1);
        rerender();
      });
      rightColumn.appendChild(removeButton);
      body.appendChild(leftColumn);
      body.appendChild(rightColumn);
      card.appendChild(body);
      selectedEl.appendChild(card);
    });
  }
}
