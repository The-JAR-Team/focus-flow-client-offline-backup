import { useEffect, useRef, useState } from 'react';

const TEXT = {
  English: {
    attention: 'Are you paying attention?',
    noQuestions: 'No questions available at this time.',
    continue: 'Continue',
    question: 'Question:',
    dontKnow: "I don't know",
    correct: 'Correct!',
    incorrect: 'Incorrect.',
    continuingIn: (seconds) => `Continuing in ${seconds}...`,
    whatNext: 'What would you like to do?',
    keepWatching: 'Continue Watching',
    rewind: 'Rewind',
  },
  Hebrew: {
    attention: 'האם אתה מתמקד?',
    noQuestions: 'אין שאלות זמינות כרגע.',
    continue: 'המשך',
    question: 'שאלה:',
    dontKnow: 'לא יודע/ת',
    correct: 'נכון!',
    incorrect: 'לא נכון.',
    continuingIn: (seconds) => `ממשיך בעוד ${seconds}...`,
    whatNext: 'מה תרצה לעשות?',
    keepWatching: 'המשך צפייה',
    rewind: 'חזור אחורה',
  },
};

function Modal({ language, children }) {
  const contentRef = useRef(null);
  useEffect(() => {
    contentRef.current.focus(); // keyboard users land in the dialog
  }, []);
  return (
    <div className="modal-overlay" role="dialog" aria-modal="true">
      <div
        ref={contentRef}
        className="modal-content"
        tabIndex={-1}
        dir={language === 'Hebrew' ? 'rtl' : 'ltr'}
      >
        {children}
      </div>
    </div>
  );
}

export function QuestionModal({ question, onAnswer, onContinue }) {
  const text = TEXT[question.language];

  // Looked away, but nothing has been explained yet that we could ask about.
  if (!question.text) {
    return (
      <Modal language={question.language}>
        <h3>{text.attention}</h3>
        <p>{text.noQuestions}</p>
        <div className="answers">
          <button type="button" onClick={onContinue}>{text.continue}</button>
        </div>
      </Modal>
    );
  }

  return (
    <Modal language={question.language}>
      <h3>{text.question}</h3>
      <p>{question.text}</p>
      <div className="answers">
        {question.answers.map((answer) => (
          <button type="button" key={answer.key} onClick={() => onAnswer(answer.isCorrect)}>
            {answer.text}
          </button>
        ))}
        <button type="button" className="dont-know" onClick={() => onAnswer(false)}>
          {text.dontKnow}
        </button>
      </div>
    </Modal>
  );
}

export function DecisionModal({ isCorrect, onDecision, language }) {
  const text = TEXT[language];
  const [secondsLeft, setSecondsLeft] = useState(2);
  const onDecisionRef = useRef(onDecision);
  useEffect(() => {
    onDecisionRef.current = onDecision;
  });

  useEffect(() => {
    if (!isCorrect) return undefined;
    if (secondsLeft <= 0) {
      onDecisionRef.current('continue');
      return undefined;
    }
    const timer = setTimeout(() => setSecondsLeft((seconds) => seconds - 1), 1000);
    return () => clearTimeout(timer);
  }, [isCorrect, secondsLeft]);

  return (
    <Modal language={language}>
      <h3>{isCorrect ? text.correct : text.incorrect}</h3>
      {isCorrect ? (
        <p>{text.continuingIn(secondsLeft)}</p>
      ) : (
        <>
          <p>{text.whatNext}</p>
          <div className="decision-buttons">
            <button type="button" onClick={() => onDecision('continue')}>{text.keepWatching}</button>
            <button type="button" onClick={() => onDecision('rewind')}>{text.rewind}</button>
          </div>
        </>
      )}
    </Modal>
  );
}
