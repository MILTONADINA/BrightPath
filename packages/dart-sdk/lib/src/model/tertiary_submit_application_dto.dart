//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/tertiary_evidence_ref_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_submit_application_dto.g.dart';

/// TertiarySubmitApplicationDto
///
/// Properties:
/// * [organizationId] - School (organization) leaf
/// * [intentId] - Client intent id for idempotent replay
/// * [offeringId]
/// * [applicantRef] - Opaque applicant reference
/// * [applicantUserId] - Applicant principal, when one exists
/// * [declaredConflictUserIds] - Staff declared as conflicted
/// * [evidence]
@BuiltValue()
abstract class TertiarySubmitApplicationDto
    implements
        Built<
          TertiarySubmitApplicationDto,
          TertiarySubmitApplicationDtoBuilder
        > {
  /// School (organization) leaf
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Client intent id for idempotent replay
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'offering_id')
  String get offeringId;

  /// Opaque applicant reference
  @BuiltValueField(wireName: r'applicant_ref')
  String get applicantRef;

  /// Applicant principal, when one exists
  @BuiltValueField(wireName: r'applicant_user_id')
  String? get applicantUserId;

  /// Staff declared as conflicted
  @BuiltValueField(wireName: r'declared_conflict_user_ids')
  BuiltList<String>? get declaredConflictUserIds;

  @BuiltValueField(wireName: r'evidence')
  BuiltList<TertiaryEvidenceRefDto> get evidence;

  TertiarySubmitApplicationDto._();

  factory TertiarySubmitApplicationDto([
    void updates(TertiarySubmitApplicationDtoBuilder b),
  ]) = _$TertiarySubmitApplicationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiarySubmitApplicationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiarySubmitApplicationDto> get serializer =>
      _$TertiarySubmitApplicationDtoSerializer();
}

class _$TertiarySubmitApplicationDtoSerializer
    implements PrimitiveSerializer<TertiarySubmitApplicationDto> {
  @override
  final Iterable<Type> types = const [
    TertiarySubmitApplicationDto,
    _$TertiarySubmitApplicationDto,
  ];

  @override
  final String wireName = r'TertiarySubmitApplicationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiarySubmitApplicationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'offering_id';
    yield serializers.serialize(
      object.offeringId,
      specifiedType: const FullType(String),
    );
    yield r'applicant_ref';
    yield serializers.serialize(
      object.applicantRef,
      specifiedType: const FullType(String),
    );
    if (object.applicantUserId != null) {
      yield r'applicant_user_id';
      yield serializers.serialize(
        object.applicantUserId,
        specifiedType: const FullType(String),
      );
    }
    if (object.declaredConflictUserIds != null) {
      yield r'declared_conflict_user_ids';
      yield serializers.serialize(
        object.declaredConflictUserIds,
        specifiedType: const FullType(BuiltList, [FullType(String)]),
      );
    }
    yield r'evidence';
    yield serializers.serialize(
      object.evidence,
      specifiedType: const FullType(BuiltList, [
        FullType(TertiaryEvidenceRefDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiarySubmitApplicationDto object, {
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
    required TertiarySubmitApplicationDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'offering_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.offeringId = valueDes;
          break;
        case r'applicant_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.applicantRef = valueDes;
          break;
        case r'applicant_user_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.applicantUserId = valueDes;
          break;
        case r'declared_conflict_user_ids':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.declaredConflictUserIds.replace(valueDes);
          break;
        case r'evidence':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(TertiaryEvidenceRefDto),
                    ]),
                  )
                  as BuiltList<TertiaryEvidenceRefDto>;
          result.evidence.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiarySubmitApplicationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiarySubmitApplicationDtoBuilder();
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
