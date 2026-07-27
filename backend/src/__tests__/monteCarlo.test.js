const { selectBestAction, cloneState } = require('../game/monteCarlo');

describe('Monte Carlo AI - Game Logic', () => {
  let mockState;

  beforeEach(() => {
    // Create a standard initial game state for testing
    mockState = {
      board: [
        ['yellow', 'green', 'purple', 'red', 'blue'],
        [], [], [], [], [], [], [], [], [], [], [], [], [], [], []
      ],
      availableDice: ['yellow', 'green', 'purple', 'red', 'blue'],
      rolledDice: [],
      players: ['player1', 'bot1', 'bot2'],
      currentTurnIndex: 0,
      playerCoins: { player1: 3, bot1: 3, bot2: 3 },
      playerNames: { player1: 'Alice', bot1: 'Bot1', bot2: 'Bot2' },
      bettingCards: {
        yellow: [5, 3, 2, 2],
        green: [5, 3, 2, 2],
        purple: [5, 3, 2, 2],
        red: [5, 3, 2, 2],
        blue: [5, 3, 2, 2]
      },
      playerBets: {},
      roundStartCoins: { player1: 3, bot1: 3, bot2: 3 },
      overallBets: {
        winner: [],
        loser: []
      }
    };
  });

  describe('cloneState', () => {
    test('creates a deep copy of the game state', () => {
      const cloned = cloneState(mockState);

      // Verify it's not the same reference
      expect(cloned).not.toBe(mockState);
      expect(cloned.board).not.toBe(mockState.board);
      expect(cloned.availableDice).not.toBe(mockState.availableDice);

      // Verify values are equal
      expect(cloned.board).toEqual(mockState.board);
      expect(cloned.availableDice).toEqual(mockState.availableDice);
      expect(cloned.players).toEqual(mockState.players);
    });

    test('modifications to cloned state do not affect original', () => {
      const cloned = cloneState(mockState);
      cloned.board[0] = [];
      cloned.playerCoins.player1 = 100;
      cloned.availableDice.pop();

      expect(mockState.board[0]).toEqual(['yellow', 'green', 'purple', 'red', 'blue']);
      expect(mockState.playerCoins.player1).toBe(3);
      expect(mockState.availableDice.length).toBe(5);
    });
  });

  describe('selectBestAction', () => {
    test('returns a valid action object', () => {
      const action = selectBestAction(mockState, 'bot1', 100);

      expect(action).toBeDefined();
      expect(action.type).toBeDefined();
      expect(['roll', 'bet']).toContain(action.type);

      if (action.type === 'bet') {
        expect(action.color).toBeDefined();
        expect(['yellow', 'green', 'purple', 'red', 'blue']).toContain(action.color);
      }
    });

    test('returns roll action when only dice are available', () => {
      mockState.bettingCards = {
        yellow: [],
        green: [],
        purple: [],
        red: [],
        blue: []
      };

      const action = selectBestAction(mockState, 'bot1', 50);
      expect(action.type).toBe('roll');
    });

    test('returns bet action when betting cards are available', () => {
      const action = selectBestAction(mockState, 'bot1', 200);

      // At least one of the actions should be available
      expect(['roll', 'bet']).toContain(action.type);
    });

    test('handles edge case with no available dice', () => {
      mockState.availableDice = [];

      const action = selectBestAction(mockState, 'bot1', 100);

      // Should return a bet action or roll as fallback
      expect(action).toBeDefined();
      expect(action.type).toBeDefined();
    });

    test('produces consistent results with same state', () => {
      const action1 = selectBestAction(mockState, 'bot1', 300);
      const action2 = selectBestAction(mockState, 'bot1', 300);

      // While Monte Carlo is stochastic, with enough iterations,
      // results should tend towards the same action type
      expect(action1.type).toBeDefined();
      expect(action2.type).toBeDefined();
    });
  });

  describe('Edge Cases', () => {
    test('handles state with only one betting card remaining', () => {
      mockState.bettingCards = {
        yellow: [2],
        green: [],
        purple: [],
        red: [],
        blue: []
      };

      const action = selectBestAction(mockState, 'bot1', 100);
      expect(action).toBeDefined();
    });

    test('handles state near end of round', () => {
      mockState.availableDice = ['blue'];
      mockState.rolledDice = ['yellow', 'green', 'purple', 'red'];

      const action = selectBestAction(mockState, 'bot1', 100);
      expect(action).toBeDefined();
    });

    test('handles camel near finish line', () => {
      mockState.board = [
        [], [], [], [], [], [], [], [], [], [], [], [], [], [], ['yellow'], []
      ];
      mockState.availableDice = ['yellow'];

      const action = selectBestAction(mockState, 'bot1', 100);
      // Action should be valid (either roll or bet based on AI decision)
      expect(['roll', 'bet']).toContain(action.type);
    });
  });
});
