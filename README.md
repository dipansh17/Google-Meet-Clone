# Google Meet Clone

🌐 **Live demo:** [https://google-meet-prod.up.railway.app](https://google-meet-prod.up.railway.app)

A feature-rich video conferencing application inspired by Google Meet. This project leverages modern web technologies to create a seamless virtual meeting experience with real-time communication, screen sharing, and chat functionalities.

---

## Table of Contents

- [Features](#features)
- [Tech Stack](#tech-stack)
- [Installation](#installation)
- [Project Structure](#project-structure)
- [Usage](#usage)
- [Future Enhancements](#future-enhancements)
- [Contributing](#contributing)
- [License](#license)

---

## Features

1. **Real-Time Video & Audio Conferencing**:
   - Peer-to-peer communication with WebRTC.
   - High-quality video and audio streams.

2. **Screen Sharing**:
   - Share your screen with other participants during the meeting.

3. **Real-Time Chat**:
   - Send and receive messages in real time with all participants.

4. **Unique Meeting Rooms**:
   - Automatically generates unique meeting links for every session.

5. **Responsive UI**:
   - Fully responsive design for both desktop and mobile users.

6. **User Management**:
   - Easy-to-use interface for joining and leaving meetings.

---

## Tech Stack

### Frontend:
- **React.js**: For building the user interface.
- **Tailwind CSS**: For styling the application with modern UI components.

### Backend:
- **Node.js**: Backend server to manage WebSocket connections.
- **Express.js**: For API routes and server configuration.

### Real-Time Communication:
- **WebRTC**: To enable peer-to-peer video and audio communication.
- **Socket.io**: For managing real-time events like messaging and user connection.

### Deployment:
- **Heroku** or **Vercel**: For deploying the backend and frontend services.
- **Docker**: Containerization support for easy deployment.

---

## Installation

### Prerequisites:
- Node.js and npm installed.
- Git installed.
- Modern web browser (Chrome, Firefox, etc.).

### Steps to Run Locally:

1. **Clone the repository:**
   ```bash
   git clone https://github.com/dipansh17/Google-Meet-Clone.git
   cd Google-Meet-Clone
   ```

2. **Install dependencies for both frontend and backend:**
   ```bash
   cd client
   npm install

   cd ../server
   npm install
   ```

3. **Start the backend server:**
   ```bash
   cd server
   npm start
   ```

4. **Start the frontend application:**
   ```bash
   cd client
   npm start
   ```

5. **Access the application:**
   Open your browser and navigate to `http://localhost:3000`.

---

## Project Structure

```
Google-Meet-Clone/
├── client/                  # Frontend code
│   ├── public/              # Static files
│   ├── src/                 # React components
│   └── package.json         # Frontend dependencies
├── server/                  # Backend code
│   ├── routes/              # API routes
│   ├── utils/               # Helper functions
│   └── package.json         # Backend dependencies
├── README.md                # Project documentation
└── .gitignore               # Ignored files
```

---

## LiveKit Setup

Start the local LiveKit media server with Docker:

```powershell
npm run livekit:start
```

Start React and the local token server together:

```powershell
npm run dev
```

The local development setup uses LiveKit's `devkey` and `secret` credentials. Open `http://localhost:3000` and enter any room code. Stop the media server with:

```powershell
npm run livekit:stop
```

For a deployed or shared environment, replace the development credentials with a secure LiveKit deployment and set `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET`, and `REACT_APP_LIVEKIT_URL` in `.env.local`. Never expose `LIVEKIT_API_SECRET` in React code.

## Usage

1. Launch the application by following the [installation steps](#installation).
2. Create or join a meeting by sharing the unique meeting link with others.
3. Use the on-screen controls for:
   - Turning video/audio on or off.
   - Initiating screen sharing.
   - Sending chat messages.
4. End the meeting when done.

---

## Future Enhancements

- **Authentication**:
  - Add user authentication to secure meetings.
- **Recording Meetings**:
  - Allow participants to record and save meetings locally or in the cloud.
- **Custom Backgrounds**:
  - Add support for virtual backgrounds.
- **Participant Management**:
  - Allow hosts to manage participants (mute/unmute, remove users, etc.).
- **Improved Scalability**:
  - Use cloud services like AWS or Azure for better performance in large-scale meetings.

---

## Contributing

Contributions are welcome! Please follow these steps:

1. Fork the repository.
2. Create a new branch (`git checkout -b feature-name`).
3. Make your changes and commit (`git commit -m "Add feature-name"`).
4. Push to the branch (`git push origin feature-name`).
5. Create a pull request.

---

## License

This project is licensed under the [MIT License](LICENSE).
