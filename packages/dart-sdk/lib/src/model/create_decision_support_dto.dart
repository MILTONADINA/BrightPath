//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_decision_support_dto.g.dart';

/// CreateDecisionSupportDto
///
/// Properties:
/// * [explanation] - Human-readable explanation of why the proposal is offered
/// * [sourceFields] - Closed list of the incident fields the proposal draws on
@BuiltValue()
abstract class CreateDecisionSupportDto
    implements
        Built<CreateDecisionSupportDto, CreateDecisionSupportDtoBuilder> {
  /// Human-readable explanation of why the proposal is offered
  @BuiltValueField(wireName: r'explanation')
  String get explanation;

  /// Closed list of the incident fields the proposal draws on
  @BuiltValueField(wireName: r'source_fields')
  BuiltList<CreateDecisionSupportDtoSourceFieldsEnum> get sourceFields;
  // enum sourceFieldsEnum {  severity_category,  prior_allegation_count,  incident_type,  incident_date,  };

  CreateDecisionSupportDto._();

  factory CreateDecisionSupportDto([
    void updates(CreateDecisionSupportDtoBuilder b),
  ]) = _$CreateDecisionSupportDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateDecisionSupportDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateDecisionSupportDto> get serializer =>
      _$CreateDecisionSupportDtoSerializer();
}

class _$CreateDecisionSupportDtoSerializer
    implements PrimitiveSerializer<CreateDecisionSupportDto> {
  @override
  final Iterable<Type> types = const [
    CreateDecisionSupportDto,
    _$CreateDecisionSupportDto,
  ];

  @override
  final String wireName = r'CreateDecisionSupportDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateDecisionSupportDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'explanation';
    yield serializers.serialize(
      object.explanation,
      specifiedType: const FullType(String),
    );
    yield r'source_fields';
    yield serializers.serialize(
      object.sourceFields,
      specifiedType: const FullType(BuiltList, [
        FullType(CreateDecisionSupportDtoSourceFieldsEnum),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateDecisionSupportDto object, {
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
    required CreateDecisionSupportDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'explanation':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.explanation = valueDes;
          break;
        case r'source_fields':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(CreateDecisionSupportDtoSourceFieldsEnum),
                    ]),
                  )
                  as BuiltList<CreateDecisionSupportDtoSourceFieldsEnum>;
          result.sourceFields.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateDecisionSupportDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateDecisionSupportDtoBuilder();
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

class CreateDecisionSupportDtoSourceFieldsEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'severity_category')
  static const CreateDecisionSupportDtoSourceFieldsEnum severityCategory =
      _$createDecisionSupportDtoSourceFieldsEnum_severityCategory;
  @BuiltValueEnumConst(wireName: r'prior_allegation_count')
  static const CreateDecisionSupportDtoSourceFieldsEnum priorAllegationCount =
      _$createDecisionSupportDtoSourceFieldsEnum_priorAllegationCount;
  @BuiltValueEnumConst(wireName: r'incident_type')
  static const CreateDecisionSupportDtoSourceFieldsEnum incidentType =
      _$createDecisionSupportDtoSourceFieldsEnum_incidentType;
  @BuiltValueEnumConst(wireName: r'incident_date')
  static const CreateDecisionSupportDtoSourceFieldsEnum incidentDate =
      _$createDecisionSupportDtoSourceFieldsEnum_incidentDate;

  static Serializer<CreateDecisionSupportDtoSourceFieldsEnum> get serializer =>
      _$createDecisionSupportDtoSourceFieldsEnumSerializer;

  const CreateDecisionSupportDtoSourceFieldsEnum._(String name) : super(name);

  static BuiltSet<CreateDecisionSupportDtoSourceFieldsEnum> get values =>
      _$createDecisionSupportDtoSourceFieldsEnumValues;
  static CreateDecisionSupportDtoSourceFieldsEnum valueOf(String name) =>
      _$createDecisionSupportDtoSourceFieldsEnumValueOf(name);
}
