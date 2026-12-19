// Local date and time, or "-" when there is none
export const formatDate = (value) => (value ? new Date(value).toLocaleString() : '-')
