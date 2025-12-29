class MultiSelect {
    constructor (containerId, options = [], config = {}) {
        this.container = document.getElementById(containerId);
        if (!this.container) {
            console.error(`Container #${ containerId } not found.`)
            return;
        }

        this.config = {
            placeholder: config.placeholder || 'Select options...',
            searchPlaceholder: config.searchPlaceholder || 'Search...',
            noResultsText: config.noResultsText || 'No results found',
            maxVisibleItems: config.maxVisibleItems || 3,
            ...config
        };

        this.container.classList.add('multi-select-container');
        if (options != null && Array.isArray(options)) {
            this.setOptions(options);
            this.render();
            this.bindEvents();
            this.activeIndex = -1;
            this.filteredOptions = [];
            this.updateHeaderDebounced = this.debounce(() => this.updateHeader(), 100);
            this.applySizeClasses();
        }   
    }

    setOptions (options) {
        this.options = options.map(opt => ({
            value: opt.value,
            label: opt.label || opt.value,
            selected: !!opt.selected,
            disabled: !!opt.disabled
        }));
        this.selected = this.options.filter(opt => opt.selected).map(opt => opt.value);
    }

    render () {
        this.header = document.createElement('div');
        this.header.className = 'multi-select-header';

        const containerClasses = Array.from(this.container.classList);
        containerClasses.forEach(className => {
            if (className.startsWith('form-control') ||
                className === 'form-control-sm' ||
                className === 'form-control-lg' ||
                className === 'is-valid' ||
                className === 'is-invalid') {
                this.header.classList.add(className);
            }
        });

        this.updateHeader();

        this.dropdown = document.createElement('div');
        this.dropdown.className = 'multi-select-dropdown';

        this.searchInput = document.createElement('input');
        this.searchInput.type = 'text';
        this.searchInput.className = 'multi-select-search';
        this.searchInput.placeholder = this.config.searchPlaceholder;
        this.dropdown.appendChild(this.searchInput);

        this.optionsContainer = document.createElement('div');
        this.optionsContainer.className = 'multi-select-options';
        this.dropdown.appendChild(this.optionsContainer);

        this.container.innerHTML = '';
        this.container.appendChild(this.header);
        this.container.appendChild(this.dropdown);

        this.applySizeClasses();
    }

    applySizeClasses () {
        const hasSm = this.container.classList.contains('sm') ||
            this.header.classList.contains('form-control-sm');
        const hasLg = this.container.classList.contains('lg') ||
            this.header.classList.contains('form-control-lg');

        this.container.classList.remove('sm', 'lg');

        if (hasSm) {
            this.container.classList.add('sm');
        } else if (hasLg) {
            this.container.classList.add('lg');
        }
    }

    updateHeader () {
        const tagsContainer = document.createElement('div');
        tagsContainer.className = 'multi-select-tags';

        if (this.selected.length === 0) {
            const placeholder = document.createElement('span');
            placeholder.className = 'multi-select-placeholder';
            placeholder.textContent = this.config.placeholder;
            tagsContainer.appendChild(placeholder);
        } else {
            const maxVisible = this.config.maxVisibleItems;
            const itemsToShow = maxVisible > 0 ?
                this.selected.slice(0, maxVisible) :
                this.selected;

            itemsToShow.forEach(value => {
                const opt = this.options.find(o => o.value === value);
                if (!opt) return;

                const tag = document.createElement('span');
                tag.className = 'multi-select-item';
                tag.innerHTML = `
                    <span class="tag-label no-select" title="${ this.escapeHtml(opt.label) }">
                        ${ this.escapeHtml(opt.label) }
                    </span>
                    <span class="remove no-select" data-value="${ this.escapeHtml(value) }"><i class="fa-regular fa-circle-xmark"></i></span>
                `;
                tagsContainer.appendChild(tag);
            });

            if (maxVisible > 0 && this.selected.length > maxVisible) {
                const remainingCount = this.selected.length - maxVisible;
                const countSpan = document.createElement('span');
                countSpan.className = 'multi-select-count';
                countSpan.textContent = `+${ remainingCount }`;
                countSpan.title = `${ remainingCount } more selected`;
                tagsContainer.appendChild(countSpan);
            }
        }

        this.header.innerHTML = '';
        this.header.appendChild(tagsContainer);
    }

    escapeHtml (str) {
        const div = document.createElement('div');
        div.textContent = str;
        return div.innerHTML;
    }

    updateDropdownOptions (query) {
        const filtered = this.options.filter(opt =>
            !opt.disabled && opt.label.toLowerCase().includes(query.toLowerCase())
        );

        this.filteredOptions = filtered;
        this.activeIndex = -1;

        if (filtered.length === 0) {
            this.optionsContainer.innerHTML = `<div class="multi-select-no-results no-select">${ this.config.noResultsText }</div>`;
            return;
        }

        let optionsHtml = '';

        filtered.forEach(opt => {
            const isSelected = this.selected.includes(opt.value);
            optionsHtml += `
                <div class="multi-select-option no-select ${ isSelected ? 'selected' : '' } ${ opt.disabled ? 'disabled' : '' }" 
                     data-value="${ this.escapeHtml(opt.value) }"
                     ${ opt.disabled ? 'style="opacity: 0.5; cursor: not-allowed;"' : '' }>
                     ${isSelected ? '<i class="fa-solid fa-circle-check"></i>' : ''}
                    ${ this.escapeHtml(opt.label) }
                </div>
            `;
        });

        this.optionsContainer.innerHTML = optionsHtml;
        this.highlightOption(this.activeIndex);
    }

    highlightOption (index) {
        const options = this.optionsContainer.querySelectorAll('.multi-select-option:not(.disabled)');
        options.forEach((opt, i) => {
            opt.classList.toggle('highlighted', i === index);
        });

        if (index >= 0 && options[ index ]) {
            options[ index ].scrollIntoView({
                block: 'nearest',
                behavior: 'smooth'
            });
        }
    }

    selectHighlighted () {
        if (this.activeIndex >= 0 && this.activeIndex < this.filteredOptions.length) {
            const option = this.optionsContainer.querySelectorAll('.multi-select-option:not(.disabled)')[ this.activeIndex ];
            if (option) {
                const value = option.dataset.value;
                this.toggleSelection(value);
            }
        }
    }

    toggleSelection (value) {
        const index = this.selected.indexOf(value);
        if (index === -1) {
            this.selected.push(value);
        } else {
            this.selected.splice(index, 1);
        }

        this.updateHeaderDebounced();
        this.updateDropdownOptions(this.searchInput.value);
    }

    openDropdown () {
        if (this.container.classList.contains('disabled')) return;

        this.container.classList.add('open');
        this.searchInput.value = '';
        this.updateDropdownOptions('');
        setTimeout(() => {
            this.searchInput.focus();
        }, 100);
    }

    closeDropdown () {
        this.container.classList.remove('open');
        this.activeIndex = -1;
        this.highlightOption(-1);
        this.searchInput.value = '';
    }

    debounce (func, wait) {
        let timeout;
        return function executedFunction (...args) {
            const later = () => {
                clearTimeout(timeout);
                func(...args);
            };
            clearTimeout(timeout);
            timeout = setTimeout(later, wait);
        };
    }

    bindEvents () {
        this.header.addEventListener('click', (e) => {
            const removeBtn = e.target.closest('.remove');
            if (removeBtn) return;
            e.stopPropagation();
            if (this.container.classList.contains('open')) {
                this.closeDropdown();
            } else {
                this.openDropdown();
            }
        });

        document.addEventListener('click', (e) => {
            if (!this.container.contains(e.target)) {
                this.closeDropdown();
            }
        });

        this.searchInput.addEventListener('keydown', (e) => {
            const enabledOptions = this.optionsContainer.querySelectorAll('.multi-select-option:not(.disabled)');
            const optionCount = enabledOptions.length;

            if (!this.container.classList.contains('open')) {
                if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter') {
                    this.openDropdown();
                    e.preventDefault();
                }
                return;
            }

            switch (e.key) {
                case 'ArrowDown':
                    e.preventDefault();
                    this.activeIndex = (this.activeIndex + 1) % optionCount;
                    this.highlightOption(this.activeIndex);
                    break;

                case 'ArrowUp':
                    e.preventDefault();
                    if (optionCount === 0) {
                        this.activeIndex = -1;
                        break;
                    }
                    this.activeIndex = this.activeIndex <= 0 ? optionCount - 1 : this.activeIndex - 1;
                    this.highlightOption(this.activeIndex);
                    break;

                case 'Enter':
                    e.preventDefault();
                    if (this.activeIndex >= 0) {
                        this.selectHighlighted();
                    }
                    break;

                case 'Escape':
                    e.preventDefault();
                    this.closeDropdown();
                    break;

                case 'Tab':
                    this.closeDropdown();
                    break;
            }
        });

        this.searchInput.addEventListener('input', (e) => {
            this.updateDropdownOptions(e.target.value);
            this.activeIndex = -1;
        });

        this.optionsContainer.addEventListener('click', (e) => {
            const option = e.target.closest('.multi-select-option');
            if (option && !option.classList.contains('disabled')) {
                const value = option.dataset.value;
                this.toggleSelection(value);
                setTimeout(() => {
                    this.searchInput.focus();
                }, 10);
            }
        });

        this.header.addEventListener('click', (e) => {
            const removeBtn = e.target.closest('.remove');

            if (removeBtn) {
                e.stopPropagation();
                e.preventDefault();

                const value = removeBtn.dataset.value;
                const index = this.selected.indexOf(value);

                if (index !== -1) {
                    this.selected.splice(index, 1);
                    this.updateHeaderDebounced();
                    this.updateDropdownOptions(this.searchInput.value);
                }
            }
        });

        this.dropdown.addEventListener('click', (e) => {
            e.stopPropagation();
        });
    }

    setData (newOptions) {
        this.setOptions(newOptions);
        this.updateHeader();
        this.updateDropdownOptions(this.searchInput?.value || '');
    }

    getSelected () {
        return [ ...this.selected ];
    }

    getSelectedValues () {
        return this.getSelected();
    }

    getSelectedLabels () {
        return this.selected.map(value => {
            const opt = this.options.find(o => o.value === value);
            return opt ? opt.label : value;
        });
    }

    clear () {
        this.selected = [];
        this.updateHeader();
        this.updateDropdownOptions(this.searchInput?.value || '');
        return this;
    }

    selectAll () {
        this.selected = this.options.filter(opt => !opt.disabled).map(opt => opt.value);
        this.updateHeader();
        this.updateDropdownOptions(this.searchInput?.value || '');
        return this;
    }

    disable () {
        this.container.classList.add('disabled');
        return this;
    }

    enable () {
        this.container.classList.remove('disabled');
        return this;
    }

    setValid () {
        this.container.classList.remove('is-invalid');
        this.container.classList.add('is-valid');
        return this;
    }

    setInvalid () {
        this.container.classList.remove('is-valid');
        this.container.classList.add('is-invalid');
        return this;
    }

    resetValidation () {
        this.container.classList.remove('is-valid', 'is-invalid');
        return this;
    }

    getValue () {
        return this.selected.join(',');
    }

    setValue (valueString) {
        const values = valueString.split(',').filter(v => v.trim());
        this.selected = values;
        this.updateHeader();
        this.updateDropdownOptions(this.searchInput?.value || '');
        return this;
    }

    setSize (size) {
        this.container.classList.remove('sm', 'lg');
        this.header.classList.remove('form-control-sm', 'form-control-lg');

        if (size === 'sm') {
            this.container.classList.add('sm');
            this.header.classList.add('form-control-sm');
        } else if (size === 'lg') {
            this.container.classList.add('lg');
            this.header.classList.add('form-control-lg');
        }

        this.applySizeClasses();
        return this;
    }
}

if (typeof jQuery !== 'undefined') {
    (function ($) {
        $.fn.multiSelect = function (options, methodArgs) {
            const methods = [ 'getSelected', 'getSelectedValues', 'getSelectedLabels',
                'clear', 'selectAll', 'disable', 'enable',
                'setValid', 'setInvalid', 'resetValidation',
                'setValue', 'setSize', 'setData' ];

            return this.each(function () {
                const $this = $(this);
                let instance = $this.data('multiSelect');

                // Initialize if not already initialized
                if (!instance && typeof options !== 'string') {
                    instance = new MultiSelect(this.id, options?.data || [], options || {});
                    $this.data('multiSelect', instance);
                }

                // Call method if specified
                if (typeof options === 'string' && methods.includes(options)) {
                    if (instance) {
                        return instance[ options ](methodArgs);
                    }
                }
            });
        };
    })(jQuery);
}
