# 🏠 Rental Property Depreciation Toolkit

A comprehensive web-based calculator for MACRS depreciation schedules for rental property owners. This tool helps calculate depreciable basis and generate detailed depreciation schedules for residential rental properties and their assets.

## ✨ Features

- **📊 Depreciable Basis Calculator**: Calculate building depreciation basis with purchase price, land value, closing costs, and improvements
- **📋 Asset Management**: Track multiple property assets with different depreciation schedules
- **📈 Interactive Charts**: Visualize depreciation schedules with Chart.js
- **🌙 Dark/Light Mode**: Automatic theme detection with manual toggle
- **💾 Auto-Save**: Persistent data storage using localStorage
- **📱 Responsive Design**: Works on desktop, tablet, and mobile devices
- **⚡ No Server Required**: Pure client-side application for GitHub Pages

## 🚀 Live Demo

Visit the live application: [https://thepraxium.github.io/tax_depreciation/](https://thepraxium.github.io/tax_depreciation/)

## 💻 Local Development

### Quick Start

1. Clone the repository:
   ```bash
   git clone https://github.com/ThePraxium/tax_depreciation.git
   cd tax_depreciation
   ```

2. Open `index.html` in your web browser or serve with a local server:
   ```bash
   # Using Python
   python -m http.server 8000
   
   # Using Node.js
   npx serve .
   
   # Using PHP
   php -S localhost:8000
   ```

3. Navigate to `http://localhost:8000` in your browser

### File Structure

```
├── index.html              # Main application page
├── css/
│   ├── styles.css          # Main application styles
│   └── themes.css          # Light/dark theme definitions
├── js/
│   ├── app.js              # Main application logic
│   ├── calculations.js     # Depreciation calculation functions
│   ├── storage.js          # localStorage management
│   └── ui.js               # UI components and interactions
├── docs/                   # Documentation files
└── README.md               # This file
```

## 🎯 Usage

### Tab 1: Overview & Depreciable Basis
- Enter property purchase details
- Calculate depreciable basis for the building
- View first-year depreciation estimates

### Tab 2: Class Lives & Examples
- Reference common MACRS depreciation categories
- View class lives and conventions
- See examples for each category

### Tab 3: Depreciation Scheduler
- Add multiple assets with different categories
- Generate comprehensive depreciation schedules
- View interactive charts and detailed tables

## 🔧 Technical Details

### Dependencies
- **Chart.js**: For interactive charts (loaded via CDN)
- **No build process required**: Pure HTML/CSS/JavaScript

### Browser Compatibility
- Modern browsers with ES6+ support
- Chrome 60+, Firefox 55+, Safari 10.1+, Edge 79+

### Data Persistence
- Uses localStorage for client-side data persistence
- Automatic saving with debounced writes
- No server or database required

## 🚀 GitHub Pages Deployment

### Automatic Deployment

This repository is configured for automatic GitHub Pages deployment:

1. **Push to main branch**: Any push to the main branch triggers deployment
2. **GitHub Actions**: Uses the default GitHub Pages action
3. **Live in minutes**: Changes appear at your GitHub Pages URL

### Manual Deployment

1. Go to your repository settings
2. Scroll to "Pages" section
3. Select "Deploy from a branch"
4. Choose "main" branch and "/ (root)" folder
5. Save and wait for deployment

### Custom Domain (Optional)

1. Add a `CNAME` file with your domain name
2. Configure DNS with your domain provider
3. Enable "Enforce HTTPS" in repository settings

## 📋 Tax Considerations & Disclaimers

⚠️ **Important Legal Disclaimers**

- This tool is for **educational purposes only**
- Provides simplified MACRS computations
- **Not professional tax advice** - consult qualified tax professionals
- Users responsible for verifying all calculations
- No guarantee of accuracy for tax filing purposes

### Key Assumptions
- Uses straight-line depreciation method
- Applies mid-month convention for 27.5-year real property
- Uses half-year convention for personal property (with optional mid-quarter)
- Simplified approach - doesn't include bonus depreciation or Section 179

### Professional Consultation Required For
- Partial dispositions and improvements vs. repairs
- Safe Harbor elections and de minimis rules
- Mid-quarter testing requirements
- Mixed-use properties
- Like-kind exchanges (Section 1031)

## 🛠️ Development

### Adding New Features

1. **Calculations**: Add to `js/calculations.js`
2. **UI Components**: Extend `js/ui.js`
3. **Styling**: Modify `css/styles.css` or `css/themes.css`
4. **State Management**: Update `js/storage.js` if needed

### Testing

```bash
# Open developer tools in browser
# Check console for errors
# Test all form inputs and calculations
# Verify responsive design on different screen sizes
```

### Code Style

- Use ES6+ features
- Follow consistent naming conventions
- Add JSDoc comments for functions
- Maintain theme variable consistency

## 📝 Legacy Streamlit Version

The original Streamlit version is available in the `streamlit-legacy` branch:

```bash
git checkout streamlit-legacy
python -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate
pip install -r requirements.txt
streamlit run app.py
```

## 📝 License

This project is open source and available under the [MIT License](LICENSE).

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly
5. Submit a pull request

## 📞 Support

- **Issues**: Report bugs or request features via GitHub Issues
- **Discussions**: Use GitHub Discussions for questions
- **Security**: Report security issues privately via email

## 🎉 Acknowledgments

- Original Streamlit implementation provided the foundation
- MACRS depreciation rules from IRS Publication 946
- Chart.js for excellent charting capabilities
- Community feedback and contributions

---

**Remember**: Always consult with qualified tax professionals for official tax advice and filing requirements.
