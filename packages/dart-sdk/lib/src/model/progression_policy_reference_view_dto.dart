//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'progression_policy_reference_view_dto.g.dart';

/// ProgressionPolicyReferenceViewDto
///
/// Properties:
/// * [id]
/// * [referenceNo]
/// * [kind]
/// * [code] - What a policy version cites
/// * [title]
/// * [body]
/// * [createdAt]
@BuiltValue()
abstract class ProgressionPolicyReferenceViewDto
    implements
        Built<ProgressionPolicyReferenceViewDto,
            ProgressionPolicyReferenceViewDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'reference_no')
  num get referenceNo;

  @BuiltValueField(wireName: r'kind')
  ProgressionPolicyReferenceViewDtoKindEnum get kind;
  // enum kindEnum {  rule,  evidence,  notice,  appeal,  };

  /// What a policy version cites
  @BuiltValueField(wireName: r'code')
  String get code;

  @BuiltValueField(wireName: r'title')
  String get title;

  @BuiltValueField(wireName: r'body')
  String get body;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  ProgressionPolicyReferenceViewDto._();

  factory ProgressionPolicyReferenceViewDto(
          [void updates(ProgressionPolicyReferenceViewDtoBuilder b)]) =
      _$ProgressionPolicyReferenceViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ProgressionPolicyReferenceViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ProgressionPolicyReferenceViewDto> get serializer =>
      _$ProgressionPolicyReferenceViewDtoSerializer();
}

class _$ProgressionPolicyReferenceViewDtoSerializer
    implements PrimitiveSerializer<ProgressionPolicyReferenceViewDto> {
  @override
  final Iterable<Type> types = const [
    ProgressionPolicyReferenceViewDto,
    _$ProgressionPolicyReferenceViewDto
  ];

  @override
  final String wireName = r'ProgressionPolicyReferenceViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ProgressionPolicyReferenceViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'reference_no';
    yield serializers.serialize(
      object.referenceNo,
      specifiedType: const FullType(num),
    );
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(ProgressionPolicyReferenceViewDtoKindEnum),
    );
    yield r'code';
    yield serializers.serialize(
      object.code,
      specifiedType: const FullType(String),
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
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ProgressionPolicyReferenceViewDto object, {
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
    required ProgressionPolicyReferenceViewDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.id = valueDes;
          break;
        case r'reference_no':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.referenceNo = valueDes;
          break;
        case r'kind':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(ProgressionPolicyReferenceViewDtoKindEnum),
          ) as ProgressionPolicyReferenceViewDtoKindEnum;
          result.kind = valueDes;
          break;
        case r'code':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.code = valueDes;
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
        case r'created_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.createdAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ProgressionPolicyReferenceViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ProgressionPolicyReferenceViewDtoBuilder();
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

class ProgressionPolicyReferenceViewDtoKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'rule')
  static const ProgressionPolicyReferenceViewDtoKindEnum rule =
      _$progressionPolicyReferenceViewDtoKindEnum_rule;
  @BuiltValueEnumConst(wireName: r'evidence')
  static const ProgressionPolicyReferenceViewDtoKindEnum evidence =
      _$progressionPolicyReferenceViewDtoKindEnum_evidence;
  @BuiltValueEnumConst(wireName: r'notice')
  static const ProgressionPolicyReferenceViewDtoKindEnum notice =
      _$progressionPolicyReferenceViewDtoKindEnum_notice;
  @BuiltValueEnumConst(wireName: r'appeal')
  static const ProgressionPolicyReferenceViewDtoKindEnum appeal =
      _$progressionPolicyReferenceViewDtoKindEnum_appeal;

  static Serializer<ProgressionPolicyReferenceViewDtoKindEnum> get serializer =>
      _$progressionPolicyReferenceViewDtoKindEnumSerializer;

  const ProgressionPolicyReferenceViewDtoKindEnum._(String name) : super(name);

  static BuiltSet<ProgressionPolicyReferenceViewDtoKindEnum> get values =>
      _$progressionPolicyReferenceViewDtoKindEnumValues;
  static ProgressionPolicyReferenceViewDtoKindEnum valueOf(String name) =>
      _$progressionPolicyReferenceViewDtoKindEnumValueOf(name);
}
