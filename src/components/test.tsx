import { render, screen } from '@testing-library/react'

import App from './App'

describe('<App />', () => {
  it('renders the language and tools editor', () => {
    const { container } = render(<App />)

    expect(
      screen.getByRole('heading', {
        name: /language we use/i,
        level: 1
      })
    ).toBeInTheDocument()

    expect(screen.getByLabelText(/title/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/description/i)).toBeInTheDocument()
    expect(screen.getByText(/Contract \(PNG or JPG\)/i)).toBeInTheDocument()

    expect(screen.getByText(/Language Icons/i)).toBeInTheDocument()
    expect(screen.getByText(/Drag and drop file/i)).toBeInTheDocument()

    expect(
      screen.getByRole('button', {
        name: /Save Changes/i
      })
    ).toBeInTheDocument()

    expect(container.firstChild).toBeInTheDocument()
  })
})
