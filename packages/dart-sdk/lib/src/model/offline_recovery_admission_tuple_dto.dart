//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'offline_recovery_admission_tuple_dto.g.dart';

/// OfflineRecoveryAdmissionTupleDto
///
/// Properties:
/// * [profileId]
/// * [countryCode]
/// * [institutionType]
/// * [catalogueOperationId]
/// * [evidenceCohortId]
/// * [effectiveFrom]
/// * [effectiveTo]
/// * [profileGeneration]
/// * [stale] - True when the evidence cohort is superseded
@BuiltValue()
abstract class OfflineRecoveryAdmissionTupleDto
    implements
        Built<
          OfflineRecoveryAdmissionTupleDto,
          OfflineRecoveryAdmissionTupleDtoBuilder
        > {
  @BuiltValueField(wireName: r'profile_id')
  String get profileId;

  @BuiltValueField(wireName: r'country_code')
  String get countryCode;

  @BuiltValueField(wireName: r'institution_type')
  String get institutionType;

  @BuiltValueField(wireName: r'catalogue_operation_id')
  String get catalogueOperationId;

  @BuiltValueField(wireName: r'evidence_cohort_id')
  String get evidenceCohortId;

  @BuiltValueField(wireName: r'effective_from')
  String get effectiveFrom;

  @BuiltValueField(wireName: r'effective_to')
  String? get effectiveTo;

  @BuiltValueField(wireName: r'profile_generation')
  num get profileGeneration;

  /// True when the evidence cohort is superseded
  @BuiltValueField(wireName: r'stale')
  bool get stale;

  OfflineRecoveryAdmissionTupleDto._();

  factory OfflineRecoveryAdmissionTupleDto([
    void updates(OfflineRecoveryAdmissionTupleDtoBuilder b),
  ]) = _$OfflineRecoveryAdmissionTupleDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(OfflineRecoveryAdmissionTupleDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<OfflineRecoveryAdmissionTupleDto> get serializer =>
      _$OfflineRecoveryAdmissionTupleDtoSerializer();
}

class _$OfflineRecoveryAdmissionTupleDtoSerializer
    implements PrimitiveSerializer<OfflineRecoveryAdmissionTupleDto> {
  @override
  final Iterable<Type> types = const [
    OfflineRecoveryAdmissionTupleDto,
    _$OfflineRecoveryAdmissionTupleDto,
  ];

  @override
  final String wireName = r'OfflineRecoveryAdmissionTupleDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    OfflineRecoveryAdmissionTupleDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'profile_id';
    yield serializers.serialize(
      object.profileId,
      specifiedType: const FullType(String),
    );
    yield r'country_code';
    yield serializers.serialize(
      object.countryCode,
      specifiedType: const FullType(String),
    );
    yield r'institution_type';
    yield serializers.serialize(
      object.institutionType,
      specifiedType: const FullType(String),
    );
    yield r'catalogue_operation_id';
    yield serializers.serialize(
      object.catalogueOperationId,
      specifiedType: const FullType(String),
    );
    yield r'evidence_cohort_id';
    yield serializers.serialize(
      object.evidenceCohortId,
      specifiedType: const FullType(String),
    );
    yield r'effective_from';
    yield serializers.serialize(
      object.effectiveFrom,
      specifiedType: const FullType(String),
    );
    if (object.effectiveTo != null) {
      yield r'effective_to';
      yield serializers.serialize(
        object.effectiveTo,
        specifiedType: const FullType.nullable(String),
      );
    }
    yield r'profile_generation';
    yield serializers.serialize(
      object.profileGeneration,
      specifiedType: const FullType(num),
    );
    yield r'stale';
    yield serializers.serialize(
      object.stale,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    OfflineRecoveryAdmissionTupleDto object, {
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
    required OfflineRecoveryAdmissionTupleDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'profile_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.profileId = valueDes;
          break;
        case r'country_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.countryCode = valueDes;
          break;
        case r'institution_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.institutionType = valueDes;
          break;
        case r'catalogue_operation_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.catalogueOperationId = valueDes;
          break;
        case r'evidence_cohort_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.evidenceCohortId = valueDes;
          break;
        case r'effective_from':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.effectiveFrom = valueDes;
          break;
        case r'effective_to':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.effectiveTo = valueDes;
          break;
        case r'profile_generation':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.profileGeneration = valueDes;
          break;
        case r'stale':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.stale = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  OfflineRecoveryAdmissionTupleDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = OfflineRecoveryAdmissionTupleDtoBuilder();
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
