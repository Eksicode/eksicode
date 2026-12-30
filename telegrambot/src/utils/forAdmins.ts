interface Context {
  from?: { id: number };
  message?: { from?: { id: number } };
  telegram: {
    getChatMember: (chatId: string | number, userId: number) => Promise<{ status: string }>;
  };
}

async function isAdmin(ctx: Context): Promise<boolean> {
  const adminChannelId = process.env.ADMIN_CH_ID;
  const userId = ctx.from?.id ?? ctx.message?.from?.id;

  if (!adminChannelId || !userId) {
    return false;
  }

  try {
    const check = await ctx.telegram.getChatMember(adminChannelId, userId);
    return Boolean(check && check.status !== 'kicked' && check.status !== 'left');
  } catch (e) {
    console.error(e);
    return false;
  }
}

async function forAdmins(ctx: Context, cb: (ctx: any) => any): Promise<any> {
  if (await isAdmin(ctx)) {
    return cb(ctx);
  }
}

export default forAdmins;
export { forAdmins, isAdmin };
