window.FSGSavedFarms = (() => {
  'use strict';
  const table = 'fsg_saved_farms';
  const columns = 'id,name,setup,progress,setup_version,progress_version';

  async function result(query) {
    const { data, error } = await query;
    if (error) throw new Error(error.message);
    return data;
  }

  function save(client, farm, field, value, extra = {}) {
    const version = field + '_version';
    return result(client.from(table).update({
      ...extra, [field]: value, [version]: farm[version] + 1
    }).eq('id', farm.id).eq(version, farm[version]).select(columns).maybeSingle());
  }

  return {
    saveSettings: (client, farm, setup, name, progress) => {
      if (!progress) return save(client, farm, 'setup', setup, {name});
      return result(client.from(table).update({
        name, setup, progress,
        setup_version: farm.setup_version + 1,
        progress_version: farm.progress_version + 1
      }).eq('id', farm.id).eq('setup_version', farm.setup_version)
        .eq('progress_version', farm.progress_version).select(columns).maybeSingle());
    },
        list: client => result(client.from(table).select('id,name,picture:setup->>farmPicture').order('name')),
    get: (client, id) => result(client.from(table).select(columns).eq('id', id).maybeSingle()),
    create: (client, values) => result(client.from(table).insert(values).select(columns).single()),
    remove: (client, id) => result(client.from(table).delete().eq('id', id).select('id').maybeSingle()),
    save
  };
})();
