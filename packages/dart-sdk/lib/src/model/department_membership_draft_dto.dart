//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'department_membership_draft_dto.g.dart';

/// DepartmentMembershipDraftDto
///
/// Properties:
/// * [schoolId] - School leaf organization id
/// * [intentId] - Idempotency key of this write
/// * [effectiveFrom]
/// * [reason]
/// * [ends] - This version ends the record
/// * [staffId]
/// * [departmentId]
/// * [isPrimary]
/// * [roleInDept]
@BuiltValue()
abstract class DepartmentMembershipDraftDto
    implements
        Built<DepartmentMembershipDraftDto,
            DepartmentMembershipDraftDtoBuilder> {
  /// School leaf organization id
  @BuiltValueField(wireName: r'school_id')
  String get schoolId;

  /// Idempotency key of this write
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'effective_from')
  DateTime get effectiveFrom;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  /// This version ends the record
  @BuiltValueField(wireName: r'ends')
  bool? get ends;

  @BuiltValueField(wireName: r'staff_id')
  String get staffId;

  @BuiltValueField(wireName: r'department_id')
  String get departmentId;

  @BuiltValueField(wireName: r'is_primary')
  bool? get isPrimary;

  @BuiltValueField(wireName: r'role_in_dept')
  String? get roleInDept;

  DepartmentMembershipDraftDto._();

  factory DepartmentMembershipDraftDto(
          [void updates(DepartmentMembershipDraftDtoBuilder b)]) =
      _$DepartmentMembershipDraftDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(DepartmentMembershipDraftDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<DepartmentMembershipDraftDto> get serializer =>
      _$DepartmentMembershipDraftDtoSerializer();
}

class _$DepartmentMembershipDraftDtoSerializer
    implements PrimitiveSerializer<DepartmentMembershipDraftDto> {
  @override
  final Iterable<Type> types = const [
    DepartmentMembershipDraftDto,
    _$DepartmentMembershipDraftDto
  ];

  @override
  final String wireName = r'DepartmentMembershipDraftDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    DepartmentMembershipDraftDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'school_id';
    yield serializers.serialize(
      object.schoolId,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'effective_from';
    yield serializers.serialize(
      object.effectiveFrom,
      specifiedType: const FullType(DateTime),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    if (object.ends != null) {
      yield r'ends';
      yield serializers.serialize(
        object.ends,
        specifiedType: const FullType(bool),
      );
    }
    yield r'staff_id';
    yield serializers.serialize(
      object.staffId,
      specifiedType: const FullType(String),
    );
    yield r'department_id';
    yield serializers.serialize(
      object.departmentId,
      specifiedType: const FullType(String),
    );
    if (object.isPrimary != null) {
      yield r'is_primary';
      yield serializers.serialize(
        object.isPrimary,
        specifiedType: const FullType(bool),
      );
    }
    if (object.roleInDept != null) {
      yield r'role_in_dept';
      yield serializers.serialize(
        object.roleInDept,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    DepartmentMembershipDraftDto object, {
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
    required DepartmentMembershipDraftDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'school_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.schoolId = valueDes;
          break;
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        case r'effective_from':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.effectiveFrom = valueDes;
          break;
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reason = valueDes;
          break;
        case r'ends':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.ends = valueDes;
          break;
        case r'staff_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.staffId = valueDes;
          break;
        case r'department_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.departmentId = valueDes;
          break;
        case r'is_primary':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.isPrimary = valueDes;
          break;
        case r'role_in_dept':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.roleInDept = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  DepartmentMembershipDraftDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = DepartmentMembershipDraftDtoBuilder();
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
