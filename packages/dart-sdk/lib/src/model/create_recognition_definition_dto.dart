//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_recognition_definition_dto.g.dart';

/// CreateRecognitionDefinitionDto
///
/// Properties:
/// * [code]
/// * [criteria]
/// * [criteriaKind]
/// * [audience]
/// * [altText]
/// * [correctionRule]
/// * [consentRef]
/// * [effectiveFrom]
/// * [effectiveTo]
@BuiltValue()
abstract class CreateRecognitionDefinitionDto
    implements
        Built<
          CreateRecognitionDefinitionDto,
          CreateRecognitionDefinitionDtoBuilder
        > {
  @BuiltValueField(wireName: r'code')
  String get code;

  @BuiltValueField(wireName: r'criteria')
  BuiltMap<String, JsonObject?> get criteria;

  @BuiltValueField(wireName: r'criteriaKind')
  String get criteriaKind;

  @BuiltValueField(wireName: r'audience')
  CreateRecognitionDefinitionDtoAudienceEnum get audience;
  // enum audienceEnum {  learner_and_authorised_staff,  };

  @BuiltValueField(wireName: r'altText')
  String get altText;

  @BuiltValueField(wireName: r'correctionRule')
  String get correctionRule;

  @BuiltValueField(wireName: r'consentRef')
  String get consentRef;

  @BuiltValueField(wireName: r'effectiveFrom')
  DateTime get effectiveFrom;

  @BuiltValueField(wireName: r'effectiveTo')
  DateTime? get effectiveTo;

  CreateRecognitionDefinitionDto._();

  factory CreateRecognitionDefinitionDto([
    void updates(CreateRecognitionDefinitionDtoBuilder b),
  ]) = _$CreateRecognitionDefinitionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateRecognitionDefinitionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateRecognitionDefinitionDto> get serializer =>
      _$CreateRecognitionDefinitionDtoSerializer();
}

class _$CreateRecognitionDefinitionDtoSerializer
    implements PrimitiveSerializer<CreateRecognitionDefinitionDto> {
  @override
  final Iterable<Type> types = const [
    CreateRecognitionDefinitionDto,
    _$CreateRecognitionDefinitionDto,
  ];

  @override
  final String wireName = r'CreateRecognitionDefinitionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateRecognitionDefinitionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'code';
    yield serializers.serialize(
      object.code,
      specifiedType: const FullType(String),
    );
    yield r'criteria';
    yield serializers.serialize(
      object.criteria,
      specifiedType: const FullType(BuiltMap, [
        FullType(String),
        FullType.nullable(JsonObject),
      ]),
    );
    yield r'criteriaKind';
    yield serializers.serialize(
      object.criteriaKind,
      specifiedType: const FullType(String),
    );
    yield r'audience';
    yield serializers.serialize(
      object.audience,
      specifiedType: const FullType(CreateRecognitionDefinitionDtoAudienceEnum),
    );
    yield r'altText';
    yield serializers.serialize(
      object.altText,
      specifiedType: const FullType(String),
    );
    yield r'correctionRule';
    yield serializers.serialize(
      object.correctionRule,
      specifiedType: const FullType(String),
    );
    yield r'consentRef';
    yield serializers.serialize(
      object.consentRef,
      specifiedType: const FullType(String),
    );
    yield r'effectiveFrom';
    yield serializers.serialize(
      object.effectiveFrom,
      specifiedType: const FullType(DateTime),
    );
    if (object.effectiveTo != null) {
      yield r'effectiveTo';
      yield serializers.serialize(
        object.effectiveTo,
        specifiedType: const FullType(DateTime),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateRecognitionDefinitionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(
      serializers,
      object,
      specifiedType: specifiedType,
    ).toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required CreateRecognitionDefinitionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.code = valueDes;
          break;
        case r'criteria':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltMap, [
                      FullType(String),
                      FullType.nullable(JsonObject),
                    ]),
                  )
                  as BuiltMap<String, JsonObject?>;
          result.criteria.replace(valueDes);
          break;
        case r'criteriaKind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.criteriaKind = valueDes;
          break;
        case r'audience':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CreateRecognitionDefinitionDtoAudienceEnum,
                    ),
                  )
                  as CreateRecognitionDefinitionDtoAudienceEnum;
          result.audience = valueDes;
          break;
        case r'altText':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.altText = valueDes;
          break;
        case r'correctionRule':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.correctionRule = valueDes;
          break;
        case r'consentRef':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.consentRef = valueDes;
          break;
        case r'effectiveFrom':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.effectiveFrom = valueDes;
          break;
        case r'effectiveTo':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.effectiveTo = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateRecognitionDefinitionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateRecognitionDefinitionDtoBuilder();
    final serializedList = (serialized as Iterable<Object?>).toList();
    final unhandled = <Object?>[];
    _deserializeProperties(
      serializers,
      serialized,
      specifiedType: specifiedType,
      serializedList: serializedList,
      unhandled: unhandled,
      result: result,
    );
    return result.build();
  }
}

class CreateRecognitionDefinitionDtoAudienceEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'learner_and_authorised_staff')
  static const CreateRecognitionDefinitionDtoAudienceEnum
  learnerAndAuthorisedStaff =
      _$createRecognitionDefinitionDtoAudienceEnum_learnerAndAuthorisedStaff;

  static Serializer<CreateRecognitionDefinitionDtoAudienceEnum>
  get serializer => _$createRecognitionDefinitionDtoAudienceEnumSerializer;

  const CreateRecognitionDefinitionDtoAudienceEnum._(String name) : super(name);

  static BuiltSet<CreateRecognitionDefinitionDtoAudienceEnum> get values =>
      _$createRecognitionDefinitionDtoAudienceEnumValues;
  static CreateRecognitionDefinitionDtoAudienceEnum valueOf(String name) =>
      _$createRecognitionDefinitionDtoAudienceEnumValueOf(name);
}
