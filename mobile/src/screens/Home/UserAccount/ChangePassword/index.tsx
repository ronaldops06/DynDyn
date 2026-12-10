import React, {useState} from "react";
import {Alert, SafeAreaView, ScrollView, TouchableOpacity, View} from 'react-native';
import TextInput from "../../../../components/CustomTextInput";
import Button from "../../../../components/Button";
import {showSuccessToast} from "../../../../components/toast";
import VisibilityOffIcon from "../../../../assets/visibility_off.svg";
import VisibilityIcon from "../../../../assets/visibility.svg";
import PrevIcon from "../../../../assets/nav_prev.svg";

import * as I from "../../../../interfaces/interfaces";
import {encrypt, getUserByStorage, validateLogin, validateSuccess} from "../../../../utils";

import {alterPasswordUser} from "../../../../controller/user.controller";

import {useTheme} from '../../../../contexts/ThemeContext';
import {getStyle} from "../../../../styles/styles";
import {getStyleCadastro} from '../../../../styles/styles.cadastro';
import {getChangePasswordStyle} from "./styles";

const ChangePassword = ({navigation, route}) => {
    const { theme } = useTheme();
    const style = getStyle(theme);
    const styleCadastro = getStyleCadastro(theme);
    const changePasswordStyle = getChangePasswordStyle(theme);

    const [oldPassword, setOldPassword] = useState("");
    const [newPassword, setNewPassword] = useState("");
    const [newPasswordConfirm, setNewPasswordConfirm] = useState("");
    const [showOldPassword, setShowOldPassword] = useState(false);
    const [showPassword, setShowPassword] = useState(false);
    const [showPasswordConfirm, setShowPasswordConfirm] = useState(false);
    const [loading, setLoading] = useState(false);
        
    const handleBackClick = () => {
        navigation.goBack();
    };

    const validateRequiredFields = () => {

        if (oldPassword === "") {
            Alert.alert("A senha atual deve ser informada.");
            return false;
        }

        if (newPassword.length < 8) {
            Alert.alert("A nova senha deve ter no mínimo 8 caracteres.");
            return false;
        }
        
        if (newPassword !== newPasswordConfirm) {
            Alert.alert("A senha de confirmação não corresponde com a nova senha.");
            return false;
        }
        
        return true;
    }

    const handleSaveClick = async () => {

        if (!validateRequiredFields()) return;
        
        setLoading(true);
        let user = await getUserByStorage();
        if (user === null)
            navigation.navigate("SignIn");
        
        let userDto = {} as I.ChangePasswordUser;
        userDto.Login = user?.Login ?? "";
        userDto.Password = await encrypt(oldPassword);
        userDto.NewPassword = await encrypt(newPassword);

        let response =  await alterPasswordUser(userDto);
        setLoading(false);
        
        validateLogin(response, navigation);
        if (response.success)
            showSuccessToast("Senha alterada com sucesso.");
        validateSuccess(response, navigation, 'UserAccount');
    };

    return (
        <SafeAreaView style={[style.container, style.containerCadastro]}>
            <ScrollView style={style.scrollCadastro}>
                <View style={styleCadastro.viewHeaderCadastro}>
                    <TouchableOpacity
                        style={styleCadastro.buttonBack}
                        onPress={handleBackClick}>
                        <PrevIcon width="40" height="40" fill={theme.colors.primaryIcon}/>
                    </TouchableOpacity>
                </View>
                <View style={styleCadastro.viewBodyCadastro}>
                    <View style={changePasswordStyle.areaFields}>
                        <TextInput
                            text={"Senha atual"}
                            value={oldPassword}
                            setValue={setOldPassword}
                            secureTextEntry={!showOldPassword}
                            icon={showOldPassword ? <VisibilityOffIcon width={30} fill={theme.colors.quaternaryIcon}/> : <VisibilityIcon width={30} fill={theme.colors.quaternaryIcon}/>}
                            onPressIcon={() => setShowOldPassword(!showOldPassword)}
                        />
                        <TextInput
                            text={"Nova senha"}
                            value={newPassword}
                            setValue={setNewPassword}
                            secureTextEntry={!showPassword}
                            icon={showPassword ? <VisibilityOffIcon width={30} fill={theme.colors.quaternaryIcon}/> : <VisibilityIcon width={30} fill={theme.colors.quaternaryIcon}/>}
                            onPressIcon={() => setShowPassword(!showPassword)}
                        />
                        <TextInput
                            text={"Repetir a nova senha"}
                            value={newPasswordConfirm}
                            setValue={setNewPasswordConfirm}
                            secureTextEntry={!showPasswordConfirm}
                            icon={showPasswordConfirm ? <VisibilityOffIcon width={30} fill={theme.colors.quaternaryIcon}/> : <VisibilityIcon width={30} fill={theme.colors.quaternaryIcon}/>}
                            onPressIcon={() => setShowPasswordConfirm(!showPasswordConfirm)}
                        />
                    </View>
                    <View style={changePasswordStyle.areaButtonSave}>
                        <Button
                            label={"Alterar"}
                            onPress={handleSaveClick}
                            loading={loading}
                            disabled={loading}
                        />
                    </View>
                </View>
            </ScrollView>
        </SafeAreaView>
    );
}

export default ChangePassword;