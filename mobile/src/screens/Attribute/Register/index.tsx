import React, {useEffect, useState} from "react";
import {Alert, ScrollView, Text, View} from 'react-native';
import TextInput from "../../../components/CustomTextInput";
import Select from "../../../components/Select";
import {PageRegister} from "../../../components/Page";
import {showSuccessToast} from "../../../components/toast";
import CheckBox from "../../../components/CheckBox";
import TextArea from "../../../components/TextArea";
import AuxiliaryButton from "../../../components/AuxiliaryButton";
import Box from "../../../components/Box";

import {constants} from "../../../constants";
import * as I from "../../../interfaces/interfaces";
import {alterAttribute, createAttribute, excludeAttribute} from "../../../controller/attribute.controller";
import {validateLogin, validateSuccess} from "../../../utils";

import AttributeOptionModal from "./AttributeOptionModal";
import AttributeOptionItem from "./AttributeOptionItem";

import {useTheme} from '../../../contexts/ThemeContext';
import {getStyleCadastro} from '../../../styles/styles.cadastro';
import {getAttributeCreateStyle} from "./styles";

const AttributeCreate = ({navigation, route}: { navigation: any, route: any }) => {
    const {theme} = useTheme();
    const styleCadastro = getStyleCadastro(theme);
    const attributeCreateStyle = getAttributeCreateStyle(theme);

    const attributeId = route.params?.data?.Id ?? 0;
    const attributeInternalId = route.params?.data?.InternalId ?? 0;
    const isEditing = route.params?.isEditing ?? false;
    const sourceScreen = route.params?.sourceScreen ?? "Attribute";
    const reference = route.params?.reference;

    const [loading, setLoading] = useState(false);
    const [name, setName] = useState<string>("");
    const [description, setDescription] = useState<string>("");
    const [dataType, setDataType] = useState<number>();
    const [status, setStatus] = useState<boolean>(true);
    const [options, setOptions] = useState<I.AttributeOption[]>([]);
    const [showOptionModal, setShowOptionModal] = useState(false);
    const [editingOption, setEditingOption] = useState<I.AttributeOption | null>(null);

    const isListOptions = dataType === constants.attributeDataType.listOptions.Id;

    useEffect(() => {
        if (isEditing) {
            loadDataSreen();
        }
    }, [])

    const loadDataSreen = () => {
        const data = route.params?.data;
        if (data != undefined) {
            setName(data.Name);
            setDescription(data.Description ?? "");
            setDataType(data.DataType);
            setStatus(data.Status === constants.status.active.Id);
            setOptions(data.Options ?? []);
        }
    };

    const handleBackClick = () => {
        navigation.goBack();
    };

    const handleTrashClick = async () => {
        Alert.alert("Atenção!",
            "Este atributo será excluído. Deseja continuar?",
            [
                {
                    text: "Não",
                    style: "cancel"
                },
                {
                    text: "Sim",
                    onPress: async () => {
                        let response = await excludeAttribute(attributeId, attributeInternalId);
                        validateLogin(response, navigation);
                        if (response.success)
                            showSuccessToast("Atributo excluído com sucesso.");
                        validateSuccess(response, navigation, sourceScreen);
                    }
                }
            ],
            {cancelable: false}
        );
    };

    const validateRequiredFields = () => {

        if (name === "" || name === null || name === undefined) {
            Alert.alert("Atenção!", "O nome deve ser informado.");
            return false;
        }

        if (dataType === 0 || dataType === null || dataType === undefined) {
            Alert.alert("Atenção!", "O tipo de dado deve ser selecionado.");
            return false;
        }

        if (isListOptions && options.length === 0) {
            Alert.alert("Atenção!", "Adicione ao menos uma opção para este atributo.");
            return false;
        }

        return true;
    }

    const serializeOptions = (items: I.AttributeOption[]) => {
        return items.map(({tempId, ...item}) => item);
    };

    const isSameOption = (left: I.AttributeOption, right: I.AttributeOption) => {
        if (left.tempId && right.tempId) {
            return left.tempId === right.tempId;
        }

        if (left.Id !== undefined && right.Id !== undefined) {
            return left.Id === right.Id;
        }

        return false;
    };

    const handleAddOption = () => {
        setEditingOption(null);
        setShowOptionModal(true);
    };

    const handleEditOption = (option: I.AttributeOption) => {
        setEditingOption(option);
        setShowOptionModal(true);
    };

    const handleDeleteOption = (option: I.AttributeOption) => {
        Alert.alert(
            "Atenção!",
            "Esta opção será excluída. Deseja continuar?",
            [
                {text: "Não", style: "cancel"},
                {
                    text: "Sim",
                    onPress: () => {
                        setOptions(prev =>
                            prev.filter(item => !isSameOption(item, option))
                        );
                    }
                }
            ],
            {cancelable: false}
        );
    };

    const handleSaveOption = (option: I.AttributeOption) => {
        setOptions(prev => {
            const next = prev.some(item => isSameOption(item, option))
                ? prev.map(item =>
                    isSameOption(item, option)
                        ? {...item, ...option}
                        : item
                )
                : [...prev, option];

            return next;
        });
    };

    const handleSaveClick = async () => {

        if (!validateRequiredFields()) return;

        setLoading(true);

        let attributeDTO = {} as I.Attribute;
        attributeDTO.Id = attributeId;
        attributeDTO.InternalId = attributeInternalId;
        attributeDTO.Name = name;
        attributeDTO.Description = description;
        attributeDTO.DataType = dataType ?? 1;
        attributeDTO.Status = status ? constants.status.active.Id : constants.status.inactive.Id;
        attributeDTO.Options = isListOptions ? serializeOptions(options) : [];

        let response: I.Response = {} as I.Response;
        if (isEditing)
            response = await alterAttribute(attributeDTO);
        else
            response = await createAttribute(attributeDTO);

        setLoading(false);

        validateLogin(response, navigation);
        if (response.success) {
            showSuccessToast(isEditing
                ? "Atributo atualizado com sucesso."
                : "Atributo cadastrado com sucesso.");
        }
        validateSuccess(response, navigation, sourceScreen, reference);
    };

    return (
        <PageRegister
            onTrashClick={handleTrashClick}
            onBackClick={handleBackClick}
            onSaveClick={handleSaveClick}
            helpType={"attribute_register"}
            isEditing={isEditing}
            isLoading={loading}>
            <View style={styleCadastro.areaFields}>
                <TextInput
                    text={"Nome"}
                    isMoveText={false}
                    value={name}
                    setValue={setName}
                />
                <TextArea
                    label="Descrição"
                    value={description}
                    setValue={setDescription}
                    placeholder="Digite a descrição (optional)"
                />
                <Select
                    label={"Tipo de dado"}
                    value={dataType ?? 1}
                    setValue={setDataType}
                    data={Object.values(constants.attributeDataType)}
                />
                {isListOptions ? (
                    <Box 
                        style={attributeCreateStyle.optionsBox}
                        title="Opções" 
                        description="Cadastre as opções disponíveis para este atributo."
                        borderType="dashed">
                        <View style={attributeCreateStyle.areaButtonAdd}>
                            <AuxiliaryButton
                                text="Adicionar opção"
                                onPress={handleAddOption}
                                icon="plus"
                                iconColor={theme.colors.quaternaryIcon}
                                type="secondary"
                            />
                        </View>
                        {options.length > 0 ? (
                            <ScrollView style={attributeCreateStyle.scrollOptions} nestedScrollEnabled>
                                {options.map((item, index) => (
                                    <AttributeOptionItem
                                        key={`${index}-${item.Id}`}
                                        data={item}
                                        onEdit={handleEditOption}
                                        onDelete={handleDeleteOption}
                                    />
                                ))}
                            </ScrollView>
                        ) : (
                            <View style={attributeCreateStyle.emptyState}>
                                <Text style={attributeCreateStyle.emptyStateText}>
                                    Nenhuma opção cadastrada.
                                </Text>
                            </View>
                        )}

                    </Box>
                ) : null}
                <View style={attributeCreateStyle.areaCard}>
                    <CheckBox
                        value={status}
                        onValueChange={setStatus}
                        label="Ativo"
                        description="Campos inativos não serão exibidos nas telas e não poderão ser utilizados."
                    />
                </View>
            </View>
            <AttributeOptionModal
                show={showOptionModal}
                setShow={setShowOptionModal}
                option={editingOption}
                existingOptions={options}
                onSave={handleSaveOption}
            />
        </PageRegister>
    );
}

export default AttributeCreate;
