//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/admissions_packet_evidence_request_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/admissions_packet_correction_dto.dart';
import 'package:brightpath_api/src/model/admissions_packet_review_dto.dart';
import 'package:brightpath_api/src/model/admissions_packet_evidence_item_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'admissions_reviewer_packet_dto.g.dart';

/// AdmissionsReviewerPacketDto
///
/// Properties:
/// * [applicationId]
/// * [organizationId]
/// * [applicationState]
/// * [applicationVersion]
/// * [evidenceRequests]
/// * [evidenceItems]
/// * [corrections]
/// * [latestReview]
/// * [evidenceChangedSinceReview]
@BuiltValue()
abstract class AdmissionsReviewerPacketDto
    implements
        Built<AdmissionsReviewerPacketDto, AdmissionsReviewerPacketDtoBuilder> {
  @BuiltValueField(wireName: r'application_id')
  String get applicationId;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'application_state')
  String get applicationState;

  @BuiltValueField(wireName: r'application_version')
  num get applicationVersion;

  @BuiltValueField(wireName: r'evidence_requests')
  BuiltList<AdmissionsPacketEvidenceRequestDto> get evidenceRequests;

  @BuiltValueField(wireName: r'evidence_items')
  BuiltList<AdmissionsPacketEvidenceItemDto> get evidenceItems;

  @BuiltValueField(wireName: r'corrections')
  BuiltList<AdmissionsPacketCorrectionDto> get corrections;

  @BuiltValueField(wireName: r'latest_review')
  AdmissionsPacketReviewDto? get latestReview;

  @BuiltValueField(wireName: r'evidence_changed_since_review')
  bool? get evidenceChangedSinceReview;

  AdmissionsReviewerPacketDto._();

  factory AdmissionsReviewerPacketDto([
    void updates(AdmissionsReviewerPacketDtoBuilder b),
  ]) = _$AdmissionsReviewerPacketDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AdmissionsReviewerPacketDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AdmissionsReviewerPacketDto> get serializer =>
      _$AdmissionsReviewerPacketDtoSerializer();
}

class _$AdmissionsReviewerPacketDtoSerializer
    implements PrimitiveSerializer<AdmissionsReviewerPacketDto> {
  @override
  final Iterable<Type> types = const [
    AdmissionsReviewerPacketDto,
    _$AdmissionsReviewerPacketDto,
  ];

  @override
  final String wireName = r'AdmissionsReviewerPacketDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AdmissionsReviewerPacketDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'application_id';
    yield serializers.serialize(
      object.applicationId,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'application_state';
    yield serializers.serialize(
      object.applicationState,
      specifiedType: const FullType(String),
    );
    yield r'application_version';
    yield serializers.serialize(
      object.applicationVersion,
      specifiedType: const FullType(num),
    );
    yield r'evidence_requests';
    yield serializers.serialize(
      object.evidenceRequests,
      specifiedType: const FullType(BuiltList, [
        FullType(AdmissionsPacketEvidenceRequestDto),
      ]),
    );
    yield r'evidence_items';
    yield serializers.serialize(
      object.evidenceItems,
      specifiedType: const FullType(BuiltList, [
        FullType(AdmissionsPacketEvidenceItemDto),
      ]),
    );
    yield r'corrections';
    yield serializers.serialize(
      object.corrections,
      specifiedType: const FullType(BuiltList, [
        FullType(AdmissionsPacketCorrectionDto),
      ]),
    );
    yield r'latest_review';
    yield object.latestReview == null
        ? null
        : serializers.serialize(
            object.latestReview,
            specifiedType: const FullType.nullable(AdmissionsPacketReviewDto),
          );
    yield r'evidence_changed_since_review';
    yield object.evidenceChangedSinceReview == null
        ? null
        : serializers.serialize(
            object.evidenceChangedSinceReview,
            specifiedType: const FullType.nullable(bool),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    AdmissionsReviewerPacketDto object, {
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
    required AdmissionsReviewerPacketDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'application_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.applicationId = valueDes;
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
        case r'application_state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.applicationState = valueDes;
          break;
        case r'application_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.applicationVersion = valueDes;
          break;
        case r'evidence_requests':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(AdmissionsPacketEvidenceRequestDto),
                    ]),
                  )
                  as BuiltList<AdmissionsPacketEvidenceRequestDto>;
          result.evidenceRequests.replace(valueDes);
          break;
        case r'evidence_items':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(AdmissionsPacketEvidenceItemDto),
                    ]),
                  )
                  as BuiltList<AdmissionsPacketEvidenceItemDto>;
          result.evidenceItems.replace(valueDes);
          break;
        case r'corrections':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(AdmissionsPacketCorrectionDto),
                    ]),
                  )
                  as BuiltList<AdmissionsPacketCorrectionDto>;
          result.corrections.replace(valueDes);
          break;
        case r'latest_review':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      AdmissionsPacketReviewDto,
                    ),
                  )
                  as AdmissionsPacketReviewDto?;
          if (valueDes == null) continue;
          result.latestReview.replace(valueDes);
          break;
        case r'evidence_changed_since_review':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(bool),
                  )
                  as bool?;
          if (valueDes == null) continue;
          result.evidenceChangedSinceReview = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AdmissionsReviewerPacketDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AdmissionsReviewerPacketDtoBuilder();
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
