//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'assignment_list_item_dto.g.dart';

/// AssignmentListItemDto
///
/// Properties:
/// * [id]
/// * [effectiveFrom]
/// * [effectiveTo]
/// * [priorId]
/// * [endingAt] - Appended ending instant; may be future. History does not imply current authority.
/// * [endingRecordedBy] - Who recorded that ending.
/// * [endingRecordedAt] - When it was recorded. An ending at or before effective_from cancelled the row before it started.
/// * [dormitoryId]
/// * [staffUserId]
/// * [capability]
/// * [revokedAt]
/// * [employmentId]
/// * [kind]
/// * [targetId]
@BuiltValue()
abstract class AssignmentListItemDto
    implements Built<AssignmentListItemDto, AssignmentListItemDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'effective_from')
  DateTime get effectiveFrom;

  @BuiltValueField(wireName: r'effective_to')
  DateTime? get effectiveTo;

  @BuiltValueField(wireName: r'prior_id')
  String? get priorId;

  /// Appended ending instant; may be future. History does not imply current authority.
  @BuiltValueField(wireName: r'ending_at')
  DateTime? get endingAt;

  /// Who recorded that ending.
  @BuiltValueField(wireName: r'ending_recorded_by')
  String? get endingRecordedBy;

  /// When it was recorded. An ending at or before effective_from cancelled the row before it started.
  @BuiltValueField(wireName: r'ending_recorded_at')
  DateTime? get endingRecordedAt;

  @BuiltValueField(wireName: r'dormitory_id')
  String? get dormitoryId;

  @BuiltValueField(wireName: r'staff_user_id')
  String? get staffUserId;

  @BuiltValueField(wireName: r'capability')
  String? get capability;

  @BuiltValueField(wireName: r'revoked_at')
  DateTime? get revokedAt;

  @BuiltValueField(wireName: r'employment_id')
  String? get employmentId;

  @BuiltValueField(wireName: r'kind')
  String? get kind;

  @BuiltValueField(wireName: r'target_id')
  String? get targetId;

  AssignmentListItemDto._();

  factory AssignmentListItemDto(
      [void updates(AssignmentListItemDtoBuilder b)]) = _$AssignmentListItemDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssignmentListItemDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssignmentListItemDto> get serializer =>
      _$AssignmentListItemDtoSerializer();
}

class _$AssignmentListItemDtoSerializer
    implements PrimitiveSerializer<AssignmentListItemDto> {
  @override
  final Iterable<Type> types = const [
    AssignmentListItemDto,
    _$AssignmentListItemDto
  ];

  @override
  final String wireName = r'AssignmentListItemDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssignmentListItemDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'effective_from';
    yield serializers.serialize(
      object.effectiveFrom,
      specifiedType: const FullType(DateTime),
    );
    yield r'effective_to';
    yield object.effectiveTo == null
        ? null
        : serializers.serialize(
            object.effectiveTo,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'prior_id';
    yield object.priorId == null
        ? null
        : serializers.serialize(
            object.priorId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'ending_at';
    yield object.endingAt == null
        ? null
        : serializers.serialize(
            object.endingAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'ending_recorded_by';
    yield object.endingRecordedBy == null
        ? null
        : serializers.serialize(
            object.endingRecordedBy,
            specifiedType: const FullType.nullable(String),
          );
    yield r'ending_recorded_at';
    yield object.endingRecordedAt == null
        ? null
        : serializers.serialize(
            object.endingRecordedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    if (object.dormitoryId != null) {
      yield r'dormitory_id';
      yield serializers.serialize(
        object.dormitoryId,
        specifiedType: const FullType(String),
      );
    }
    if (object.staffUserId != null) {
      yield r'staff_user_id';
      yield serializers.serialize(
        object.staffUserId,
        specifiedType: const FullType(String),
      );
    }
    if (object.capability != null) {
      yield r'capability';
      yield serializers.serialize(
        object.capability,
        specifiedType: const FullType(String),
      );
    }
    if (object.revokedAt != null) {
      yield r'revoked_at';
      yield serializers.serialize(
        object.revokedAt,
        specifiedType: const FullType.nullable(DateTime),
      );
    }
    if (object.employmentId != null) {
      yield r'employment_id';
      yield serializers.serialize(
        object.employmentId,
        specifiedType: const FullType(String),
      );
    }
    if (object.kind != null) {
      yield r'kind';
      yield serializers.serialize(
        object.kind,
        specifiedType: const FullType(String),
      );
    }
    if (object.targetId != null) {
      yield r'target_id';
      yield serializers.serialize(
        object.targetId,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    AssignmentListItemDto object, {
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
    required AssignmentListItemDtoBuilder result,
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
        case r'effective_from':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.effectiveFrom = valueDes;
          break;
        case r'effective_to':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(DateTime),
          ) as DateTime?;
          if (valueDes == null) continue;
          result.effectiveTo = valueDes;
          break;
        case r'prior_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.priorId = valueDes;
          break;
        case r'ending_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(DateTime),
          ) as DateTime?;
          if (valueDes == null) continue;
          result.endingAt = valueDes;
          break;
        case r'ending_recorded_by':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.endingRecordedBy = valueDes;
          break;
        case r'ending_recorded_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(DateTime),
          ) as DateTime?;
          if (valueDes == null) continue;
          result.endingRecordedAt = valueDes;
          break;
        case r'dormitory_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.dormitoryId = valueDes;
          break;
        case r'staff_user_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.staffUserId = valueDes;
          break;
        case r'capability':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.capability = valueDes;
          break;
        case r'revoked_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(DateTime),
          ) as DateTime?;
          if (valueDes == null) continue;
          result.revokedAt = valueDes;
          break;
        case r'employment_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.employmentId = valueDes;
          break;
        case r'kind':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.kind = valueDes;
          break;
        case r'target_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.targetId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssignmentListItemDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssignmentListItemDtoBuilder();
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
