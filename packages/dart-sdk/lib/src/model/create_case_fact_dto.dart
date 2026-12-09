//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_case_fact_dto.g.dart';

/// CreateCaseFactDto
///
/// Properties:
/// * [intentId] - Client-generated intent id; a replay with it yields one fact
/// * [factKind] - The independent case fact being recorded
/// * [reasonCode] - Closed reason code for this fact (lowercase, underscores)
@BuiltValue()
abstract class CreateCaseFactDto
    implements Built<CreateCaseFactDto, CreateCaseFactDtoBuilder> {
  /// Client-generated intent id; a replay with it yields one fact
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// The independent case fact being recorded
  @BuiltValueField(wireName: r'fact_kind')
  CreateCaseFactDtoFactKindEnum get factKind;
  // enum factKindEnum {  protective_measure,  investigation,  allegation,  evidence_disclosure,  finding,  sanction,  appeal,  correction,  restoration,  };

  /// Closed reason code for this fact (lowercase, underscores)
  @BuiltValueField(wireName: r'reason_code')
  String get reasonCode;

  CreateCaseFactDto._();

  factory CreateCaseFactDto([void updates(CreateCaseFactDtoBuilder b)]) =
      _$CreateCaseFactDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateCaseFactDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateCaseFactDto> get serializer =>
      _$CreateCaseFactDtoSerializer();
}

class _$CreateCaseFactDtoSerializer
    implements PrimitiveSerializer<CreateCaseFactDto> {
  @override
  final Iterable<Type> types = const [CreateCaseFactDto, _$CreateCaseFactDto];

  @override
  final String wireName = r'CreateCaseFactDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateCaseFactDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'fact_kind';
    yield serializers.serialize(
      object.factKind,
      specifiedType: const FullType(CreateCaseFactDtoFactKindEnum),
    );
    yield r'reason_code';
    yield serializers.serialize(
      object.reasonCode,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateCaseFactDto object, {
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
    required CreateCaseFactDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'fact_kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CreateCaseFactDtoFactKindEnum,
                    ),
                  )
                  as CreateCaseFactDtoFactKindEnum;
          result.factKind = valueDes;
          break;
        case r'reason_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reasonCode = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateCaseFactDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateCaseFactDtoBuilder();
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

class CreateCaseFactDtoFactKindEnum extends EnumClass {
  /// The independent case fact being recorded
  @BuiltValueEnumConst(wireName: r'protective_measure')
  static const CreateCaseFactDtoFactKindEnum protectiveMeasure =
      _$createCaseFactDtoFactKindEnum_protectiveMeasure;

  /// The independent case fact being recorded
  @BuiltValueEnumConst(wireName: r'investigation')
  static const CreateCaseFactDtoFactKindEnum investigation =
      _$createCaseFactDtoFactKindEnum_investigation;

  /// The independent case fact being recorded
  @BuiltValueEnumConst(wireName: r'allegation')
  static const CreateCaseFactDtoFactKindEnum allegation =
      _$createCaseFactDtoFactKindEnum_allegation;

  /// The independent case fact being recorded
  @BuiltValueEnumConst(wireName: r'evidence_disclosure')
  static const CreateCaseFactDtoFactKindEnum evidenceDisclosure =
      _$createCaseFactDtoFactKindEnum_evidenceDisclosure;

  /// The independent case fact being recorded
  @BuiltValueEnumConst(wireName: r'finding')
  static const CreateCaseFactDtoFactKindEnum finding =
      _$createCaseFactDtoFactKindEnum_finding;

  /// The independent case fact being recorded
  @BuiltValueEnumConst(wireName: r'sanction')
  static const CreateCaseFactDtoFactKindEnum sanction =
      _$createCaseFactDtoFactKindEnum_sanction;

  /// The independent case fact being recorded
  @BuiltValueEnumConst(wireName: r'appeal')
  static const CreateCaseFactDtoFactKindEnum appeal =
      _$createCaseFactDtoFactKindEnum_appeal;

  /// The independent case fact being recorded
  @BuiltValueEnumConst(wireName: r'correction')
  static const CreateCaseFactDtoFactKindEnum correction =
      _$createCaseFactDtoFactKindEnum_correction;

  /// The independent case fact being recorded
  @BuiltValueEnumConst(wireName: r'restoration')
  static const CreateCaseFactDtoFactKindEnum restoration =
      _$createCaseFactDtoFactKindEnum_restoration;

  static Serializer<CreateCaseFactDtoFactKindEnum> get serializer =>
      _$createCaseFactDtoFactKindEnumSerializer;

  const CreateCaseFactDtoFactKindEnum._(String name) : super(name);

  static BuiltSet<CreateCaseFactDtoFactKindEnum> get values =>
      _$createCaseFactDtoFactKindEnumValues;
  static CreateCaseFactDtoFactKindEnum valueOf(String name) =>
      _$createCaseFactDtoFactKindEnumValueOf(name);
}
