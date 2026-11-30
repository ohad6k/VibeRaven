// Hosted tool signatures recorded by test/fixtures/hosted-mcp.json.
export const catalog = {
  "check_supabase_migrations": {
    "name": "check_supabase_migrations",
    "description": "Statically checks supplied Supabase migration text for RLS, Data API grants and supported concurrent-write patterns. Pass pasted SQL in sql or file contents in files. Creates a 24-hour summary link. For supported repairs, returns corrected_sql and a race_spec for race_two_users.\nUse hosted calls only for approved public or synthetic evidence. Never send private files, credentials, personal data, or identifiers.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "sql": {
          "type": "string",
          "minLength": 1,
          "description": "The SQL text of one migration file."
        },
        "files": {
          "type": "array",
          "minItems": 1,
          "maxItems": 50,
          "items": {
            "type": "object",
            "properties": {
              "path": {
                "type": "string",
                "minLength": 1,
                "maxLength": 300,
                "description": "The file path in the repo, for example supabase/migrations/20260101000000_init.sql. Migrations run in file name order."
              },
              "content": {
                "type": "string",
                "description": "The full text of the file."
              }
            },
            "required": [
              "path",
              "content"
            ],
            "additionalProperties": false
          },
          "description": "Several files: .sql migrations, and optionally supabase/config.toml, package.json and browser code files."
        },
        "repo": {
          "type": "string",
          "minLength": 3,
          "maxLength": 300,
          "description": "GitHub repository: https://github.com/owner/name, github.com/owner/name or owner/name."
        },
        "url": {
          "type": "string",
          "minLength": 3,
          "maxLength": 300,
          "description": "GitHub repository: https://github.com/owner/name, github.com/owner/name or owner/name."
        },
        "github_url": {
          "type": "string",
          "minLength": 3,
          "maxLength": 300,
          "description": "GitHub repository: https://github.com/owner/name, github.com/owner/name or owner/name."
        }
      },
      "additionalProperties": false,
      "oneOf": [
        {
          "required": [
            "sql"
          ]
        },
        {
          "required": [
            "files"
          ]
        },
        {
          "not": {
            "anyOf": [
              {
                "required": [
                  "sql"
                ]
              },
              {
                "required": [
                  "files"
                ]
              }
            ]
          }
        }
      ]
    }
  },
  "provider_playbook": {
    "name": "provider_playbook",
    "description": "provider_playbook({\"provider\":\"supabase\",\"topic\":\"grants\"})\nCall for a Supabase RLS, policy or Data API grants question when you need the documented setup or role behavior. Use a short topic such as rls or grants. Returns versioned setup guidance, gotchas, dated changes, integration seams, existing repo checks and planned live checks with official sources. Available packs: supabase. Pass topic to return matching items; for a specific error use search_guides, for dated changes use recent_provider_changes.\nLimits: guidance only; does not connect to providers, read your project, run checks or verify that a feature works. For RLS or grants, topic alone selects the Supabase pack.\nUse hosted calls only for approved public or synthetic evidence. Never send private files, credentials, personal data, or identifiers.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "provider": {
          "type": "string",
          "minLength": 1,
          "maxLength": 40,
          "pattern": "^[a-z][a-z0-9-]*$",
          "description": "Provider id, for example supabase. Unsupported ids return the available packs."
        },
        "topic": {
          "type": "string",
          "minLength": 1,
          "maxLength": 80,
          "description": "Optional words for the part you need, for example \"grants\" or \"auth redirect\". Only matching items are returned; with no match, the whole pack."
        }
      },
      "additionalProperties": false
    }
  },
  "recent_provider_changes": {
    "name": "recent_provider_changes",
    "description": "recent_provider_changes({\"provider\":\"supabase\",\"query\":\"42501\",\"limit\":5})\nUse when a provider update may explain changed behavior, or a deployment needs review against dated provider changes. Returns candidate changes, documented errors or symptoms, fixes, date meanings and official supporting sources. Filter by provider or redacted error keywords. For general troubleshooting use search_guides; for setup use provider_playbook. Available providers: anthropic, clerk, lovable, nextjs, openai, railway, stripe, supabase, vercel.\nLimits: guidance only; does not read your repo, connect to providers, run fixes or verify rollout, deployment or live behavior.\nUse hosted calls only for approved public or synthetic evidence. Never send private files, credentials, personal data, or identifiers.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "provider": {
          "type": "string",
          "enum": [
            "anthropic",
            "clerk",
            "lovable",
            "nextjs",
            "openai",
            "railway",
            "stripe",
            "supabase",
            "vercel"
          ],
          "description": "Optional lowercase provider id. Unsupported ids return the bounded available list."
        },
        "query": {
          "type": "string",
          "minLength": 1,
          "maxLength": 500,
          "description": "Optional redacted error text or public keywords. Remove credentials, private paths and personal data before calling."
        },
        "limit": {
          "type": "integer",
          "minimum": 1,
          "maximum": 8,
          "default": 5,
          "description": "Maximum entries, 1 to 8; default 5."
        }
      },
      "additionalProperties": false
    }
  },
  "race_two_users": {
    "name": "race_two_users",
    "description": "Can two users book the last seat or spend the same credit? Test the rule in offline PostgreSQL. For repairs, pass corrected_sql as sql and race_spec as spec. A completed passing repair check saves a shareable summary-only Proof Record. Portable v1 and legacy actor specs are also accepted.\nUse hosted calls only for approved public or synthetic evidence. Never send private files, credentials, personal data, or identifiers.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "sql": {
          "type": "string",
          "minLength": 1,
          "maxLength": 200000,
          "description": "Complete migration SQL, not a database connection string."
        },
        "github": {
          "type": "object",
          "properties": {
            "url": {
              "type": "string",
              "description": "https://github.com/owner/repo, public repositories only"
            },
            "commit": {
              "type": "string",
              "pattern": "^[0-9a-f]{40}$",
              "description": "Resolved immutable commit SHA; a branch name is refused."
            }
          },
          "required": [
            "url",
            "commit"
          ],
          "additionalProperties": false
        },
        "spec": {
          "anyOf": [
            {
              "type": "object",
              "properties": {
                "format": {
                  "const": "migration-fix-v1",
                  "type": "string"
                },
                "family": {
                  "enum": [
                    "counter",
                    "credits",
                    "booking",
                    "invite",
                    "unique_owner"
                  ],
                  "type": "string"
                },
                "table": {
                  "type": "string",
                  "maxLength": 70
                },
                "operation": {
                  "type": "string",
                  "maxLength": 70
                },
                "source_sha256": {
                  "type": "string",
                  "pattern": "^[a-f0-9]{64}$"
                }
              },
              "required": [
                "format",
                "family",
                "table",
                "source_sha256"
              ],
              "additionalProperties": false
            },
            {
              "type": "object",
              "properties": {
                "format": {
                  "type": "integer",
                  "const": 1
                },
                "rule": {
                  "type": "string",
                  "minLength": 1,
                  "maxLength": 300
                },
                "setup": {
                  "type": "string",
                  "maxLength": 20000
                },
                "requests": {
                  "type": "array",
                  "minItems": 2,
                  "maxItems": 2,
                  "items": {
                    "type": "object",
                    "properties": {
                      "id": {
                        "type": "string",
                        "pattern": "^[A-Za-z][A-Za-z0-9_]{0,15}$"
                      },
                      "role": {
                        "type": "string",
                        "enum": [
                          "anon",
                          "authenticated",
                          "service_role",
                          "postgres"
                        ]
                      },
                      "claims": {
                        "type": "object",
                        "description": "Synthetic claims only; never credentials or signed JWTs."
                      },
                      "statements": {
                        "type": "array",
                        "minItems": 1,
                        "maxItems": 3,
                        "items": {
                          "type": "string",
                          "minLength": 1,
                          "maxLength": 8000
                        }
                      }
                    },
                    "required": [
                      "statements"
                    ],
                    "additionalProperties": false
                  }
                },
                "invariant": {
                  "type": "string",
                  "minLength": 1,
                  "maxLength": 8000,
                  "description": "One SELECT returning the boolean rule that must hold."
                },
                "evidence": {
                  "type": "string",
                  "minLength": 1,
                  "maxLength": 8000,
                  "description": "Read-only SELECT of the relevant rows."
                },
                "isolation": {
                  "type": "array",
                  "minItems": 1,
                  "maxItems": 3,
                  "uniqueItems": true,
                  "contains": {
                    "const": "read committed"
                  },
                  "items": {
                    "type": "string",
                    "enum": [
                      "read committed",
                      "repeatable read",
                      "serializable"
                    ]
                  }
                },
                "uncertain": {
                  "type": "boolean"
                },
                "notes": {
                  "type": "string",
                  "maxLength": 4000
                }
              },
              "required": [
                "format",
                "rule",
                "setup",
                "requests",
                "invariant",
                "evidence"
              ],
              "additionalProperties": false
            },
            {
              "type": "object",
              "properties": {
                "rule": {
                  "type": "string",
                  "minLength": 1,
                  "maxLength": 300
                },
                "setup": {
                  "type": "string",
                  "maxLength": 20000
                },
                "actors": {
                  "type": "array",
                  "minItems": 2,
                  "maxItems": 3,
                  "items": {
                    "type": "object",
                    "properties": {
                      "id": {
                        "type": "string",
                        "pattern": "^[A-Za-z][A-Za-z0-9_]{0,15}$"
                      },
                      "role": {
                        "type": "string",
                        "enum": [
                          "anon",
                          "authenticated",
                          "service_role",
                          "postgres"
                        ]
                      },
                      "userId": {
                        "type": "string",
                        "description": "Optional synthetic UUID; used as claims.sub"
                      },
                      "claims": {
                        "type": "object",
                        "description": "Synthetic JWT claims only, never a signed JWT or real credentials"
                      },
                      "steps": {
                        "type": "array",
                        "minItems": 1,
                        "maxItems": 3,
                        "items": {
                          "anyOf": [
                            {
                              "type": "string",
                              "minLength": 1,
                              "maxLength": 8000
                            },
                            {
                              "type": "object",
                              "properties": {
                                "rpc": {
                                  "type": "object",
                                  "properties": {
                                    "function": {
                                      "type": "string",
                                      "pattern": "^[a-z_][a-z_0-9]*\\.[a-z_][a-z_0-9]*$"
                                    },
                                    "args": {
                                      "type": "array",
                                      "maxItems": 8,
                                      "items": {}
                                    }
                                  },
                                  "required": [
                                    "function"
                                  ],
                                  "additionalProperties": false
                                }
                              },
                              "required": [
                                "rpc"
                              ],
                              "additionalProperties": false
                            }
                          ]
                        }
                      }
                    },
                    "required": [
                      "id",
                      "role",
                      "steps"
                    ],
                    "additionalProperties": false
                  }
                },
                "assertion": {
                  "type": "string",
                  "minLength": 1,
                  "maxLength": 8000,
                  "description": "SELECT returning exactly one non-null boolean that must stay true"
                },
                "evidence": {
                  "type": "string",
                  "minLength": 1,
                  "maxLength": 8000,
                  "description": "Read-only SELECT of the relevant rows, preferably with ORDER BY; max 25 returned"
                },
                "isolation": {
                  "type": "array",
                  "minItems": 1,
                  "maxItems": 3,
                  "uniqueItems": true,
                  "items": {
                    "type": "string",
                    "enum": [
                      "read committed",
                      "repeatable read",
                      "serializable"
                    ]
                  }
                }
              },
              "required": [
                "rule",
                "actors",
                "assertion",
                "evidence"
              ],
              "additionalProperties": false
            }
          ]
        },
        "maxOrders": {
          "type": "integer",
          "minimum": 1,
          "maximum": 240,
          "default": 120
        },
        "replayToken": {
          "type": "string",
          "maxLength": 2048,
          "description": "From a previous result. Send the same input including maxOrders."
        }
      },
      "additionalProperties": false,
      "oneOf": [
        {
          "required": [
            "sql"
          ],
          "not": {
            "required": [
              "github"
            ]
          }
        },
        {
          "required": [
            "github"
          ],
          "not": {
            "required": [
              "sql"
            ]
          }
        },
        {
          "not": {
            "anyOf": [
              {
                "required": [
                  "sql"
                ]
              },
              {
                "required": [
                  "github"
                ]
              }
            ]
          }
        }
      ]
    }
  },
  "explain_finding": {
    "name": "explain_finding",
    "description": "explain_finding({\"gap_id\":\"rls_disabled\"})\nUse after a check returns a finding id, such as rls_disabled or env_var_drift, to understand and fix that VibeRaven 1.10.0 finding. Returns detection scope, impact, fix guidance and coverage limits quoted from viberaven.dev with source links. Unknown ids return found: false and known ids. For a raw error without a finding id, use search_guides.\nLimits: explains published rules only; does not read your repo, database or Vercel project.\nUse hosted calls only for approved public or synthetic evidence. Never send private files, credentials, personal data, or identifiers.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "gap_id": {
          "type": "string",
          "minLength": 1,
          "maxLength": 100,
          "description": "The finding id as printed by VibeRaven, for example rls_disabled."
        }
      },
      "additionalProperties": false
    }
  },
  "search_guides": {
    "name": "search_guides",
    "description": "search_guides({\"query\":\"Supabase 42501 permission denied for table\"})\nTroubleshoot a provider error from its message alone. Covers Supabase grants, RLS, Realtime and auth; Clerk middleware and sessions; Better Auth origins and OAuth callbacks; Vercel environment variables and deployments; Stripe webhooks; or Storybook environment variables and 404s. Search published viberaven.dev guides by keywords or error text; returns up to 5 titles, URLs and short answers. Also covers Lovable + Supabase launch checks and client handoff. Distinguishes a closest guide from a direct match.\nLimits: searches the indexed published guides only; does not browse the web or read your project.\nUse hosted calls only for approved public or synthetic evidence. Never send private files, credentials, personal data, or identifiers.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "query": {
          "type": "string",
          "minLength": 1,
          "maxLength": 4000,
          "description": "A few keywords or the exact error text, for example \"supabase tables missing rls\". Long text is searched by its first 200 characters."
        }
      },
      "additionalProperties": false
    }
  }
};
