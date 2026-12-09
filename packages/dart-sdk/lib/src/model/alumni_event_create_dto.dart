//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_event_create_dto.g.dart';

/// AlumniEventCreateDto
///
/// Properties:
/// * [intentId] - Stable operation identity
/// * [description]
/// * [localStart] - School-local start; date-only drafts cannot be published
/// * [localEnd]
/// * [locationRefId] - Validated location reference
/// * [policyVersionId] - Registration/capacity policy version
/// * [feeObligationRef] - Finance obligation reference (no payment flag)
/// * [providerSessionRef] - Provider-session reference; refused while virtual events are off
/// * [organizationId] - Leaf school (ADR-006)
/// * [title]
/// * [eventType] - Event type is data; it selects no policy
@BuiltValue()
abstract class AlumniEventCreateDto
    implements Built<AlumniEventCreateDto, AlumniEventCreateDtoBuilder> {
  /// Stable operation identity
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'description')
  String? get description;

  /// School-local start; date-only drafts cannot be published
  @BuiltValueField(wireName: r'local_start')
  String? get localStart;

  @BuiltValueField(wireName: r'local_end')
  String? get localEnd;

  /// Validated location reference
  @BuiltValueField(wireName: r'location_ref_id')
  String? get locationRefId;

  /// Registration/capacity policy version
  @BuiltValueField(wireName: r'policy_version_id')
  String? get policyVersionId;

  /// Finance obligation reference (no payment flag)
  @BuiltValueField(wireName: r'fee_obligation_ref')
  String? get feeObligationRef;

  /// Provider-session reference; refused while virtual events are off
  @BuiltValueField(wireName: r'provider_session_ref')
  String? get providerSessionRef;

  /// Leaf school (ADR-006)
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'title')
  String get title;

  /// Event type is data; it selects no policy
  @BuiltValueField(wireName: r'event_type')
  String get eventType;

  AlumniEventCreateDto._();

  factory AlumniEventCreateDto([void updates(AlumniEventCreateDtoBuilder b)]) =
      _$AlumniEventCreateDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniEventCreateDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniEventCreateDto> get serializer =>
      _$AlumniEventCreateDtoSerializer();
}

class _$AlumniEventCreateDtoSerializer
    implements PrimitiveSerializer<AlumniEventCreateDto> {
  @override
  final Iterable<Type> types = const [
    AlumniEventCreateDto,
    _$AlumniEventCreateDto,
  ];

  @override
  final String wireName = r'AlumniEventCreateDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniEventCreateDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    if (object.description != null) {
      yield r'description';
      yield serializers.serialize(
        object.description,
        specifiedType: const FullType(String),
      );
    }
    if (object.localStart != null) {
      yield r'local_start';
      yield serializers.serialize(
        object.localStart,
        specifiedType: const FullType(String),
      );
    }
    if (object.localEnd != null) {
      yield r'local_end';
      yield serializers.serialize(
        object.localEnd,
        specifiedType: const FullType(String),
      );
    }
    if (object.locationRefId != null) {
      yield r'location_ref_id';
      yield serializers.serialize(
        object.locationRefId,
        specifiedType: const FullType(String),
      );
    }
    if (object.policyVersionId != null) {
      yield r'policy_version_id';
      yield serializers.serialize(
        object.policyVersionId,
        specifiedType: const FullType(String),
      );
    }
    if (object.feeObligationRef != null) {
      yield r'fee_obligation_ref';
      yield serializers.serialize(
        object.feeObligationRef,
        specifiedType: const FullType(String),
      );
    }
    if (object.providerSessionRef != null) {
      yield r'provider_session_ref';
      yield serializers.serialize(
        object.providerSessionRef,
        specifiedType: const FullType(String),
      );
    }
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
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
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniEventCreateDto object, {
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
    required AlumniEventCreateDtoBuilder result,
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
        case r'description':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.description = valueDes;
          break;
        case r'local_start':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.localStart = valueDes;
          break;
        case r'local_end':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.localEnd = valueDes;
          break;
        case r'location_ref_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.locationRefId = valueDes;
          break;
        case r'policy_version_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.policyVersionId = valueDes;
          break;
        case r'fee_obligation_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.feeObligationRef = valueDes;
          break;
        case r'provider_session_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.providerSessionRef = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniEventCreateDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniEventCreateDtoBuilder();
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
