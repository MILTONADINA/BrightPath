//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'boarding_bed_allocation_view.g.dart';

/// BoardingBedAllocationView
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [dormitoryId]
/// * [dormitoryRoomId]
/// * [studentId]
/// * [academicYearId]
/// * [bedNumber]
/// * [allocationDate] - Date-only column, sent at midnight UTC
/// * [deallocationDate] - Date-only column, sent at midnight UTC
/// * [status]
/// * [notes]
/// * [placementReason]
/// * [placementPolicyVersion]
/// * [safeguardingReviewNote]
/// * [intentId]
/// * [effectDigest]
/// * [effectCardinality]
/// * [allocatedBy]
/// * [createdAt]
/// * [updatedAt]
@BuiltValue()
abstract class BoardingBedAllocationView
    implements
        Built<BoardingBedAllocationView, BoardingBedAllocationViewBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'dormitory_id')
  String get dormitoryId;

  @BuiltValueField(wireName: r'dormitory_room_id')
  String get dormitoryRoomId;

  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  @BuiltValueField(wireName: r'academic_year_id')
  String get academicYearId;

  @BuiltValueField(wireName: r'bed_number')
  String? get bedNumber;

  /// Date-only column, sent at midnight UTC
  @BuiltValueField(wireName: r'allocation_date')
  DateTime get allocationDate;

  /// Date-only column, sent at midnight UTC
  @BuiltValueField(wireName: r'deallocation_date')
  DateTime? get deallocationDate;

  @BuiltValueField(wireName: r'status')
  String? get status;

  @BuiltValueField(wireName: r'notes')
  String? get notes;

  @BuiltValueField(wireName: r'placement_reason')
  String? get placementReason;

  @BuiltValueField(wireName: r'placement_policy_version')
  int? get placementPolicyVersion;

  @BuiltValueField(wireName: r'safeguarding_review_note')
  String? get safeguardingReviewNote;

  @BuiltValueField(wireName: r'intent_id')
  String? get intentId;

  @BuiltValueField(wireName: r'effect_digest')
  String? get effectDigest;

  @BuiltValueField(wireName: r'effect_cardinality')
  String? get effectCardinality;

  @BuiltValueField(wireName: r'allocated_by')
  String? get allocatedBy;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  @BuiltValueField(wireName: r'updated_at')
  DateTime get updatedAt;

  BoardingBedAllocationView._();

  factory BoardingBedAllocationView([
    void updates(BoardingBedAllocationViewBuilder b),
  ]) = _$BoardingBedAllocationView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(BoardingBedAllocationViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<BoardingBedAllocationView> get serializer =>
      _$BoardingBedAllocationViewSerializer();
}

class _$BoardingBedAllocationViewSerializer
    implements PrimitiveSerializer<BoardingBedAllocationView> {
  @override
  final Iterable<Type> types = const [
    BoardingBedAllocationView,
    _$BoardingBedAllocationView,
  ];

  @override
  final String wireName = r'BoardingBedAllocationView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    BoardingBedAllocationView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'tenant_id';
    yield serializers.serialize(
      object.tenantId,
      specifiedType: const FullType(String),
    );
    yield r'dormitory_id';
    yield serializers.serialize(
      object.dormitoryId,
      specifiedType: const FullType(String),
    );
    yield r'dormitory_room_id';
    yield serializers.serialize(
      object.dormitoryRoomId,
      specifiedType: const FullType(String),
    );
    yield r'student_id';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    yield r'academic_year_id';
    yield serializers.serialize(
      object.academicYearId,
      specifiedType: const FullType(String),
    );
    yield r'bed_number';
    yield object.bedNumber == null
        ? null
        : serializers.serialize(
            object.bedNumber,
            specifiedType: const FullType.nullable(String),
          );
    yield r'allocation_date';
    yield serializers.serialize(
      object.allocationDate,
      specifiedType: const FullType(DateTime),
    );
    yield r'deallocation_date';
    yield object.deallocationDate == null
        ? null
        : serializers.serialize(
            object.deallocationDate,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'status';
    yield object.status == null
        ? null
        : serializers.serialize(
            object.status,
            specifiedType: const FullType.nullable(String),
          );
    yield r'notes';
    yield object.notes == null
        ? null
        : serializers.serialize(
            object.notes,
            specifiedType: const FullType.nullable(String),
          );
    yield r'placement_reason';
    yield object.placementReason == null
        ? null
        : serializers.serialize(
            object.placementReason,
            specifiedType: const FullType.nullable(String),
          );
    yield r'placement_policy_version';
    yield object.placementPolicyVersion == null
        ? null
        : serializers.serialize(
            object.placementPolicyVersion,
            specifiedType: const FullType.nullable(int),
          );
    yield r'safeguarding_review_note';
    yield object.safeguardingReviewNote == null
        ? null
        : serializers.serialize(
            object.safeguardingReviewNote,
            specifiedType: const FullType.nullable(String),
          );
    yield r'intent_id';
    yield object.intentId == null
        ? null
        : serializers.serialize(
            object.intentId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'effect_digest';
    yield object.effectDigest == null
        ? null
        : serializers.serialize(
            object.effectDigest,
            specifiedType: const FullType.nullable(String),
          );
    yield r'effect_cardinality';
    yield object.effectCardinality == null
        ? null
        : serializers.serialize(
            object.effectCardinality,
            specifiedType: const FullType.nullable(String),
          );
    yield r'allocated_by';
    yield object.allocatedBy == null
        ? null
        : serializers.serialize(
            object.allocatedBy,
            specifiedType: const FullType.nullable(String),
          );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'updated_at';
    yield serializers.serialize(
      object.updatedAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    BoardingBedAllocationView object, {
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
    required BoardingBedAllocationViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'tenant_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tenantId = valueDes;
          break;
        case r'dormitory_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.dormitoryId = valueDes;
          break;
        case r'dormitory_room_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.dormitoryRoomId = valueDes;
          break;
        case r'student_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.studentId = valueDes;
          break;
        case r'academic_year_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.academicYearId = valueDes;
          break;
        case r'bed_number':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.bedNumber = valueDes;
          break;
        case r'allocation_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.allocationDate = valueDes;
          break;
        case r'deallocation_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.deallocationDate = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.status = valueDes;
          break;
        case r'notes':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.notes = valueDes;
          break;
        case r'placement_reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.placementReason = valueDes;
          break;
        case r'placement_policy_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(int),
                  )
                  as int?;
          if (valueDes == null) continue;
          result.placementPolicyVersion = valueDes;
          break;
        case r'safeguarding_review_note':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.safeguardingReviewNote = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.intentId = valueDes;
          break;
        case r'effect_digest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.effectDigest = valueDes;
          break;
        case r'effect_cardinality':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.effectCardinality = valueDes;
          break;
        case r'allocated_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.allocatedBy = valueDes;
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.createdAt = valueDes;
          break;
        case r'updated_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.updatedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  BoardingBedAllocationView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = BoardingBedAllocationViewBuilder();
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
