//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'progression_policy_reference_add_dto.g.dart';

/// ProgressionPolicyReferenceAddDto
///
/// Properties:
/// * [intentId]
/// * [kind]
/// * [title]
/// * [body] - What the record says, or where the school keeps it
@BuiltValue()
abstract class ProgressionPolicyReferenceAddDto
    implements
        Built<ProgressionPolicyReferenceAddDto,
            ProgressionPolicyReferenceAddDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'kind')
  ProgressionPolicyReferenceAddDtoKindEnum get kind;
  // enum kindEnum {  rule,  evidence,  notice,  appeal,  };

  @BuiltValueField(wireName: r'title')
  String get title;

  /// What the record says, or where the school keeps it
  @BuiltValueField(wireName: r'body')
  String get body;

  ProgressionPolicyReferenceAddDto._();

  factory ProgressionPolicyReferenceAddDto(
          [void updates(ProgressionPolicyReferenceAddDtoBuilder b)]) =
      _$ProgressionPolicyReferenceAddDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ProgressionPolicyReferenceAddDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ProgressionPolicyReferenceAddDto> get serializer =>
      _$ProgressionPolicyReferenceAddDtoSerializer();
}

class _$ProgressionPolicyReferenceAddDtoSerializer
    implements PrimitiveSerializer<ProgressionPolicyReferenceAddDto> {
  @override
  final Iterable<Type> types = const [
    ProgressionPolicyReferenceAddDto,
    _$ProgressionPolicyReferenceAddDto
  ];

  @override
  final String wireName = r'ProgressionPolicyReferenceAddDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ProgressionPolicyReferenceAddDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(ProgressionPolicyReferenceAddDtoKindEnum),
    );
    yield r'title';
    yield serializers.serialize(
      object.title,
      specifiedType: const FullType(String),
    );
    yield r'body';
    yield serializers.serialize(
      object.body,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ProgressionPolicyReferenceAddDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required ProgressionPolicyReferenceAddDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        case r'kind':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(ProgressionPolicyReferenceAddDtoKindEnum),
          ) as ProgressionPolicyReferenceAddDtoKindEnum;
          result.kind = valueDes;
          break;
        case r'title':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.title = valueDes;
          break;
        case r'body':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.body = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ProgressionPolicyReferenceAddDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ProgressionPolicyReferenceAddDtoBuilder();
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

class ProgressionPolicyReferenceAddDtoKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'rule')
  static const ProgressionPolicyReferenceAddDtoKindEnum rule =
      _$progressionPolicyReferenceAddDtoKindEnum_rule;
  @BuiltValueEnumConst(wireName: r'evidence')
  static const ProgressionPolicyReferenceAddDtoKindEnum evidence =
      _$progressionPolicyReferenceAddDtoKindEnum_evidence;
  @BuiltValueEnumConst(wireName: r'notice')
  static const ProgressionPolicyReferenceAddDtoKindEnum notice =
      _$progressionPolicyReferenceAddDtoKindEnum_notice;
  @BuiltValueEnumConst(wireName: r'appeal')
  static const ProgressionPolicyReferenceAddDtoKindEnum appeal =
      _$progressionPolicyReferenceAddDtoKindEnum_appeal;

  static Serializer<ProgressionPolicyReferenceAddDtoKindEnum> get serializer =>
      _$progressionPolicyReferenceAddDtoKindEnumSerializer;

  const ProgressionPolicyReferenceAddDtoKindEnum._(String name) : super(name);

  static BuiltSet<ProgressionPolicyReferenceAddDtoKindEnum> get values =>
      _$progressionPolicyReferenceAddDtoKindEnumValues;
  static ProgressionPolicyReferenceAddDtoKindEnum valueOf(String name) =>
      _$progressionPolicyReferenceAddDtoKindEnumValueOf(name);
}
