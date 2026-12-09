//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_event_update_dto.g.dart';

/// AlumniEventUpdateDto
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
/// * [expectedVersion] - CAS: the current version
/// * [title]
/// * [eventType]
@BuiltValue()
abstract class AlumniEventUpdateDto
    implements Built<AlumniEventUpdateDto, AlumniEventUpdateDtoBuilder> {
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

  /// CAS: the current version
  @BuiltValueField(wireName: r'expected_version')
  num get expectedVersion;

  @BuiltValueField(wireName: r'title')
  String? get title;

  @BuiltValueField(wireName: r'event_type')
  String? get eventType;

  AlumniEventUpdateDto._();

  factory AlumniEventUpdateDto([void updates(AlumniEventUpdateDtoBuilder b)]) =
      _$AlumniEventUpdateDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniEventUpdateDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniEventUpdateDto> get serializer =>
      _$AlumniEventUpdateDtoSerializer();
}

class _$AlumniEventUpdateDtoSerializer
    implements PrimitiveSerializer<AlumniEventUpdateDto> {
  @override
  final Iterable<Type> types = const [
    AlumniEventUpdateDto,
    _$AlumniEventUpdateDto,
  ];

  @override
  final String wireName = r'AlumniEventUpdateDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniEventUpdateDto object, {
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
    yield r'expected_version';
    yield serializers.serialize(
      object.expectedVersion,
      specifiedType: const FullType(num),
    );
    if (object.title != null) {
      yield r'title';
      yield serializers.serialize(
        object.title,
        specifiedType: const FullType(String),
      );
    }
    if (object.eventType != null) {
      yield r'event_type';
      yield serializers.serialize(
        object.eventType,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniEventUpdateDto object, {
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
    required AlumniEventUpdateDtoBuilder result,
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
        case r'expected_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.expectedVersion = valueDes;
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
  AlumniEventUpdateDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniEventUpdateDtoBuilder();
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
