import { Link } from 'react-router-dom';
import logo from '../../assets/logo.jpg';
import { APK_URL } from '../../lib/appDownload';
import './DownloadAppPage.css';

const STEPS = [
  'Open this page on your Android phone and tap Download the app.',
  'When the download finishes, open the file (look in your notifications or the Downloads folder).',
  'If Android says it blocked the install, tap Settings, allow installs from this source (your browser), then go back and tap Install.',
  'Open MediTrack Gambia and sign in, or register with your email. A 6-digit code is sent to confirm it.',
];

// Public page: anyone can open it, signed in or not.
export function DownloadAppPage() {
  return (
    <div className="download-page">
      <div className="download-card">
        <img className="download-logo" src={logo} alt="MediTrack Gambia" />
        <h1>MediTrack Gambia for Android</h1>
        <p className="download-lead">
          Keep your health records on your phone, available even when there is no connection, and let a doctor
          scan your QR code at the clinic.
        </p>

        <a className="download-button" href={APK_URL} download>Download the app</a>
        <p className="download-note">Android phones only. The website works on any device.</p>

        <h2>How to install</h2>
        <ol className="download-steps">
          {STEPS.map((s) => <li key={s}>{s}</li>)}
        </ol>

        <p className="download-safety">
          This app is not on the Play Store yet, so Android shows a warning for files from outside it. Download only
          from this address and nowhere else.
        </p>

        <p className="download-back"><Link to="/login">Back to the website</Link></p>
      </div>
    </div>
  );
}
