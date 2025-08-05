/**
 * Program IDL in camelCase format in order to be used in JS/TS.
 *
 * Note that this is only a type helper and is not the actual IDL. The original
 * IDL can be found at `target/idl/ledgx.json`.
 */
export type Ledgx = {
  "address": "GK7Xns57ZoYph3srMS8masuLwBkLMgi41gy4eAbQ3d3E",
  "metadata": {
    "name": "ledgx",
    "version": "0.1.0",
    "spec": "0.1.0",
    "description": "Created with Anchor"
  },
  "instructions": [
    {
      "name": "createProposal",
      "docs": [
        "Creates a new governance proposal with title and description.",
        "",
        "# Arguments",
        "* `ctx` - The context containing proposal account, user account, and system program",
        "* `title` - The title of the proposal (max 200 characters)",
        "* `description` - The detailed description of the proposal (max 500 characters)",
        "",
        "# Returns",
        "* `Result<()>` - Success or error",
        "",
        "# Errors",
        "* Returns error if account initialization fails"
      ],
      "discriminator": [
        132,
        116,
        68,
        174,
        216,
        160,
        198,
        22
      ],
      "accounts": [
        {
          "name": "proposal",
          "writable": true,
          "signer": true
        },
        {
          "name": "user",
          "writable": true,
          "signer": true
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "title",
          "type": "string"
        },
        {
          "name": "description",
          "type": "string"
        }
      ]
    },
    {
      "name": "createUser",
      "docs": [
        "Creates a user account for governance participation using a Program Derived Address (PDA).",
        "The user initially delegates to themselves.",
        "",
        "# Arguments",
        "* `ctx` - The context containing user account PDA, user signer, and system program",
        "",
        "# Returns",
        "* `Result<()>` - Success or error",
        "",
        "# Errors",
        "* Returns error if PDA derivation or account initialization fails"
      ],
      "discriminator": [
        108,
        227,
        130,
        130,
        252,
        109,
        75,
        218
      ],
      "accounts": [
        {
          "name": "userAccount",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  117,
                  115,
                  101,
                  114
                ]
              },
              {
                "kind": "account",
                "path": "user"
              }
            ]
          }
        },
        {
          "name": "user",
          "writable": true,
          "signer": true
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": []
    },
    {
      "name": "delegateVote",
      "docs": [
        "Updates the delegation target for a user's voting power.",
        "Allows liquid democracy by enabling users to delegate their vote to another address.",
        "",
        "# Arguments",
        "* `ctx` - The context containing user account PDA and authority signer",
        "* `delegate` - The public key of the address to delegate voting power to",
        "",
        "# Returns",
        "* `Result<()>` - Success or error",
        "",
        "# Errors",
        "* Returns error if the authority doesn't match the user account owner"
      ],
      "discriminator": [
        12,
        116,
        204,
        68,
        87,
        205,
        40,
        205
      ],
      "accounts": [
        {
          "name": "userAccount",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  117,
                  115,
                  101,
                  114
                ]
              },
              {
                "kind": "account",
                "path": "authority"
              }
            ]
          }
        },
        {
          "name": "authority",
          "signer": true,
          "relations": [
            "userAccount"
          ]
        }
      ],
      "args": [
        {
          "name": "delegate",
          "type": "pubkey"
        }
      ]
    },
    {
      "name": "vote",
      "docs": [
        "Casts a vote on a proposal with weighted voting based on delegation count.",
        "The vote weight equals 1 (self) plus the number of users who have delegated to this voter.",
        "",
        "# Arguments",
        "* `ctx` - The context containing proposal, voter, and remaining accounts for delegation counting",
        "* `vote` - Boolean indicating vote direction (true = for, false = against)",
        "",
        "# Returns",
        "* `Result<()>` - Success or error",
        "",
        "# Errors",
        "* `AlreadyVoted` - If the voter has already voted on this proposal"
      ],
      "discriminator": [
        227,
        110,
        155,
        23,
        136,
        126,
        172,
        25
      ],
      "accounts": [
        {
          "name": "proposal",
          "writable": true
        },
        {
          "name": "voter",
          "signer": true
        }
      ],
      "args": [
        {
          "name": "vote",
          "type": "bool"
        }
      ]
    },
    {
      "name": "voteDelegated",
      "docs": [
        "Casts a delegated vote where the original voter has delegated their voting power.",
        "Validates the delegation chain and applies weighted voting based on the effective voter's delegation count.",
        "",
        "# Arguments",
        "* `ctx` - The context containing proposal, original voter, effective voter, and user account",
        "* `vote` - Boolean indicating vote direction (true = for, false = against)",
        "",
        "# Returns",
        "* `Result<()>` - Success or error",
        "",
        "# Errors",
        "* `InvalidDelegation` - If the delegation chain is invalid",
        "* `AlreadyVoted` - If the effective voter has already voted on this proposal"
      ],
      "discriminator": [
        109,
        218,
        148,
        74,
        172,
        240,
        0,
        225
      ],
      "accounts": [
        {
          "name": "proposal",
          "writable": true
        },
        {
          "name": "originalVoter",
          "signer": true
        },
        {
          "name": "effectiveVoter"
        },
        {
          "name": "voterUserAccount",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  117,
                  115,
                  101,
                  114
                ]
              },
              {
                "kind": "account",
                "path": "originalVoter"
              }
            ]
          }
        }
      ],
      "args": [
        {
          "name": "vote",
          "type": "bool"
        }
      ]
    }
  ],
  "accounts": [
    {
      "name": "proposal",
      "discriminator": [
        26,
        94,
        189,
        187,
        116,
        136,
        53,
        33
      ]
    },
    {
      "name": "user",
      "discriminator": [
        159,
        117,
        95,
        227,
        239,
        151,
        58,
        236
      ]
    }
  ],
  "errors": [
    {
      "code": 6000,
      "name": "alreadyVoted",
      "msg": "You have already voted on this proposal."
    },
    {
      "code": 6001,
      "name": "invalidDelegation",
      "msg": "Invalid delegation: the effective voter does not match the delegation chain."
    }
  ],
  "types": [
    {
      "name": "proposal",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "creator",
            "type": "pubkey"
          },
          {
            "name": "title",
            "type": "string"
          },
          {
            "name": "description",
            "type": "string"
          },
          {
            "name": "votesFor",
            "type": "u64"
          },
          {
            "name": "votesAgainst",
            "type": "u64"
          },
          {
            "name": "voters",
            "type": {
              "vec": "pubkey"
            }
          }
        ]
      }
    },
    {
      "name": "user",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "authority",
            "type": "pubkey"
          },
          {
            "name": "delegate",
            "type": "pubkey"
          }
        ]
      }
    }
  ]
};
