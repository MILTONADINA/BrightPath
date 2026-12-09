//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/date.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'clinical_encounter_correction_view.g.dart';

/// ClinicalEncounterCorrectionView
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [studentId]
/// * [organizationId]
/// * [versionNo]
/// * [visitDate]
/// * [visitTime] - HH:MM:SS
/// * [complaint]
/// * [temperature]
/// * [bloodPressure]
/// * [weight]
/// * [referredTo]
/// * [returnToClass]
/// * [attendedBy]
/// * [notes]
/// * [status]
/// * [deletedAt]
/// * [createdAt]
/// * [updatedAt]
/// * [consentPolicyVersionId]
/// * [replayed]
@BuiltValue()
abstract class ClinicalEncounterCorrectionView
    implements
        Built<
          ClinicalEncounterCorrectionView,
          ClinicalEncounterCorrectionViewBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'version_no')
  int get versionNo;

  @BuiltValueField(wireName: r'visit_date')
  Date? get visitDate;

  /// HH:MM:SS
  @BuiltValueField(wireName: r'visit_time')
  String? get visitTime;

  @BuiltValueField(wireName: r'complaint')
  String get complaint;

  @BuiltValueField(wireName: r'temperature')
  num? get temperature;

  @BuiltValueField(wireName: r'blood_pressure')
  String? get bloodPressure;

  @BuiltValueField(wireName: r'weight')
  num? get weight;

  @BuiltValueField(wireName: r'referred_to')
  String? get referredTo;

  @BuiltValueField(wireName: r'return_to_class')
  bool? get returnToClass;

  @BuiltValueField(wireName: r'attended_by')
  String? get attendedBy;

  @BuiltValueField(wireName: r'notes')
  String? get notes;

  @BuiltValueField(wireName: r'status')
  String get status;

  @BuiltValueField(wireName: r'deleted_at')
  DateTime? get deletedAt;

  @BuiltValueField(wireName: r'created_at')
  DateTime? get createdAt;

  @BuiltValueField(wireName: r'updated_at')
  DateTime? get updatedAt;

  @BuiltValueField(wireName: r'consent_policy_version_id')
  String? get consentPolicyVersionId;

  @BuiltValueField(wireName: r'replayed')
  bool get replayed;

  ClinicalEncounterCorrectionView._();

  factory ClinicalEncounterCorrectionView([
    void updates(ClinicalEncounterCorrectionViewBuilder b),
  ]) = _$ClinicalEncounterCorrectionView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ClinicalEncounterCorrectionViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ClinicalEncounterCorrectionView> get serializer =>
      _$ClinicalEncounterCorrectionViewSerializer();
}

class _$ClinicalEncounterCorrectionViewSerializer
    implements PrimitiveSerializer<ClinicalEncounterCorrectionView> {
  @override
  final Iterable<Type> types = const [
    ClinicalEncounterCorrectionView,
    _$ClinicalEncounterCorrectionView,
  ];

  @override
  final String wireName = r'ClinicalEncounterCorrectionView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ClinicalEncounterCorrectionView object, {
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
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'version_no';
    yield serializers.serialize(
      object.versionNo,
      specifiedType: const FullType(int),
    );
    yield r'visit_date';
    yield object.visitDate == null
        ? null
        : serializers.serialize(
            object.visitDate,
            specifiedType: const FullType.nullable(Date),
          );
    yield r'visit_time';
    yield object.visitTime == null
        ? null
        : serializers.serialize(
            object.visitTime,
            specifiedType: const FullType.nullable(String),
          );
    yield r'complaint';
    yield serializers.serialize(
      object.complaint,
      specifiedType: const FullType(String),
    );
    yield r'temperature';
    yield object.temperature == null
        ? null
        : serializers.serialize(
            object.temperature,
            specifiedType: const FullType.nullable(num),
          );
    yield r'blood_pressure';
    yield object.bloodPressure == null
        ? null
        : serializers.serialize(
            object.bloodPressure,
            specifiedType: const FullType.nullable(String),
          );
    yield r'weight';
    yield object.weight == null
        ? null
        : serializers.serialize(
            object.weight,
            specifiedType: const FullType.nullable(num),
          );
    yield r'referred_to';
    yield object.referredTo == null
        ? null
        : serializers.serialize(
            object.referredTo,
            specifiedType: const FullType.nullable(String),
          );
    yield r'return_to_class';
    yield object.returnToClass == null
        ? null
        : serializers.serialize(
            object.returnToClass,
            specifiedType: const FullType.nullable(bool),
          );
    yield r'attended_by';
    yield object.attendedBy == null
        ? null
        : serializers.serialize(
            object.attendedBy,
            specifiedType: const FullType.nullable(String),
          );
    yield r'notes';
    yield object.notes == null
        ? null
        : serializers.serialize(
            object.notes,
            specifiedType: const FullType.nullable(String),
          );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(String),
    );
    yield r'deleted_at';
    yield object.deletedAt == null
        ? null
        : serializers.serialize(
            object.deletedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'created_at';
    yield object.createdAt == null
        ? null
        : serializers.serialize(
            object.createdAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'updated_at';
    yield object.updatedAt == null
        ? null
        : serializers.serialize(
            object.updatedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'consent_policy_version_id';
    yield object.consentPolicyVersionId == null
        ? null
        : serializers.serialize(
            object.consentPolicyVersionId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'replayed';
    yield serializers.serialize(
      object.replayed,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ClinicalEncounterCorrectionView object, {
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
    required ClinicalEncounterCorrectionViewBuilder result,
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
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'version_no':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.versionNo = valueDes;
          break;
        case r'visit_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(Date),
                  )
                  as Date?;
          if (valueDes == null) continue;
          result.visitDate = valueDes;
          break;
        case r'visit_time':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.visitTime = valueDes;
          break;
        case r'complaint':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.complaint = valueDes;
          break;
        case r'temperature':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.temperature = valueDes;
          break;
        case r'blood_pressure':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.bloodPressure = valueDes;
          break;
        case r'weight':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.weight = valueDes;
          break;
        case r'referred_to':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.referredTo = valueDes;
          break;
        case r'return_to_class':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(bool),
                  )
                  as bool?;
          if (valueDes == null) continue;
          result.returnToClass = valueDes;
          break;
        case r'attended_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.attendedBy = valueDes;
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
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.status = valueDes;
          break;
        case r'deleted_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.deletedAt = valueDes;
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.createdAt = valueDes;
          break;
        case r'updated_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.updatedAt = valueDes;
          break;
        case r'consent_policy_version_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.consentPolicyVersionId = valueDes;
          break;
        case r'replayed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.replayed = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ClinicalEncounterCorrectionView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ClinicalEncounterCorrectionViewBuilder();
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
