import * as I from '../interfaces/interfaces';
import TransactionIncidence from "./Transaction/Register/Incidence";

export type RootStackParamList = { 
    Preload: undefined; 
    SignIn: undefined;
    SignUp: undefined;
    Validation: { data: I.User | null } | undefined;
    RecoveryLogin: { login: string } | undefined;
    RecoveryValidation: { login: string } | undefined;
    RecoveryPassword: { login: string, verificationToken: string } | undefined;
    Home: undefined;
    UserAccount: undefined;
    ChangePassword: undefined;
    DeleteAccount: { login: string } | undefined;
    Dashboard: undefined;
    Portfolio: undefined;
    PortfolioRegister: { isEditing: boolean, data: I.Portfolio | null, sourceScreen: string | null, reference: string } | undefined;
    PortfolioView: { data: I.Portfolio | null, sourceScreen: string | null, reference: string } | undefined;
    Account: undefined;
    AccountCreate: { isEditing: boolean, data: I.Portfolio | null, sourceScreen: string | null, reference: string } | undefined;
    Transaction: undefined;
    TransactionCreate: {
        isEditing: boolean,
        internalId: number | null,
        sourceScreen?: string,
        reference?: string,
        referenceId?: number,
        actionNavigation?: boolean
    } | undefined;
    TransactionIncidence: {isEditing: boolean, data: I.Transaction | null } | undefined;
    Category: { actionNavigation: string } | undefined;
    CategoryCreate: {isEditing: boolean, data: I.Category | null, sourceScreen: string | null, reference: string } | undefined;
    Attribute: { actionNavigation: string } | undefined;
    AttributeCreate: {isEditing: boolean, data: I.Attribute | null, sourceScreen: string | null, reference: string } | undefined;
    Operation: undefined;
    OperationCreate: {isEditing: boolean, data: I.Operation | null } | undefined;
    OperationRole: undefined;
    OperationRoleCreate: {isEditing: boolean, data: I.OperationRole | null } | undefined;
    TotalizerRole: undefined;
    TotalizerRoleCreate: {isEditing: boolean, data: I.TotalizerRole | null } | undefined;
    MainTab: undefined;
};