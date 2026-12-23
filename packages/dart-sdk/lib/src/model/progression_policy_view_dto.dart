//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/date.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'progression_policy_view_dto.g.dart';

/// ProgressionPolicyViewDto
///
/// Properties:
/// * [id]
/// * [version]
/// * [status]
/// * [effectiveFrom]
/// * [effectiveTo]
/// * [ruleRef]
/// * [requiredEvidence]
/// * [noticeRef]
/// * [appealRef]
@BuiltValue()
abstract class ProgressionPolicyViewDto
    implements
        Built<ProgressionPolicyViewDto, ProgressionPolicyViewDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'status')
  ProgressionPolicyViewDtoStatusEnum get status;
  // enum statusEnum {  draft,  approved,  superseded,  };

  @BuiltValueField(wireName: r'effective_from')
  Date get effectiveFrom;

  @BuiltValueField(wireName: r'effective_to')
  Date? get effectiveTo;

  @BuiltValueField(wireName: r'rule_ref')
  String get ruleRef;

  @BuiltValueField(wireName: r'required_evidence')
  BuiltList<String> get requiredEvidence;

  @BuiltValueField(wireName: r'notice_ref')
  String? get noticeRef;

  @BuiltValueField(wireName: r'appeal_ref')
  String? get appealRef;

  ProgressionPolicyViewDto._();

  factory ProgressionPolicyViewDto(
          [void updates(ProgressionPolicyViewDtoBuilder b)]) =
      _$ProgressionPolicyViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ProgressionPolicyViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ProgressionPolicyViewDto> get serializer =>
      _$ProgressionPolicyViewDtoSerializer();
}

class _$ProgressionPolicyViewDtoSerializer
    implements PrimitiveSerializer<ProgressionPolicyViewDto> {
  @override
  final Iterable<Type> types = const [
    ProgressionPolicyViewDto,
    _$ProgressionPolicyViewDto
  ];

  @override
  final String wireName = r'ProgressionPolicyViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ProgressionPolicyViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(ProgressionPolicyViewDtoStatusEnum),
    );
    yield r'effective_from';
    yield serializers.serialize(
      object.effectiveFrom,
      specifiedType: const FullType(Date),
    );
    yield r'effective_to';
    yield object.effectiveTo == null
        ? null
        : serializers.serialize(
            object.effectiveTo,
            specifiedType: const FullType.nullable(Date),
          );
    yield r'rule_ref';
    yield serializers.serialize(
      object.ruleRef,
      specifiedType: const FullType(String),
    );
    yield r'required_evidence';
    yield serializers.serialize(
      object.requiredEvidence,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'notice_ref';
    yield object.noticeRef == null
        ? null
        : serializers.serialize(
            object.noticeRef,
            specifiedType: const FullType.nullable(String),
          );
    yield r'appeal_ref';
    yield object.appealRef == null
        ? null
        : serializers.serialize(
            object.appealRef,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    ProgressionPolicyViewDto object, {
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
    required ProgressionPolicyViewDtoBuilder result,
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
        case r'version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.version = valueDes;
          break;
        case r'status':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(ProgressionPolicyViewDtoStatusEnum),
          ) as ProgressionPolicyViewDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'effective_from':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(Date),
          ) as Date;
          result.effectiveFrom = valueDes;
          break;
        case r'effective_to':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(Date),
          ) as Date?;
          if (valueDes == null) continue;
          result.effectiveTo = valueDes;
          break;
        case r'rule_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.ruleRef = valueDes;
          break;
        case r'required_evidence':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [FullType(String)]),
          ) as BuiltList<String>;
          result.requiredEvidence.replace(valueDes);
          break;
        case r'notice_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.noticeRef = valueDes;
          break;
        case r'appeal_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.appealRef = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ProgressionPolicyViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ProgressionPolicyViewDtoBuilder();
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

class ProgressionPolicyViewDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'draft')
  static const ProgressionPolicyViewDtoStatusEnum draft =
      _$progressionPolicyViewDtoStatusEnum_draft;
  @BuiltValueEnumConst(wireName: r'approved')
  static const ProgressionPolicyViewDtoStatusEnum approved =
      _$progressionPolicyViewDtoStatusEnum_approved;
  @BuiltValueEnumConst(wireName: r'superseded')
  static const ProgressionPolicyViewDtoStatusEnum superseded =
      _$progressionPolicyViewDtoStatusEnum_superseded;

  static Serializer<ProgressionPolicyViewDtoStatusEnum> get serializer =>
      _$progressionPolicyViewDtoStatusEnumSerializer;

  const ProgressionPolicyViewDtoStatusEnum._(String name) : super(name);

  static BuiltSet<ProgressionPolicyViewDtoStatusEnum> get values =>
      _$progressionPolicyViewDtoStatusEnumValues;
  static ProgressionPolicyViewDtoStatusEnum valueOf(String name) =>
      _$progressionPolicyViewDtoStatusEnumValueOf(name);
}
