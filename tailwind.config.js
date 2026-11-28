/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ml: {
          yellow: '#FFE600',
          'yellow-soft': '#FFF9C4',
          blue: '#2968C8', // #3483FA (azul de marca) mide 3.6:1 con texto blanco; #2968C8 mide 5.4:1 (WCAG AA)
          'blue-dark': '#1F56AD',
          'blue-soft': '#E3EDFE',
          ink: '#333333',
          muted: '#595959', // #737373 no alcanza 4.5:1 sobre el fondo gris de la página
          line: '#E6E6E6',
          bg: '#EDEDED',
          green: '#00A650',
          red: '#F23D4F',
          orange: '#FF7733',
        },
      },
      fontFamily: {
        sans: ['"Proxima Nova"', '-apple-system', '"Segoe UI"', 'Roboto', 'Helvetica', 'Arial', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 2px 0 rgba(0,0,0,.12)',
      },
    },
  },
  plugins: [],
};
