//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/boarding_student_identity_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'boarding_leave_request_list_item_view.g.dart';

/// BoardingLeaveRequestListItemView
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [studentId]
/// * [requestedBy]
/// * [leaveStart]
/// * [leaveEnd]
/// * [reason]
/// * [destination]
/// * [guardianContact]
/// * [pickupPersonName]
/// * [pickupPersonRelationship]
/// * [pickupPersonPhone]
/// * [status]
/// * [approvedBy]
/// * [approvedAt]
/// * [rejectionReason]
/// * [signOutTime]
/// * [signOutBy]
/// * [signInTime]
/// * [signInBy]
/// * [isLateReturn]
/// * [notes]
/// * [custodyFingerprint]
/// * [custodyReviewedAt]
/// * [custodyReviewReason]
/// * [policyVersion]
/// * [appealReason]
/// * [appealedAt]
/// * [returnIntentId]
/// * [returnIntentDigest]
/// * [createdAt]
/// * [updatedAt]
/// * [students]
@BuiltValue()
abstract class BoardingLeaveRequestListItemView
    implements
        Built<
          BoardingLeaveRequestListItemView,
          BoardingLeaveRequestListItemViewBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  @BuiltValueField(wireName: r'requested_by')
  String get requestedBy;

  @BuiltValueField(wireName: r'leave_start')
  DateTime get leaveStart;

  @BuiltValueField(wireName: r'leave_end')
  DateTime get leaveEnd;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'destination')
  String? get destination;

  @BuiltValueField(wireName: r'guardian_contact')
  String? get guardianContact;

  @BuiltValueField(wireName: r'pickup_person_name')
  String? get pickupPersonName;

  @BuiltValueField(wireName: r'pickup_person_relationship')
  String? get pickupPersonRelationship;

  @BuiltValueField(wireName: r'pickup_person_phone')
  String? get pickupPersonPhone;

  @BuiltValueField(wireName: r'status')
  String? get status;

  @BuiltValueField(wireName: r'approved_by')
  String? get approvedBy;

  @BuiltValueField(wireName: r'approved_at')
  DateTime? get approvedAt;

  @BuiltValueField(wireName: r'rejection_reason')
  String? get rejectionReason;

  @BuiltValueField(wireName: r'sign_out_time')
  DateTime? get signOutTime;

  @BuiltValueField(wireName: r'sign_out_by')
  String? get signOutBy;

  @BuiltValueField(wireName: r'sign_in_time')
  DateTime? get signInTime;

  @BuiltValueField(wireName: r'sign_in_by')
  String? get signInBy;

  @BuiltValueField(wireName: r'is_late_return')
  bool? get isLateReturn;

  @BuiltValueField(wireName: r'notes')
  String? get notes;

  @BuiltValueField(wireName: r'custody_fingerprint')
  String? get custodyFingerprint;

  @BuiltValueField(wireName: r'custody_reviewed_at')
  DateTime? get custodyReviewedAt;

  @BuiltValueField(wireName: r'custody_review_reason')
  String? get custodyReviewReason;

  @BuiltValueField(wireName: r'policy_version')
  num? get policyVersion;

  @BuiltValueField(wireName: r'appeal_reason')
  String? get appealReason;

  @BuiltValueField(wireName: r'appealed_at')
  DateTime? get appealedAt;

  @BuiltValueField(wireName: r'return_intent_id')
  String? get returnIntentId;

  @BuiltValueField(wireName: r'return_intent_digest')
  String? get returnIntentDigest;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  @BuiltValueField(wireName: r'updated_at')
  DateTime get updatedAt;

  @BuiltValueField(wireName: r'students')
  BoardingStudentIdentityView get students;

  BoardingLeaveRequestListItemView._();

  factory BoardingLeaveRequestListItemView([
    void updates(BoardingLeaveRequestListItemViewBuilder b),
  ]) = _$BoardingLeaveRequestListItemView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(BoardingLeaveRequestListItemViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<BoardingLeaveRequestListItemView> get serializer =>
      _$BoardingLeaveRequestListItemViewSerializer();
}

class _$BoardingLeaveRequestListItemViewSerializer
    implements PrimitiveSerializer<BoardingLeaveRequestListItemView> {
  @override
  final Iterable<Type> types = const [
    BoardingLeaveRequestListItemView,
    _$BoardingLeaveRequestListItemView,
  ];

  @override
  final String wireName = r'BoardingLeaveRequestListItemView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    BoardingLeaveRequestListItemView object, {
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
    yield r'student_id';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    yield r'requested_by';
    yield serializers.serialize(
      object.requestedBy,
      specifiedType: const FullType(String),
    );
    yield r'leave_start';
    yield serializers.serialize(
      object.leaveStart,
      specifiedType: const FullType(DateTime),
    );
    yield r'leave_end';
    yield serializers.serialize(
      object.leaveEnd,
      specifiedType: const FullType(DateTime),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'destination';
    yield object.destination == null
        ? null
        : serializers.serialize(
            object.destination,
            specifiedType: const FullType.nullable(String),
          );
    yield r'guardian_contact';
    yield object.guardianContact == null
        ? null
        : serializers.serialize(
            object.guardianContact,
            specifiedType: const FullType.nullable(String),
          );
    yield r'pickup_person_name';
    yield object.pickupPersonName == null
        ? null
        : serializers.serialize(
            object.pickupPersonName,
            specifiedType: const FullType.nullable(String),
          );
    yield r'pickup_person_relationship';
    yield object.pickupPersonRelationship == null
        ? null
        : serializers.serialize(
            object.pickupPersonRelationship,
            specifiedType: const FullType.nullable(String),
          );
    yield r'pickup_person_phone';
    yield object.pickupPersonPhone == null
        ? null
        : serializers.serialize(
            object.pickupPersonPhone,
            specifiedType: const FullType.nullable(String),
          );
    yield r'status';
    yield object.status == null
        ? null
        : serializers.serialize(
            object.status,
            specifiedType: const FullType.nullable(String),
          );
    yield r'approved_by';
    yield object.approvedBy == null
        ? null
        : serializers.serialize(
            object.approvedBy,
            specifiedType: const FullType.nullable(String),
          );
    yield r'approved_at';
    yield object.approvedAt == null
        ? null
        : serializers.serialize(
            object.approvedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'rejection_reason';
    yield object.rejectionReason == null
        ? null
        : serializers.serialize(
            object.rejectionReason,
            specifiedType: const FullType.nullable(String),
          );
    yield r'sign_out_time';
    yield object.signOutTime == null
        ? null
        : serializers.serialize(
            object.signOutTime,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'sign_out_by';
    yield object.signOutBy == null
        ? null
        : serializers.serialize(
            object.signOutBy,
            specifiedType: const FullType.nullable(String),
          );
    yield r'sign_in_time';
    yield object.signInTime == null
        ? null
        : serializers.serialize(
            object.signInTime,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'sign_in_by';
    yield object.signInBy == null
        ? null
        : serializers.serialize(
            object.signInBy,
            specifiedType: const FullType.nullable(String),
          );
    yield r'is_late_return';
    yield object.isLateReturn == null
        ? null
        : serializers.serialize(
            object.isLateReturn,
            specifiedType: const FullType.nullable(bool),
          );
    yield r'notes';
    yield object.notes == null
        ? null
        : serializers.serialize(
            object.notes,
            specifiedType: const FullType.nullable(String),
          );
    yield r'custody_fingerprint';
    yield object.custodyFingerprint == null
        ? null
        : serializers.serialize(
            object.custodyFingerprint,
            specifiedType: const FullType.nullable(String),
          );
    yield r'custody_reviewed_at';
    yield object.custodyReviewedAt == null
        ? null
        : serializers.serialize(
            object.custodyReviewedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'custody_review_reason';
    yield object.custodyReviewReason == null
        ? null
        : serializers.serialize(
            object.custodyReviewReason,
            specifiedType: const FullType.nullable(String),
          );
    yield r'policy_version';
    yield object.policyVersion == null
        ? null
        : serializers.serialize(
            object.policyVersion,
            specifiedType: const FullType.nullable(num),
          );
    yield r'appeal_reason';
    yield object.appealReason == null
        ? null
        : serializers.serialize(
            object.appealReason,
            specifiedType: const FullType.nullable(String),
          );
    yield r'appealed_at';
    yield object.appealedAt == null
        ? null
        : serializers.serialize(
            object.appealedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'return_intent_id';
    yield object.returnIntentId == null
        ? null
        : serializers.serialize(
            object.returnIntentId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'return_intent_digest';
    yield object.returnIntentDigest == null
        ? null
        : serializers.serialize(
            object.returnIntentDigest,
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
    yield r'students';
    yield serializers.serialize(
      object.students,
      specifiedType: const FullType(BoardingStudentIdentityView),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    BoardingLeaveRequestListItemView object, {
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
    required BoardingLeaveRequestListItemViewBuilder result,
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
        case r'student_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.studentId = valueDes;
          break;
        case r'requested_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.requestedBy = valueDes;
          break;
        case r'leave_start':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.leaveStart = valueDes;
          break;
        case r'leave_end':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.leaveEnd = valueDes;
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
        case r'destination':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.destination = valueDes;
          break;
        case r'guardian_contact':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.guardianContact = valueDes;
          break;
        case r'pickup_person_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.pickupPersonName = valueDes;
          break;
        case r'pickup_person_relationship':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.pickupPersonRelationship = valueDes;
          break;
        case r'pickup_person_phone':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.pickupPersonPhone = valueDes;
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
        case r'approved_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.approvedBy = valueDes;
          break;
        case r'approved_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.approvedAt = valueDes;
          break;
        case r'rejection_reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.rejectionReason = valueDes;
          break;
        case r'sign_out_time':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.signOutTime = valueDes;
          break;
        case r'sign_out_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.signOutBy = valueDes;
          break;
        case r'sign_in_time':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.signInTime = valueDes;
          break;
        case r'sign_in_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.signInBy = valueDes;
          break;
        case r'is_late_return':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(bool),
                  )
                  as bool?;
          if (valueDes == null) continue;
          result.isLateReturn = valueDes;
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
        case r'custody_fingerprint':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.custodyFingerprint = valueDes;
          break;
        case r'custody_reviewed_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.custodyReviewedAt = valueDes;
          break;
        case r'custody_review_reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.custodyReviewReason = valueDes;
          break;
        case r'policy_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.policyVersion = valueDes;
          break;
        case r'appeal_reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.appealReason = valueDes;
          break;
        case r'appealed_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.appealedAt = valueDes;
          break;
        case r'return_intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.returnIntentId = valueDes;
          break;
        case r'return_intent_digest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.returnIntentDigest = valueDes;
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
        case r'students':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BoardingStudentIdentityView),
                  )
                  as BoardingStudentIdentityView;
          result.students.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  BoardingLeaveRequestListItemView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = BoardingLeaveRequestListItemViewBuilder();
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
