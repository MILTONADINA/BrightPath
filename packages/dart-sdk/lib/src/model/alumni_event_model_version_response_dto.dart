//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_event_model_version_response_dto.g.dart';

/// AlumniEventModelVersionResponseDto
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [organizationId]
/// * [eventId]
/// * [version]
/// * [title]
/// * [eventType]
/// * [description]
/// * [localStart] - School-local start (YYYY-MM-DDTHH:mm)
/// * [localEnd] - School-local end (YYYY-MM-DDTHH:mm)
/// * [timezone]
/// * [timezoneCalendarVersion]
/// * [startUtc]
/// * [endUtc]
/// * [locationRefId]
/// * [audienceRuleVersion]
/// * [policyVersionId]
/// * [feeObligationRef]
/// * [providerSessionRef]
/// * [state] - DRAFT, PUBLISHED or SUPERSEDED
/// * [intentId]
/// * [requestDigest]
/// * [publishIntentId]
/// * [publishDigest]
/// * [createdBy]
/// * [createdAt]
/// * [publishedAt]
@BuiltValue()
abstract class AlumniEventModelVersionResponseDto
    implements
        Built<
          AlumniEventModelVersionResponseDto,
          AlumniEventModelVersionResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'event_id')
  String get eventId;

  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'title')
  String get title;

  @BuiltValueField(wireName: r'event_type')
  String get eventType;

  @BuiltValueField(wireName: r'description')
  String? get description;

  /// School-local start (YYYY-MM-DDTHH:mm)
  @BuiltValueField(wireName: r'local_start')
  String? get localStart;

  /// School-local end (YYYY-MM-DDTHH:mm)
  @BuiltValueField(wireName: r'local_end')
  String? get localEnd;

  @BuiltValueField(wireName: r'timezone')
  String? get timezone;

  @BuiltValueField(wireName: r'timezone_calendar_version')
  String? get timezoneCalendarVersion;

  @BuiltValueField(wireName: r'start_utc')
  DateTime? get startUtc;

  @BuiltValueField(wireName: r'end_utc')
  DateTime? get endUtc;

  @BuiltValueField(wireName: r'location_ref_id')
  String? get locationRefId;

  @BuiltValueField(wireName: r'audience_rule_version')
  String get audienceRuleVersion;

  @BuiltValueField(wireName: r'policy_version_id')
  String? get policyVersionId;

  @BuiltValueField(wireName: r'fee_obligation_ref')
  String? get feeObligationRef;

  @BuiltValueField(wireName: r'provider_session_ref')
  String? get providerSessionRef;

  /// DRAFT, PUBLISHED or SUPERSEDED
  @BuiltValueField(wireName: r'state')
  String get state;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'request_digest')
  String get requestDigest;

  @BuiltValueField(wireName: r'publish_intent_id')
  String? get publishIntentId;

  @BuiltValueField(wireName: r'publish_digest')
  String? get publishDigest;

  @BuiltValueField(wireName: r'created_by')
  String? get createdBy;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  @BuiltValueField(wireName: r'published_at')
  DateTime? get publishedAt;

  AlumniEventModelVersionResponseDto._();

  factory AlumniEventModelVersionResponseDto([
    void updates(AlumniEventModelVersionResponseDtoBuilder b),
  ]) = _$AlumniEventModelVersionResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniEventModelVersionResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniEventModelVersionResponseDto> get serializer =>
      _$AlumniEventModelVersionResponseDtoSerializer();
}

class _$AlumniEventModelVersionResponseDtoSerializer
    implements PrimitiveSerializer<AlumniEventModelVersionResponseDto> {
  @override
  final Iterable<Type> types = const [
    AlumniEventModelVersionResponseDto,
    _$AlumniEventModelVersionResponseDto,
  ];

  @override
  final String wireName = r'AlumniEventModelVersionResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniEventModelVersionResponseDto object, {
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
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'event_id';
    yield serializers.serialize(
      object.eventId,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    yield r'title';
    yield serializers.serialize(
      object.title,
      specifiedType: const FullType(String),
    );
    yield r'event_type';
    yield serializers.serialize(
      object.eventType,
      specifiedType: const FullType(String),
    );
    yield r'description';
    yield object.description == null
        ? null
        : serializers.serialize(
            object.description,
            specifiedType: const FullType.nullable(String),
          );
    yield r'local_start';
    yield object.localStart == null
        ? null
        : serializers.serialize(
            object.localStart,
            specifiedType: const FullType.nullable(String),
          );
    yield r'local_end';
    yield object.localEnd == null
        ? null
        : serializers.serialize(
            object.localEnd,
            specifiedType: const FullType.nullable(String),
          );
    yield r'timezone';
    yield object.timezone == null
        ? null
        : serializers.serialize(
            object.timezone,
            specifiedType: const FullType.nullable(String),
          );
    yield r'timezone_calendar_version';
    yield object.timezoneCalendarVersion == null
        ? null
        : serializers.serialize(
            object.timezoneCalendarVersion,
            specifiedType: const FullType.nullable(String),
          );
    yield r'start_utc';
    yield object.startUtc == null
        ? null
        : serializers.serialize(
            object.startUtc,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'end_utc';
    yield object.endUtc == null
        ? null
        : serializers.serialize(
            object.endUtc,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'location_ref_id';
    yield object.locationRefId == null
        ? null
        : serializers.serialize(
            object.locationRefId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'audience_rule_version';
    yield serializers.serialize(
      object.audienceRuleVersion,
      specifiedType: const FullType(String),
    );
    yield r'policy_version_id';
    yield object.policyVersionId == null
        ? null
        : serializers.serialize(
            object.policyVersionId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'fee_obligation_ref';
    yield object.feeObligationRef == null
        ? null
        : serializers.serialize(
            object.feeObligationRef,
            specifiedType: const FullType.nullable(String),
          );
    yield r'provider_session_ref';
    yield object.providerSessionRef == null
        ? null
        : serializers.serialize(
            object.providerSessionRef,
            specifiedType: const FullType.nullable(String),
          );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'request_digest';
    yield serializers.serialize(
      object.requestDigest,
      specifiedType: const FullType(String),
    );
    yield r'publish_intent_id';
    yield object.publishIntentId == null
        ? null
        : serializers.serialize(
            object.publishIntentId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'publish_digest';
    yield object.publishDigest == null
        ? null
        : serializers.serialize(
            object.publishDigest,
            specifiedType: const FullType.nullable(String),
          );
    yield r'created_by';
    yield object.createdBy == null
        ? null
        : serializers.serialize(
            object.createdBy,
            specifiedType: const FullType.nullable(String),
          );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'published_at';
    yield object.publishedAt == null
        ? null
        : serializers.serialize(
            object.publishedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniEventModelVersionResponseDto object, {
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
    required AlumniEventModelVersionResponseDtoBuilder result,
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
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'event_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.eventId = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.version = valueDes;
          break;
        case r'title':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.title = valueDes;
          break;
        case r'event_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.eventType = valueDes;
          break;
        case r'description':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.description = valueDes;
          break;
        case r'local_start':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.localStart = valueDes;
          break;
        case r'local_end':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.localEnd = valueDes;
          break;
        case r'timezone':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.timezone = valueDes;
          break;
        case r'timezone_calendar_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.timezoneCalendarVersion = valueDes;
          break;
        case r'start_utc':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.startUtc = valueDes;
          break;
        case r'end_utc':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.endUtc = valueDes;
          break;
        case r'location_ref_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.locationRefId = valueDes;
          break;
        case r'audience_rule_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.audienceRuleVersion = valueDes;
          break;
        case r'policy_version_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.policyVersionId = valueDes;
          break;
        case r'fee_obligation_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.feeObligationRef = valueDes;
          break;
        case r'provider_session_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.providerSessionRef = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.state = valueDes;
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
        case r'request_digest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.requestDigest = valueDes;
          break;
        case r'publish_intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.publishIntentId = valueDes;
          break;
        case r'publish_digest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.publishDigest = valueDes;
          break;
        case r'created_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.createdBy = valueDes;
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
        case r'published_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.publishedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniEventModelVersionResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniEventModelVersionResponseDtoBuilder();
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
