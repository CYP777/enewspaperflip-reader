import express from 'express'

const port = process.env.PORT || 3000
const app = express()

app.use(express.json())

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' })
})

app.listen(port, (error) => {
  if (error) throw error
  console.log(`Backend listening on http://localhost:${port}`)
})
