export const homeHtml = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>AuthOne — Users</title>
    <script src="https://cdn.jsdelivr.net/npm/@tailwindcss/browser@4"></script>
    <script src="https://unpkg.com/vue@3/dist/vue.global.prod.js"></script>
    <style>
      [v-cloak] {
        display: none;
      }
    </style>
  </head>
  <body class="min-h-screen bg-slate-50 text-slate-900 antialiased">
    <div id="app" v-cloak class="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
      <!-- Header -->
      <header class="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div class="flex items-center gap-2.5">
            <h1 class="text-2xl font-semibold tracking-tight text-slate-900">AuthOne</h1>
            <span
              v-if="environment"
              :class="[
                'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ring-1 ring-inset',
                environment === 'production'
                  ? 'bg-red-50 text-red-700 ring-red-600/20'
                  : environment === 'staging'
                    ? 'bg-amber-50 text-amber-700 ring-amber-600/20'
                    : 'bg-sky-50 text-sky-700 ring-sky-600/20',
              ]"
            >
              {{ environment }}
            </span>
          </div>
          <p class="mt-1 text-sm text-slate-500">Manage registered users</p>
        </div>
        <div class="flex items-center gap-3">
          <span
            class="inline-flex items-center rounded-full bg-slate-200/80 px-3 py-1 text-xs font-medium text-slate-700"
          >
            {{ users.length }} {{ users.length === 1 ? 'user' : 'users' }}
          </span>
          <button
            type="button"
            @click="fetchUsers"
            :disabled="loading"
            class="inline-flex items-center rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 shadow-xs transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {{ loading ? 'Refreshing...' : 'Refresh' }}
          </button>
        </div>
      </header>

      <!-- Feedback Banner -->
      <div
        v-if="notice"
        :class="[
          'mb-6 flex items-center justify-between rounded-lg border px-4 py-3 text-sm',
          notice.type === 'error'
            ? 'border-red-200 bg-red-50 text-red-700'
            : 'border-emerald-200 bg-emerald-50 text-emerald-700',
        ]"
      >
        <span>{{ notice.message }}</span>
        <button
          type="button"
          @click="notice = null"
          class="ml-4 text-xs font-medium underline opacity-75 hover:opacity-100"
        >
          Dismiss
        </button>
      </div>

      <!-- Create User Form -->
      <section class="mb-8 rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <h2 class="text-base font-semibold text-slate-900">Create User</h2>
        <p class="mt-1 text-sm text-slate-500">
          Creates a user with email &amp; password credentials via Better Auth.
        </p>

        <form @submit.prevent="createUser" class="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label for="name" class="block text-xs font-medium text-slate-700">Name</label>
            <input
              id="name"
              v-model.trim="form.name"
              type="text"
              required
              placeholder="Jane Doe"
              class="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder-slate-400 shadow-xs focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
            />
          </div>

          <div>
            <label for="email" class="block text-xs font-medium text-slate-700">Email</label>
            <input
              id="email"
              v-model.trim="form.email"
              type="email"
              required
              placeholder="jane@example.com"
              class="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder-slate-400 shadow-xs focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
            />
          </div>

          <div>
            <label for="password" class="block text-xs font-medium text-slate-700">
              Password <span class="font-normal text-slate-400">(min 4 chars)</span>
            </label>
            <input
              id="password"
              v-model="form.password"
              type="password"
              required
              minlength="4"
              placeholder="••••"
              class="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder-slate-400 shadow-xs focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
            />
          </div>

          <div class="sm:col-span-3 flex justify-end">
            <button
              type="submit"
              :disabled="creating"
              class="inline-flex items-center rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white shadow-xs transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {{ creating ? 'Creating...' : 'Create User' }}
            </button>
          </div>
        </form>
      </section>

      <!-- Registered Users Table -->
      <section class="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
        <div class="border-b border-slate-200 px-6 py-4">
          <h2 class="text-base font-semibold text-slate-900">Registered Users</h2>
        </div>

        <div v-if="loading && users.length === 0" class="px-6 py-12 text-center text-sm text-slate-500">
          Loading users...
        </div>

        <div v-else-if="users.length === 0" class="px-6 py-12 text-center text-sm text-slate-500">
          No registered users yet. Create one using the form above.
        </div>

        <div v-else class="overflow-x-auto">
          <table class="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead class="bg-slate-50 text-xs font-medium uppercase tracking-wider text-slate-500">
              <tr>
                <th class="px-6 py-3">User</th>
                <th class="px-6 py-3">Status</th>
                <th class="px-6 py-3">Created</th>
                <th class="px-6 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 bg-white">
              <tr v-for="user in users" :key="user.id" class="hover:bg-slate-50/70">
                <td class="px-6 py-4">
                  <div class="font-medium text-slate-900">{{ user.name || '(no name)' }}</div>
                  <div class="text-xs text-slate-500">{{ user.email }}</div>
                  <div class="mt-0.5 font-mono text-[11px] text-slate-400">{{ user.id }}</div>
                </td>
                <td class="px-6 py-4 whitespace-nowrap">
                  <span
                    :class="[
                      'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium',
                      user.emailVerified
                        ? 'bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-600/20'
                        : 'bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-600/20',
                    ]"
                  >
                    {{ user.emailVerified ? 'Verified' : 'Unverified' }}
                  </span>
                </td>
                <td class="px-6 py-4 whitespace-nowrap text-xs text-slate-500">
                  {{ formatDate(user.createdAt) }}
                </td>
                <td class="px-6 py-4 whitespace-nowrap text-right">
                  <template v-if="confirmDeleteId === user.id">
                    <span class="mr-2 text-xs text-slate-500">Delete?</span>
                    <button
                      type="button"
                      @click="deleteUser(user.id)"
                      :disabled="deletingId === user.id"
                      class="mr-1.5 inline-flex items-center rounded-md bg-red-600 px-2.5 py-1 text-xs font-medium text-white transition hover:bg-red-700 disabled:opacity-50"
                    >
                      {{ deletingId === user.id ? 'Deleting...' : 'Confirm' }}
                    </button>
                    <button
                      type="button"
                      @click="confirmDeleteId = null"
                      :disabled="deletingId === user.id"
                      class="inline-flex items-center rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
                    >
                      Cancel
                    </button>
                  </template>
                  <button
                    v-else
                    type="button"
                    @click="confirmDeleteId = user.id"
                    class="inline-flex items-center rounded-md border border-red-200 bg-white px-2.5 py-1 text-xs font-medium text-red-600 transition hover:border-red-300 hover:bg-red-50"
                  >
                    Delete
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>

    <script>
      const { createApp, ref, onMounted } = Vue;

      createApp({
        setup() {
          const users = ref([]);
          const environment = ref("");
          const loading = ref(false);
          const creating = ref(false);
          const deletingId = ref(null);
          const confirmDeleteId = ref(null);
          const notice = ref(null);
          const form = ref({ name: "", email: "", password: "" });

          function showNotice(type, message) {
            notice.value = { type, message };
          }

          function formatDate(value) {
            if (!value) return "—";
            const date = new Date(value);
            if (Number.isNaN(date.getTime())) return String(value);
            return date.toLocaleString();
          }

          async function fetchUsers() {
            loading.value = true;
            try {
              const res = await fetch("/api/users");
              const data = await res.json();
              if (!res.ok) {
                throw new Error(data.error || "Failed to load users");
              }
              users.value = data.users || [];
              if (data.environment) environment.value = data.environment;
            } catch (err) {
              showNotice("error", err instanceof Error ? err.message : "Failed to load users");
            } finally {
              loading.value = false;
            }
          }

          async function createUser() {
            creating.value = true;
            notice.value = null;
            try {
              const res = await fetch("/api/users", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(form.value),
              });
              const data = await res.json();
              if (!res.ok) {
                throw new Error(data.error || "Failed to create user");
              }
              form.value = { name: "", email: "", password: "" };
              showNotice("success", \`Created user \${data.user.email}\`);
              await fetchUsers();
            } catch (err) {
              showNotice("error", err instanceof Error ? err.message : "Failed to create user");
            } finally {
              creating.value = false;
            }
          }

          async function deleteUser(id) {
            deletingId.value = id;
            notice.value = null;
            try {
              const res = await fetch(\`/api/users/\${encodeURIComponent(id)}\`, {
                method: "DELETE",
              });
              const data = await res.json();
              if (!res.ok) {
                throw new Error(data.error || "Failed to delete user");
              }
              users.value = users.value.filter((u) => u.id !== id);
              confirmDeleteId.value = null;
              showNotice("success", "User deleted");
            } catch (err) {
              showNotice("error", err instanceof Error ? err.message : "Failed to delete user");
            } finally {
              deletingId.value = null;
            }
          }

          onMounted(fetchUsers);

          return {
            users,
            environment,
            loading,
            creating,
            deletingId,
            confirmDeleteId,
            notice,
            form,
            formatDate,
            fetchUsers,
            createUser,
            deleteUser,
          };
        },
      }).mount("#app");
    </script>
  </body>
</html>
`;
