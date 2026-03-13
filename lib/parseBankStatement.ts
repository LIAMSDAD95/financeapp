import Papa from 'papaparse'
import * as XLSX from 'xlsx'
const cleanDescriptionText = (text: string): string => {
  if (!text) return ''
  return text
    .replace(/\b\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4}\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

interface Transaction {
  date: string
  description: string
  amount: number
  type?: 'debit' | 'credit'
}

export async function parseBankStatement(
  fileContent: string | ArrayBuffer,
  fileType: string
): Promise<{ transactions: Transaction[] } | null> {
  try {
    // Handle XLSX files
    if (
      fileType === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' ||
      fileType === 'application/vnd.ms-excel' ||
      fileType === 'xlsx' ||
      fileType === 'xls'
    ) {
      return parseXLSX(fileContent as ArrayBuffer)
    }

    // Handle CSV files
    if (fileType === 'text/csv' || fileType === 'csv') {
      return parseCSV(fileContent as string)
    }

    // Handle TXT files
    if (fileType === 'text/plain' || fileType === 'txt') {
      return parseTXT(fileContent as string)
    }

    // PDF parsing would go here if needed
    if (fileType === 'application/pdf' || fileType === 'pdf') {
      // For now, return null - PDF parsing requires additional libraries
      return null
    }

    return null
  } catch (error) {
    console.error('Error parsing bank statement:', error)
    return null
  }
}

function parseCSV(content: string): { transactions: Transaction[] } | null {
  try {
    const result = Papa.parse(content, {
      header: true,
      skipEmptyLines: true,
      transformHeader: (header) => header.trim().toLowerCase(),
    })

    if (result.errors.length > 0) {
      console.warn('CSV parsing warnings:', result.errors)
    }

    // Log available columns for debugging
    if (result.data && result.data.length > 0) {
      const firstRow = result.data[0] as any
      const availableColumns = Object.keys(firstRow)
      console.log('Available CSV columns:', availableColumns)
    }

    const transactions: Transaction[] = []

    for (const row of result.data as any[]) {
      // Try to find date, description, and amount columns
      // Common column names: date, description, amount, debit, credit, etc.
      let date = row.date || row['transaction date'] || row['date'] || row['posting date'] || row['value date'] || ''
      const detailTransaction =
        row['detail transaction'] ||
        row['detail'] ||
        row['details'] ||
        row['detail type'] ||
        ''

      const fallbackDescription =
        row.description ||
        row['transaction description'] ||
        row['transaction'] ||
        row['memo'] ||
        row['libelle'] ||
        row['label'] ||
        row['reference'] ||
        row['narration'] ||
        row['particulars'] ||
        row['type'] ||
        ''

      let description = cleanDescriptionText(
        detailTransaction && detailTransaction.toString().trim()
          ? detailTransaction.toString()
          : fallbackDescription.toString()
      )
      let amount = row.amount || row['transaction amount'] || row['amount'] || row['balance'] || 0

      // If amount is not found, try debit/credit columns
      if (!amount || amount === 0) {
        const debit = parseFloat(row.debit || row['debit amount'] || 0)
        const credit = parseFloat(row.credit || row['credit amount'] || 0)
        amount = debit > 0 ? -debit : credit
      } else {
        amount = parseFloat(amount) || 0
      }

      // If description is still empty, try to find any text column that's not date or amount
      if (!description) {
        const excludedKeys = ['date', 'amount', 'debit', 'credit', 'balance', 'transaction date', 'transaction amount', 'debit amount', 'credit amount']
        for (const key of Object.keys(row)) {
          if (!excludedKeys.includes(key.toLowerCase()) && row[key] && row[key].toString().trim()) {
            description = row[key].toString()
            break
          }
        }
      }

      // Skip rows without essential data
      if (!date && !description) {
        continue
      }

      transactions.push({
        date: date.toString(),
        description: description.toString(),
        amount: amount,
        type: amount < 0 ? 'debit' : 'credit',
      })
    }

    return { transactions }
  } catch (error) {
    console.error('CSV parsing error:', error)
    return null
  }
}

function parseXLSX(buffer: ArrayBuffer): { transactions: Transaction[] } | null {
  try {
    const workbook = XLSX.read(buffer, { type: 'array' })
    const transactions: Transaction[] = []

    // Get the first sheet
    const firstSheetName = workbook.SheetNames[0]
    const worksheet = workbook.Sheets[firstSheetName]

    // Convert to JSON
    const data = XLSX.utils.sheet_to_json(worksheet, { raw: false })

    for (const row of data as any[]) {
      // Normalize keys to lowercase
      const normalizedRow: any = {}
      Object.keys(row).forEach((key) => {
        normalizedRow[key.toLowerCase().trim()] = row[key]
      })

      // Try to find date, description, and amount columns
      let date =
        normalizedRow.date ||
        normalizedRow['transaction date'] ||
        normalizedRow['date'] ||
        normalizedRow['posting date'] ||
        ''

      const detailTransaction =
        normalizedRow['detail transaction'] ||
        normalizedRow['detail'] ||
        normalizedRow['details'] ||
        normalizedRow['detail type'] ||
        ''

      const fallbackDescription =
        normalizedRow.description ||
        normalizedRow['transaction description'] ||
        normalizedRow['memo'] ||
        normalizedRow['payee'] ||
        normalizedRow['merchant'] ||
        normalizedRow['type'] ||
        ''

      let description = cleanDescriptionText(
        detailTransaction && detailTransaction.toString().trim()
          ? detailTransaction.toString()
          : fallbackDescription.toString()
      )

      let amount =
        normalizedRow.amount ||
        normalizedRow['transaction amount'] ||
        normalizedRow['amount'] ||
        0

      // If amount is not found, try debit/credit columns
      if (!amount || amount === 0 || amount === '') {
        const debit = parseFloat(normalizedRow.debit || normalizedRow['debit amount'] || 0)
        const credit = parseFloat(normalizedRow.credit || normalizedRow['credit amount'] || 0)
        amount = debit > 0 ? -debit : credit
      } else {
        amount = parseFloat(amount.toString().replace(/[,$]/g, '')) || 0
      }

      // Skip rows without essential data
      if (!date && !description) {
        continue
      }

      transactions.push({
        date: date.toString(),
        description: description.toString(),
        amount: amount,
        type: amount < 0 ? 'debit' : 'credit',
      })
    }

    return transactions.length > 0 ? { transactions } : null
  } catch (error) {
    console.error('XLSX parsing error:', error)
    return null
  }
}

function parseTXT(content: string): { transactions: Transaction[] } | null {
  try {
    const lines = content.split('\n').filter((line) => line.trim())
    const transactions: Transaction[] = []

    // Try to parse common bank statement formats
    // This is a basic parser - may need customization based on actual format
    for (const line of lines) {
      // Skip header lines
      if (line.toLowerCase().includes('date') && line.toLowerCase().includes('description')) {
        continue
      }

      // Try to extract date, description, and amount
      // Common formats: "MM/DD/YYYY Description Amount" or "YYYY-MM-DD Description Amount"
      const dateMatch = line.match(/(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4})|(\d{4}[\/\-]\d{1,2}[\/\-]\d{1,2})/)
      const amountMatch = line.match(/([\-]?\$?\d+\.?\d*)/g)

      if (dateMatch && amountMatch && amountMatch.length > 0) {
        const date = dateMatch[0]
        const amountStr = amountMatch[amountMatch.length - 1].replace('$', '')
        const amount = parseFloat(amountStr) || 0

        // Extract description (everything between date and amount)
        const dateIndex = line.indexOf(date)
        const amountIndex = line.lastIndexOf(amountMatch[amountMatch.length - 1])
        const description = line.substring(dateIndex + date.length, amountIndex).trim()

        if (description) {
          transactions.push({
            date,
            description,
            amount,
            type: amount < 0 ? 'debit' : 'credit',
          })
        }
      }
    }

    return transactions.length > 0 ? { transactions } : null
  } catch (error) {
    console.error('TXT parsing error:', error)
    return null
  }
}

