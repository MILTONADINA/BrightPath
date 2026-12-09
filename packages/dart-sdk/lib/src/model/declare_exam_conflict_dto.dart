//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'declare_exam_conflict_dto.g.dart';

/// DeclareExamConflictDto
///
/// Properties:
/// * [intentId] - Client idempotency key
/// * [organizationId] - School the declaration is under
/// * [declaredUserId] - The reviewer who holds the conflict
/// * [conflictKind]
/// * [reason] - Why the reviewer is conflicted (1-500)
@BuiltValue()
abstract class DeclareExamConflictDto
    implements Built<DeclareExamConflictDto, DeclareExamConflictDtoBuilder> {
  /// Client idempotency key
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// School the declaration is under
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// The reviewer who holds the conflict
  @BuiltValueField(wireName: r'declared_user_id')
  String get declaredUserId;

  @BuiltValueField(wireName: r'conflict_kind')
  DeclareExamConflictDtoConflictKindEnum get conflictKind;
  // enum conflictKindEnum {  candidate,  supervisor,  examiner,  other,  };

  /// Why the reviewer is conflicted (1-500)
  @BuiltValueField(wireName: r'reason')
  String get reason;

  DeclareExamConflictDto._();

  factory DeclareExamConflictDto([
    void updates(DeclareExamConflictDtoBuilder b),
  ]) = _$DeclareExamConflictDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(DeclareExamConflictDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<DeclareExamConflictDto> get serializer =>
      _$DeclareExamConflictDtoSerializer();
}

class _$DeclareExamConflictDtoSerializer
    implements PrimitiveSerializer<DeclareExamConflictDto> {
  @override
  final Iterable<Type> types = const [
    DeclareExamConflictDto,
    _$DeclareExamConflictDto,
  ];

  @override
  final String wireName = r'DeclareExamConflictDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    DeclareExamConflictDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'declared_user_id';
    yield serializers.serialize(
      object.declaredUserId,
      specifiedType: const FullType(String),
    );
    yield r'conflict_kind';
    yield serializers.serialize(
      object.conflictKind,
      specifiedType: const FullType(DeclareExamConflictDtoConflictKindEnum),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    DeclareExamConflictDto object, {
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
    required DeclareExamConflictDtoBuilder result,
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
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'declared_user_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.declaredUserId = valueDes;
          break;
        case r'conflict_kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      DeclareExamConflictDtoConflictKindEnum,
                    ),
                  )
                  as DeclareExamConflictDtoConflictKindEnum;
          result.conflictKind = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  DeclareExamConflictDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = DeclareExamConflictDtoBuilder();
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

class DeclareExamConflictDtoConflictKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'candidate')
  static const DeclareExamConflictDtoConflictKindEnum candidate =
      _$declareExamConflictDtoConflictKindEnum_candidate;
  @BuiltValueEnumConst(wireName: r'supervisor')
  static const DeclareExamConflictDtoConflictKindEnum supervisor =
      _$declareExamConflictDtoConflictKindEnum_supervisor;
  @BuiltValueEnumConst(wireName: r'examiner')
  static const DeclareExamConflictDtoConflictKindEnum examiner =
      _$declareExamConflictDtoConflictKindEnum_examiner;
  @BuiltValueEnumConst(wireName: r'other')
  static const DeclareExamConflictDtoConflictKindEnum other =
      _$declareExamConflictDtoConflictKindEnum_other;

  static Serializer<DeclareExamConflictDtoConflictKindEnum> get serializer =>
      _$declareExamConflictDtoConflictKindEnumSerializer;

  const DeclareExamConflictDtoConflictKindEnum._(String name) : super(name);

  static BuiltSet<DeclareExamConflictDtoConflictKindEnum> get values =>
      _$declareExamConflictDtoConflictKindEnumValues;
  static DeclareExamConflictDtoConflictKindEnum valueOf(String name) =>
      _$declareExamConflictDtoConflictKindEnumValueOf(name);
}
