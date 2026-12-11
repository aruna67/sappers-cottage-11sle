/**
 * Shared calendar utilities for Sappers Cottage 11SLE.
 */
window.CalendarCore = (function () {
    const MONTH_NAMES = [
        'January', 'February', 'March', 'April', 'May', 'June',
        'July', 'August', 'September', 'October', 'November', 'December'
    ];

    function formatDateKey(year, month, day) {
        const m = String(month + 1).padStart(2, '0');
        const d = String(day).padStart(2, '0');
        return `${year}-${m}-${d}`;
    }

    function getMonthMatrix(year, month) {
        const firstDayIndex = (new Date(year, month, 1).getDay() + 6) % 7;
        const totalDays = new Date(year, month + 1, 0).getDate();
        const prevMonthDays = new Date(year, month, 0).getDate();
        const totalCellsSoFar = firstDayIndex + totalDays;
        const remainingCells = totalCellsSoFar % 7 === 0 ? 0 : 7 - (totalCellsSoFar % 7);

        return {
            firstDayIndex,
            totalDays,
            prevMonthDays,
            remainingCells
        };
    }

    function attachSwipeListener(element, onPrevMonth, onNextMonth) {
        if (!element) return;
        let touchStartX = 0;
        let touchStartY = 0;

        element.addEventListener('touchstart', (e) => {
            touchStartX = e.changedTouches[0].screenX;
            touchStartY = e.changedTouches[0].screenY;
        }, { passive: true });

        element.addEventListener('touchend', (e) => {
            const diffX = e.changedTouches[0].screenX - touchStartX;
            const diffY = e.changedTouches[0].screenY - touchStartY;
            if (Math.abs(diffX) > 45 && Math.abs(diffX) > Math.abs(diffY) * 1.5) {
                if (diffX < 0) {
                    onNextMonth();
                } else {
                    onPrevMonth();
                }
            }
        }, { passive: true });
    }

    function expandDateRange(startKey, endKey) {
        if (!startKey || !endKey) return [];
        const start = new Date(`${startKey}T00:00:00`);
        const end = new Date(`${endKey}T00:00:00`);
        if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start > end) {
            return [];
        }
        const dates = [];
        const cursor = new Date(start);
        while (cursor <= end && dates.length < 366) {
            dates.push(formatDateKey(cursor.getFullYear(), cursor.getMonth(), cursor.getDate()));
            cursor.setDate(cursor.getDate() + 1);
        }
        return dates;
    }

    return {
        MONTH_NAMES,
        formatDateKey,
        getMonthMatrix,
        attachSwipeListener,
        expandDateRange
    };
})();
