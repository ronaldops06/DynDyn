import {Category} from "../interfaces/interfaces";
import { openDatabase } from "./database";
import {constants} from "../constants";
import {ResultSet} from "react-native-sqlite-storage";
import {formatSaoPauloDateTime} from "../dateTime";

export const createTableCategory = async () => {
    const db = await openDatabase();

    await db.executeSql(`
      CREATE TABLE IF NOT EXISTS categories (
        internal_id  INTEGER PRIMARY KEY AUTOINCREMENT,
        id           NUMBER,
        name         TEXT,
        type         NUMBER,
        status       NUMBER,
        data_criacao TEXT,
        data_alteracao TEXT,
        reference    TEXT
      );
    `);

    await db.executeSql(`CREATE INDEX IF NOT EXISTS idx_categories_id ON categories (id);`);
    await db.executeSql(`CREATE INDEX IF NOT EXISTS idx_categories_type ON categories (type);`);
    await db.executeSql(`CREATE INDEX IF NOT EXISTS idx_categories_reference ON categories (reference);`);
};

export const insertCategory = async (userLogin: string, category: Category): Promise<Category> => {
    
    const db = await openDatabase();
    const { Id,
            Name, 
            Type, 
            Status,
            DataCriacao, 
            DataAlteracao } = category;

    const result = await db.executeSql(
      'INSERT INTO categories '
                + '( id'
                + ', name'
                + ', type'
                + ', status'
                + ', data_criacao'
                + ', data_alteracao'
                + ', reference'
                + ') VALUES (?, ?, ?, ?, ?, ?, ?)',
      [ Id,
        Name, 
        Type, 
        Status, 
        formatSaoPauloDateTime(DataCriacao),
        formatSaoPauloDateTime(DataAlteracao),
        userLogin]
    );

    category.InternalId = result[0].insertId;

    return category;
};

export const updateCategory = async (category: Category): Promise<Category> => {
    const db = await openDatabase();
    const { Id,
            Name, 
            Type, 
            Status,
            DataCriacao,
            DataAlteracao,
            InternalId
            } = category;

    await db.executeSql(
        'UPDATE categories '
        + 'SET id = ?'
            + ', name = ?'
            + ', type = ?'
            + ', status = ?'
            + ', data_criacao = ?'
            + ', data_alteracao = ?'
        + 'WHERE internal_id = ?',
        [ Id,
        Name, 
        Type, 
        Status,
        formatSaoPauloDateTime(DataCriacao),
        formatSaoPauloDateTime(DataAlteracao),
        InternalId
        ]
    );
    
    return category;
};

export const deleteInternalCategory = async (internalId: number) => {
    const db = await openDatabase();
    await db.executeSql(
        'DELETE FROM categories' +
        ' WHERE internal_id = ?'
        , [internalId]);
};

export const deleteInternalCategoryByExternalId = async (userLogin: string, id: number) => {
    const db = await openDatabase();
    await db.executeSql(
        'DELETE FROM categories' +
        ' WHERE reference = ?' +
        '   AND id = ?'
        , [userLogin,
            id]);
};

export const deleteAllCategories = async (userLogin: string) => {
    const db = await openDatabase();
    await db.executeSql(
        'DELETE' +
        '  FROM categories' +
        ' WHERE reference = ?', [userLogin]);
}

export const selectAllCategories = async (userLogin: string, type: number | null, pageNumber: number | null, activated: boolean | null): Promise<Category[]> => {
    const db = await openDatabase();
    
    let results: ResultSet[];
    let query = 'SELECT *' + 
        '  FROM categories' +
        ' WHERE reference = ?';
    
    let params = [];
    params.push(userLogin);
    
    if (type){
        query += ' AND type = ?';
        params.push(type);
    }
    
    if (activated !== null){
        query += ' AND status = ?';
        params.push(activated);
    }

    query += ' ORDER BY name';
    
    if (pageNumber){
        query += ' LIMIT ?' +
                 ' OFFSET ?';
        params.push(constants.pageSize);
        params.push((pageNumber - 1) * constants.pageSize);
    }
    
    results = await db.executeSql(query, params);
    
    const categories: Category[] = [];
    results.map(async result => {
        for (let i = 0; i < result.rows.length; i++) {
            categories.push(await formatResult(result.rows.item(i)));
        }
    });

    return categories;
};

export const selectContAllCategories = async (userLogin: string, type: number | null): Promise<number> => {
    const db = await openDatabase();
    
    let query = 'SELECT * ' +
        '  FROM categories ' +
        ' WHERE reference = ?';

    let params = [];
    params.push(userLogin);

    if (type){
        query += ' AND type = ?';
        params.push(type);
    }
    
    const results = await db.executeSql(query, params);

    let count: number = 0;
    results.forEach(result => {
        count += result.rows.length;
    });

    return count
};

export const selectCategoryById = async (userLogin: string, id: number): Promise<Category | undefined> => {
    const db = await openDatabase();

    const result = await db.executeSql(
        'SELECT * ' +
        '  FROM categories ' +
        ' WHERE reference = ?' +
        '   AND id        = ?'
        , [userLogin, id]);

    return result[0]?.rows.length > 0 ? formatResult(result[0]?.rows?.item(0)) : undefined;
}

const formatResult = (item: any): Category => {
    const category: Category = {
        InternalId: item.internal_id,
        Id: item.id,
        Name: item.name,
        Type: item.type,
        Status: item.status,
        DataCriacao: item.data_criacao,
        DataAlteracao: item.data_alteracao,
    }

    return category;
}