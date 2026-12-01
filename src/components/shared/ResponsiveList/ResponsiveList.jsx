// Record list shared by the admin list pages: a table while its own container
// is wide, and the same stacked cards the center record lists turn into when the
// container is narrower than the table needs.

import './ResponsiveList.css';

// columns: [{ key, label, cell: (row) => node, className? }]
// `className` lands on the cell, where 'pg-list__identity' marks the card's
// header block and 'pg-list__status' / 'pg-list__actions' its bottom row.
function ResponsiveList({ columns, rows, getRowKey = (row) => row.id }) {
  return (
    <div className="pg-list">
      <table className="pg-list__table">
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column.key} scope="col" className={column.className}>
                {column.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={getRowKey(row)}>
              {columns.map((column) => (
                <td
                  key={column.key}
                  className={column.className}
                  data-label={column.label}
                >
                  {column.cell(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default ResponsiveList;
